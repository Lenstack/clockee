package shared

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"sync/atomic"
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
	BroadcastBufferSize: 20000, // Increased from 10000
	ClientBufferSize:    1024,  // Increased from 512
	WriteTimeout:        5 * time.Second,
	ReadTimeout:         30 * time.Second,
	MaxMessageSize:      1024 * 1024,
	MaxClients:          1000000,
	AllowedOrigins:      []string{"*"},
	PingInterval:        15 * time.Second,
	RateLimitPerSec:     50, // Increased from 10
	MaxTopicLength:      256,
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
	clients       sync.Map // map[*Client]struct{}
	subscriptions sync.Map // map[string]*topicClients
	register      chan *Client
	unregister    chan *Client
	broadcast     map[string]chan Message
	broadcastMu   sync.Mutex
	shutdown      chan struct{}
	wg            sync.WaitGroup
	clientPool    sync.Pool
	validTopics   sync.Map // map[string]bool
	clientCount   atomic.Int64
}

// topicClients holds clients subscribed to a specific topic.
type topicClients struct {
	clients map[*Client]struct{}
	mu      sync.RWMutex
}

// clientIDCounter generates unique client IDs.
var clientIDCounter uint64

func generateClientID() string {
	return fmt.Sprintf("client_%d", atomic.AddUint64(&clientIDCounter, 1))
}

// NewHub initializes and returns a new Hub instance.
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
		config:     cfg,
		register:   make(chan *Client, cfg.ClientBufferSize),
		unregister: make(chan *Client, cfg.ClientBufferSize),
		broadcast:  make(map[string]chan Message),
		shutdown:   make(chan struct{}),
		clientPool: sync.Pool{New: func() interface{} {
			return &Client{
				send:   make(chan Message, cfg.ClientBufferSize),
				topics: make(map[string]struct{}),
			}
		}},
	}
	h.wg.Add(1)
	go h.run()
	return h
}

// Shutdown gracefully shuts down the hub.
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

// run is the main loop for registration/unregistration and shutdown.
func (h *Hub) run() {
	defer h.wg.Done()
	for {
		select {
		case client := <-h.register:
			h.handleRegister(client)

		case client := <-h.unregister:
			h.handleUnregister(client)

		case <-h.shutdown:
			// Unregister all
			h.clients.Range(func(key, _ interface{}) bool {
				h.handleUnregister(key.(*Client))
				return true
			})
			// Close broadcast channels
			h.broadcastMu.Lock()
			for topic, ch := range h.broadcast {
				close(ch)
				delete(h.broadcast, topic)
			}
			h.broadcastMu.Unlock()
			return
		}
	}
}

// handleRegister registers a new client with limit check.
func (h *Hub) handleRegister(client *Client) {
	if h.clientCount.Load() >= int64(h.config.MaxClients) {
		rlog.Error("Max clients reached", "limit", h.config.MaxClients, "client_id", client.id)
		client.conn.Close()
		return
	}
	h.clients.Store(client, struct{}{})
	h.clientCount.Add(1)
	rlog.Info("Client registered", "client_id", client.id, "active", h.clientCount.Load(), "addr", client.conn.RemoteAddr())
}

// handleUnregister removes a client and its subscriptions.
func (h *Hub) handleUnregister(client *Client) {
	if _, loaded := h.clients.LoadAndDelete(client); !loaded {
		rlog.Warn("Client already unregistered", "client_id", client.id)
		return
	}
	h.clientCount.Add(-1)

	// Remove from subscriptions
	for topic := range client.topics {
		if tcRaw, ok := h.subscriptions.Load(topic); ok {
			tc := tcRaw.(*topicClients)
			tc.mu.Lock()
			delete(tc.clients, client)
			if len(tc.clients) == 0 {
				h.subscriptions.Delete(topic)
				h.validTopics.Delete(topic)
			}
			tc.mu.Unlock()
		}
	}

	// Close client
	client.closed.Do(func() {
		close(client.send)
		client.conn.Close()
	})

	// Fully reset client before returning to pool
	resetClient := &Client{
		send:        make(chan Message, h.config.ClientBufferSize),
		topics:      make(map[string]struct{}),
		rateLimiter: time.NewTicker(time.Second / time.Duration(h.config.RateLimitPerSec)),
	}
	h.clientPool.Put(resetClient)
	rlog.Info("Client unregistered", "client_id", client.id, "active", h.clientCount.Load())
}

