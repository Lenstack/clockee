package utils

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"
	"unicode/utf8"

	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

// Config defines configurable parameters for the WebSocket hub.
type Config struct {
	BroadcastBufferSize int           // Buffer size for broadcast channels
	ClientBufferSize    int           // Buffer size for client send channel
	WriteTimeout        time.Duration // Timeout for write operations
	ReadTimeout         time.Duration // Timeout for read operations
	MaxMessageSize      int64         // Maximum message size in bytes
	MaxClients          int           // Maximum number of connected clients
	AllowedOrigins      []string      // Allowed origins for WebSocket connections
	PingInterval        time.Duration // Interval for sending ping messages
	RateLimitPerSec     int           // Messages per second per client
	MaxTopicLength      int           // Maximum length of topic names
}

// DefaultConfig provides sensible defaults for production.
var DefaultConfig = Config{
	BroadcastBufferSize: 10000, // Increased for high throughput
	ClientBufferSize:    512,   // Optimized for typical message sizes
	WriteTimeout:        5 * time.Second,
	ReadTimeout:         30 * time.Second,
	MaxMessageSize:      1024 * 1024,      // 1MB
	MaxClients:          1000000,          // Support for 1M connections
	AllowedOrigins:      []string{"*"},    // Must be configured in production
	PingInterval:        15 * time.Second, // Frequent pings for connection health
	RateLimitPerSec:     10,               // Prevent abuse
	MaxTopicLength:      256,              // Limit topic length
}

// Message represents a message to be broadcasted to WebSocket clients.
type Message struct {
	Topic string          `json:"topic"`
	Data  json.RawMessage `json:"data"`
}

// Client represents a single WebSocket connection.
type Client struct {
	conn        *websocket.Conn
	send        chan Message
	topics      map[string]struct{}
	closed      sync.Once
	rateLimiter *time.Ticker
	id          string // Unique client ID for logging
}

// Hub maintains the set of active clients and topic subscriptions.
type Hub struct {
	config        Config
	clients       map[*Client]struct{}
	subscriptions map[string]*topicClients
	register      chan *Client
	unregister    chan *Client
	broadcast     map[string]chan Message
	shutdown      chan struct{}
	wg            sync.WaitGroup
	mu            sync.RWMutex
	clientPool    sync.Pool
}

// topicClients holds clients subscribed to a specific topic with its own mutex.
type topicClients struct {
	clients map[*Client]struct{}
	mu      sync.RWMutex
}

// NewHub initializes and returns a new Hub instance with the given config.
func NewHub(cfg Config) *Hub {
	if cfg.MaxClients == 0 {
		cfg.MaxClients = DefaultConfig.MaxClients
	}
	if cfg.PingInterval == 0 {
		cfg.PingInterval = DefaultConfig.PingInterval
	}
	if cfg.MaxTopicLength == 0 {
		cfg.MaxTopicLength = DefaultConfig.MaxTopicLength
	}
	if cfg.RateLimitPerSec == 0 {
		cfg.RateLimitPerSec = DefaultConfig.RateLimitPerSec
	}
	h := &Hub{
		config:        cfg,
		clients:       make(map[*Client]struct{}, cfg.MaxClients),
		subscriptions: make(map[string]*topicClients),
		register:      make(chan *Client, cfg.ClientBufferSize),
		unregister:    make(chan *Client, cfg.ClientBufferSize),
		broadcast:     make(map[string]chan Message),
		shutdown:      make(chan struct{}),
		clientPool: sync.Pool{
			New: func() interface{} {
				return &Client{
					send:   make(chan Message, cfg.ClientBufferSize),
					topics: make(map[string]struct{}),
				}
			},
		},
	}
	h.wg.Add(1)
	go h.run()
	return h
}

