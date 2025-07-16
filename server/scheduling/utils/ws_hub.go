package utils

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

// Config defines configurable parameters for the WebSocket hub.
type Config struct {
	BroadcastBufferSize int           // Buffer size for broadcast channel
	ClientBufferSize    int           // Buffer size for client send channel
	WriteTimeout        time.Duration // Timeout for write operations
	ReadTimeout         time.Duration // Timeout for read operations
	MaxMessageSize      int64         // Maximum message size in bytes
	MaxClients          int           // Maximum number of connected clients
	AllowedOrigins      []string      // Allowed origins for WebSocket connections
}

// DefaultConfig provides sensible defaults for production.
var DefaultConfig = Config{
	BroadcastBufferSize: 1000,
	ClientBufferSize:    256,
	WriteTimeout:        5 * time.Second,
	ReadTimeout:         30 * time.Second,
	MaxMessageSize:      1024 * 1024, // 1MB
	MaxClients:          10000,
	AllowedOrigins:      []string{},
}

// Message represents a message to be broadcasted to WebSocket clients.
type Message struct {
	Topic string          `json:"topic"`
	Data  json.RawMessage `json:"data"`
}

// Client represents a single WebSocket connection.
type Client struct {
	conn   *websocket.Conn
	send   chan Message
	topics map[string]struct{}
	closed sync.Once // Ensures send channel is closed only once
}

// Hub maintains the set of active clients and topic subscriptions.
type Hub struct {
	config        Config
	clients       map[*Client]struct{}
	subscriptions map[string]map[*Client]struct{}
	register      chan *Client
	unregister    chan *Client
	broadcast     chan Message
	shutdown      chan struct{}
	wg            sync.WaitGroup
	mu            sync.RWMutex
	// Metrics
	activeClients int
}

// NewHub initializes and returns a new Hub instance with the given config.
func NewHub(cfg Config) *Hub {
	h := &Hub{
		config:        cfg,
		clients:       make(map[*Client]struct{}),
		subscriptions: make(map[string]map[*Client]struct{}),
		register:      make(chan *Client, cfg.ClientBufferSize),
		unregister:    make(chan *Client, cfg.ClientBufferSize),
		broadcast:     make(chan Message, cfg.BroadcastBufferSize),
		shutdown:      make(chan struct{}),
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
				rlog.Error("Failed to register client:", err)
				continue
			}

		case client := <-h.unregister:
			h.handleUnregister(client)

		case msg := <-h.broadcast:
			h.handleBroadcast(msg)

		case <-h.shutdown:
			h.mu.Lock()
			for client := range h.clients {
				h.handleUnregister(client)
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
	if h.activeClients >= h.config.MaxClients {
		return fmt.Errorf("max clients limit reached: %d", h.config.MaxClients)
	}
	h.clients[client] = struct{}{}
	h.activeClients++
	return nil
}

// handleUnregister removes a client and cleans up subscriptions.
func (h *Hub) handleUnregister(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	// Check if client is already unregistered
	if _, exists := h.clients[client]; !exists {
		rlog.Warn("Attempted to unregister already removed client")
		return
	}
	delete(h.clients, client)
	for topic := range client.topics {
		delete(h.subscriptions[topic], client)
		if len(h.subscriptions[topic]) == 0 {
			delete(h.subscriptions, topic)
		}
	}
	h.activeClients--
	// Close send channel exactly once
	client.closed.Do(func() {
		close(client.send)
	})
}

// handleBroadcast sends a message to all clients subscribed to the topic.
func (h *Hub) handleBroadcast(msg Message) {
	h.mu.RLock()
	clients, ok := h.subscriptions[msg.Topic]
	if !ok {
		h.mu.RUnlock()
		return
	}
	// Copy clients to avoid holding lock during send
	clientList := make([]*Client, 0, len(clients))
	for c := range clients {
		clientList = append(clientList, c)
	}
	h.mu.RUnlock()

	for _, c := range clientList {
		select {
		case c.send <- msg:
		default:
			// Client buffer full, disconnect client
			h.unregister <- c
		}
	}
}

// Subscribe registers a client to a given topic with validation.
func (h *Hub) Subscribe(client *Client, topic string) error {
	if len(topic) == 0 || len(topic) > 256 {
		return fmt.Errorf("invalid topic length: %d", len(topic))
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, ok := h.subscriptions[topic]; !ok {
		h.subscriptions[topic] = make(map[*Client]struct{})
	}
	h.subscriptions[topic][client] = struct{}{}
	client.topics[topic] = struct{}{}
	return nil
}

// ServeWS upgrades the HTTP connection to a WebSocket and registers the client.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	upgrader := websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool {
			return true
		},
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("WebSocket upgrade error:", err)
		http.Error(w, "WebSocket upgrade failed", http.StatusBadRequest)
		return
	}

	client := &Client{
		conn:   conn,
		send:   make(chan Message, h.config.ClientBufferSize),
		topics: make(map[string]struct{}),
	}

	if err := h.handleRegister(client); err != nil {
		rlog.Error("Registration error:", err)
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
	defer c.conn.Close()
	for {
		_, msgBytes, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				rlog.Error("WebSocket read error:", err)
			}
			h.unregister <- c
			return
		}

		var msg Message
		if err := json.Unmarshal(msgBytes, &msg); err != nil {
			rlog.Error("Invalid message format:", err)
			continue
		}

		if err := h.Subscribe(c, msg.Topic); err != nil {
			rlog.Error("Subscription error:", err)
			continue
		}
	}
}

// writePump sends messages from the hub to the WebSocket client.
func (c *Client) writePump(h *Hub) {
	ticker := time.NewTicker(h.config.ReadTimeout / 2)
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
				rlog.Error("Error marshaling message:", err)
				continue
			}
			c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.TextMessage, msgBytes); err != nil {
				rlog.Error("WebSocket write error:", err)
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				rlog.Error("WebSocket ping error:", err)
				return
			}
		}
	}
}