// Broadcast sends msg to a topic's broadcast channel.
func (h *Hub) Broadcast(msg Message) error {
	// Validate
	if len(msg.Topic) > h.config.MaxTopicLength {
		return fmt.Errorf("topic too long: %d chars", len(msg.Topic))
	}
	if len(msg.Data) > int(h.config.MaxMessageSize) {
		return fmt.Errorf("message data too large: %d bytes", len(msg.Data))
	}
	if !json.Valid(msg.Data) {
		return fmt.Errorf("invalid JSON data")
	}
	if _, loaded := h.validTopics.LoadOrStore(msg.Topic, true); !loaded && !utf8.ValidString(msg.Topic) {
		h.validTopics.Delete(msg.Topic)
		return fmt.Errorf("invalid topic: %s", msg.Topic)
	}

	// Only broadcast if topic exists
	if _, ok := h.subscriptions.Load(msg.Topic); !ok {
		rlog.Warn("No subscribers for topic, message dropped", "topic", msg.Topic)
		return nil
	}

	// Create channel if needed
	h.broadcastMu.Lock()
	ch, exists := h.broadcast[msg.Topic]
	if !exists {
		ch = make(chan Message, h.config.BroadcastBufferSize)
		h.broadcast[msg.Topic] = ch
		go h.handleBroadcast(msg.Topic, ch)
	}
	h.broadcastMu.Unlock()

	// Retry sending to broadcast channel
	for i := 0; i < 3; i++ {
		select {
		case ch <- msg:
			rlog.Debug("Message broadcasted", "topic", msg.Topic)
			return nil
		default:
			rlog.Warn("Broadcast channel full, retrying", "topic", msg.Topic, "attempt", i+1)
			time.Sleep(100 * time.Millisecond)
		}
	}
	rlog.Error("Failed to broadcast after retries", "topic", msg.Topic)
	return fmt.Errorf("broadcast channel full for %s after retries", msg.Topic)
}

// handleBroadcast loops sending to clients or exiting on shutdown.
func (h *Hub) handleBroadcast(topic string, ch chan Message) {
	for {
		select {
		case msg, ok := <-ch:
			if !ok {
				return
			}
			if tcRaw, ok := h.subscriptions.Load(topic); ok {
				tc := tcRaw.(*topicClients)
				tc.mu.RLock()
				for c := range tc.clients {
					select {
					case c.send <- msg:
						rlog.Debug("Message sent to client", "client_id", c.id, "topic", topic)
					default:
						rlog.Warn("Client buffer full, skipping message", "client_id", c.id, "topic", topic)
					}
				}
				tc.mu.RUnlock()
			} else {
				rlog.Warn("No subscribers for topic", "topic", topic)
			}
		case <-h.shutdown:
			return
		}
	}
}

// Subscribe adds a client to a topic.
func (h *Hub) Subscribe(client *Client, topic string) error {
	if len(topic) == 0 || len(topic) > h.config.MaxTopicLength {
		err := fmt.Errorf("invalid topic length: %d", len(topic))
		select {
		case client.send <- Message{Topic: "error", Data: json.RawMessage(fmt.Sprintf(`{"error":"%s"}`, err))}:
		default:
			rlog.Warn("Client buffer full, cannot send error", "client_id", client.id)
		}
		return err
	}
	if _, loaded := h.validTopics.LoadOrStore(topic, true); !loaded && !utf8.ValidString(topic) {
		h.validTopics.Delete(topic)
		err := fmt.Errorf("invalid topic: %s", topic)
		select {
		case client.send <- Message{Topic: "error", Data: json.RawMessage(fmt.Sprintf(`{"error":"%s"}`, err))}:
		default:
			rlog.Warn("Client buffer full, cannot send error", "client_id", client.id)
		}
		return err
	}

	if _, ok := h.subscriptions.Load(topic); !ok {
		h.subscriptions.Store(topic, &topicClients{clients: make(map[*Client]struct{})})
	}
	tcRaw, _ := h.subscriptions.Load(topic)
	tc := tcRaw.(*topicClients)
	tc.mu.Lock()
	tc.clients[client] = struct{}{}
	tc.mu.Unlock()

	client.topics[topic] = struct{}{}
	rlog.Info("Client subscribed", "client_id", client.id, "topic", topic)
	return nil
}