// Shutdown gracefully shuts down the hub, closing all client connections.
func (h *Hub) Shutdown(ctx context.Context) error {
	close(h.shutdown)
	done := make(chan struct{})
	go func() {
		h.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// run starts the main loop to manage client events and broadcasts.
func (h *Hub) run() {
	defer h.wg.Done()
	for {
		select {
		case client := <-h.register:
			if err := h.handleRegister(client); err != nil {
				rlog.Error("Failed to register client", "error", err, "client_id", client.id)
				continue
			}

		case client := <-h.unregister:
			h.handleUnregister(client)

		case <-h.shutdown:
			h.mu.Lock()
			for client := range h.clients {
				h.handleUnregister(client)
			}
			for _, ch := range h.broadcast {
				close(ch)
			}
			h.mu.Unlock()
			return
		}
	}
}

// handleRegister processes client registration with max client limit check.
func (h *Hub) handleRegister(client *Client) error {
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.clients) >= h.config.MaxClients {
		return fmt.Errorf("max clients limit reached: %d", h.config.MaxClients)
	}
	h.clients[client] = struct{}{}
	rlog.Info("Client registered", "client_id", client.id, "active_clients", len(h.clients))
	return nil
}

// handleUnregister removes a client and cleans up subscriptions.
func (h *Hub) handleUnregister(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, exists := h.clients[client]; !exists {
		rlog.Warn("Attempted to unregister already removed client", "client_id", client.id)
		return
	}
	delete(h.clients, client)
	for topic := range client.topics {
		if tc, ok := h.subscriptions[topic]; ok {
			tc.mu.Lock()
			delete(tc.clients, client)
			if len(tc.clients) == 0 {
				delete(h.subscriptions, topic)
				if ch, ok := h.broadcast[topic]; ok {
					close(ch)
					delete(h.broadcast, topic)
				}
			}
			tc.mu.Unlock()
		}
	}
	client.closed.Do(func() {
		close(client.send)
	})
	h.clientPool.Put(client)
	rlog.Info("Client unregistered", "client_id", client.id, "active_clients", len(h.clients))
}

// Broadcast sends a message to all clients subscribed to the topic.
func (h *Hub) Broadcast(msg Message) error {
	if len(msg.Topic) > h.config.MaxTopicLength || !utf8.ValidString(msg.Topic) {
		return fmt.Errorf("invalid topic: %s", msg.Topic)
	}
	h.mu.RLock()
	_, ok := h.subscriptions[msg.Topic]
	if !ok {
		h.mu.RUnlock()
		return nil
	}
	broadcastChan, ok := h.broadcast[msg.Topic]
	if !ok {
		h.mu.RUnlock()
		h.mu.Lock()
		if _, exists := h.broadcast[msg.Topic]; !exists {
			h.broadcast[msg.Topic] = make(chan Message, h.config.BroadcastBufferSize)
		}
		broadcastChan = h.broadcast[msg.Topic]
		h.mu.Unlock()
		go h.handleBroadcast(msg.Topic, broadcastChan)
	}
	h.mu.RUnlock()

	select {
	case broadcastChan <- msg:
		return nil
	default:
		rlog.Warn("Broadcast channel full", "topic", msg.Topic)
		return fmt.Errorf("broadcast channel full for topic: %s", msg.Topic)
	}
}

// handleBroadcast sends a message to all clients subscribed to the topic.
func (h *Hub) handleBroadcast(topic string, ch chan Message) {
	for msg := range ch {
		h.mu.RLock()
		tc, ok := h.subscriptions[topic]
		if !ok {
			h.mu.RUnlock()
			continue
		}
		tc.mu.RLock()
		clientList := make([]*Client, 0, len(tc.clients))
		for c := range tc.clients {
			clientList = append(clientList, c)
		}
		tc.mu.RUnlock()
		h.mu.RUnlock()

		for _, c := range clientList {
			select {
			case c.send <- msg:
				rlog.Debug("Message sent", "client_id", c.id, "topic", msg.Topic)
			default:
				rlog.Warn("Client buffer full, disconnecting", "client_id", c.id, "topic", msg.Topic)
				h.unregister <- c
			}
		}
	}
}

// Subscribe registers a client to a given topic with validation.
func (h *Hub) Subscribe(client *Client, topic string) error {
	if len(topic) == 0 || len(topic) > h.config.MaxTopicLength || !utf8.ValidString(topic) {
		return fmt.Errorf("invalid topic: %s", topic)
	}
	h.mu.Lock()
	if _, ok := h.subscriptions[topic]; !ok {
		h.subscriptions[topic] = &topicClients{
			clients: make(map[*Client]struct{}),
		}
	}
	tc := h.subscriptions[topic]
	h.mu.Unlock()

	tc.mu.Lock()
	tc.clients[client] = struct{}{}
	tc.mu.Unlock()

	client.topics[topic] = struct{}{}
	rlog.Info("Client subscribed", "client_id", client.id, "topic", topic)
	return nil
}

// ServeWS upgrades the HTTP connection to a WebSocket and registers the client.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	// Validate origin
	upgrader := websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool {
			origin := r.Header.Get("Origin")
			for _, allowed := range h.config.AllowedOrigins {
				if allowed == "*" || allowed == origin {
					return true
				}
			}
			rlog.Warn("Invalid origin", "origin", origin)
			return false
		},
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("WebSocket upgrade error", "error", err)
		http.Error(w, "WebSocket upgrade failed", http.StatusBadRequest)
		return
	}

	client := h.clientPool.Get().(*Client)
	client.conn = conn
	client.id = fmt.Sprintf("%p", conn) // Simple unique ID
	client.rateLimiter = time.NewTicker(time.Second / time.Duration(h.config.RateLimitPerSec))

	if err := h.handleRegister(client); err != nil {
		rlog.Error("Registration error", "error", err, "client_id", client.id)
		conn.Close()
		return
	}
	defer func() { h.unregister <- client }()

	// Configure connection limits
	conn.SetReadLimit(h.config.MaxMessageSize)
	conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
		return nil
	})

	go client.writePump(h)
	client.readPump(h)
}

// readPump handles incoming messages from the client.
func (c *Client) readPump(h *Hub) {
	defer func() {
		c.conn.Close()
		c.rateLimiter.Stop()
	}()
	for {
		select {
		case <-c.rateLimiter.C:
			// Allow next message
		case <-h.shutdown:
			return
		}
		_, msgBytes, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				rlog.Error("WebSocket read error", "error", err, "client_id", c.id)
			}
			h.unregister <- c
			return
		}

		var msg Message
		if err := json.Unmarshal(msgBytes, &msg); err != nil {
			rlog.Error("Invalid message format", "error", err, "client_id", c.id)
			continue
		}

		if err := h.Subscribe(c, msg.Topic); err != nil {
			rlog.Error("Subscription error", "error", err, "client_id", c.id)
			continue
		}
	}
}

// writePump sends messages from the hub to the WebSocket client.
func (c *Client) writePump(h *Hub) {
	ticker := time.NewTicker(h.config.PingInterval)
	defer ticker.Stop()

	for {
		select {
		case msg, ok := <-c.send:
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			msgBytes, err := json.Marshal(msg)
			if err != nil {
				rlog.Error("Error marshaling message", "error", err, "client_id", c.id)
				continue
			}
			c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.TextMessage, msgBytes); err != nil {
				rlog.Error("WebSocket write error", "error", err, "client_id", c.id)
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				rlog.Error("WebSocket ping error", "error", err, "client_id", c.id)
				return
			}
		case <-h.shutdown:
			return
		}
	}
}