// ServeWS handles WebSocket upgrade and starts pumps.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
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
		http.Error(w, "Upgrade failed", http.StatusBadRequest)
		return
	}

	// Reset a client from pool
	ci := h.clientPool.Get().(*Client)
	ci.conn = conn
	ci.id = generateClientID()
	ci.send = make(chan Message, h.config.ClientBufferSize)
	ci.topics = make(map[string]struct{})
	ci.rateLimiter = time.NewTicker(time.Second / time.Duration(h.config.RateLimitPerSec))

	// Register
	h.register <- ci
	defer func() { h.unregister <- ci }()

	conn.SetReadLimit(h.config.MaxMessageSize)
	conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
		return nil
	})

	// Start pumps
	go ci.writePump(h)
	ci.readPump(h)
}

// readPump processes client messages (subscriptions) with rate limiting.
func (c *Client) readPump(h *Hub) {
	defer func() {
		c.conn.Close()
		c.rateLimiter.Stop()
	}()
	messageQueue := make(chan []byte, h.config.ClientBufferSize) // Temporary queue for messages
	go func() {
		for msgBytes := range messageQueue {
			var msg Message
			if err := json.Unmarshal(msgBytes, &msg); err != nil {
				rlog.Error("Invalid message format", "error", err, "client_id", c.id)
				continue
			}
			if err := h.Subscribe(c, msg.Topic); err != nil {
				rlog.Error("Subscription error", "error", err, "client_id", c.id)
			}
		}
	}()

	for {
		select {
		case <-h.shutdown:
			close(messageQueue)
			return
		default:
			// Read message
			_, msgBytes, err := c.conn.ReadMessage()
			if err != nil {
				if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
					rlog.Error("WebSocket read error", "error", err, "client_id", c.id)
				}
				close(messageQueue)
				h.unregister <- c
				return
			}

			// Limit msg size before unmarshal
			if len(msgBytes) > int(h.config.MaxMessageSize) {
				rlog.Warn("Client message too large", "size", len(msgBytes), "client_id", c.id)
				continue
			}

			// Rate limit
			select {
			case <-c.rateLimiter.C:
				select {
				case messageQueue <- msgBytes:
				default:
					rlog.Warn("Message queue full, dropping message", "client_id", c.id)
				}
			default:
				rlog.Warn("Rate limit exceeded, queuing message", "client_id", c.id)
				select {
				case messageQueue <- msgBytes:
				default:
					rlog.Warn("Message queue full, dropping message", "client_id", c.id)
				}
			}
		}
	}
}

// writePump sends messages and pings to the client.
func (c *Client) writePump(h *Hub) {
	ticker := time.NewTicker(h.config.PingInterval)
	defer ticker.Stop()

	const maxRetries = 3
	for {
		select {
		case msg, ok := <-c.send:
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, nil)
				return
			}
			msgBytes, err := json.Marshal(msg)
			if err != nil {
				rlog.Error("Marshal message error", "error", err, "client_id", c.id)
				continue
			}

			// Retry loop
			for i := 0; i < maxRetries; i++ {
				c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
				err = c.conn.WriteMessage(websocket.TextMessage, msgBytes)
				if err == nil {
					break
				}
				rlog.Warn("Write error, retrying", "error", err, "client_id", c.id, "retry", i+1)
				time.Sleep(100 * time.Millisecond)
			}
			if err != nil {
				rlog.Error("Write failed after retries", "error", err, "client_id", c.id)
				h.unregister <- c
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				rlog.Error("Ping error", "error", err, "client_id", c.id)
				return
			}

		case <-h.shutdown:
			return
		}
	}
}
