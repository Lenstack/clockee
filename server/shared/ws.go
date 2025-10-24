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
type WSConfig struct {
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
	InactiveTimeout     time.Duration // Timeout for inactive clients
	UserTopicPrefix     string        // Prefix for user-specific topics
}

// DefaultConfig provides sensible defaults for production.
var WSDefaultConfig = WSConfig{
	BroadcastBufferSize: 256,
	ClientBufferSize:    128,
	WriteTimeout:        5 * time.Second,
	ReadTimeout:         30 * time.Second,
	MaxMessageSize:      1024 * 1024, // 1MB
	MaxClients:          100000,
	AllowedOrigins:      []string{"*"}, // Cambiar a dominios específicos
	PingInterval:        15 * time.Second,
	RateLimitPerSec:     50,
	MaxTopicLength:      256,
	InactiveTimeout:     30 * time.Second,
}

// Message represents a message to be broadcasted to WebSocket clients.
type WSMessage struct {
	Topic string          `json:"topic"`
	Data  json.RawMessage `json:"data"`
}

// Client represents a single WebSocket connection.
type WSClient struct {
	conn        *websocket.Conn
	send        chan WSMessage
	topics      map[string]struct{}
	closed      sync.Once
	rateLimiter *time.Ticker
	id          string
	lastActive  atomic.Value // Use atomic for concurrent-safe reads/writes
}

// Hub maintains the set of active clients and topic subscriptions.
type WSHub struct {
	config        WSConfig
	clients       sync.Map
	subscriptions sync.Map
	register      chan *WSClient
	unregister    chan *WSClient
	broadcast     map[string]chan WSMessage
	broadcastMu   sync.Mutex
	shutdown      chan struct{}
	wg            sync.WaitGroup
	clientPool    sync.Pool
	clientCount   atomic.Int64
}

// topicClients holds clients subscribed to a specific topic.
type topicClients struct {
	clients sync.Map // Use sync.Map for lock-free operations on clients
}

// clientIDCounter generates unique client IDs.
var clientIDCounter uint64

func generateClientID() string {
	id := atomic.AddUint64(&clientIDCounter, 1)
	return fmt.Sprintf("client_%d", id)
}

// NewHub initializes and returns a new Hub instance.
func NewWSHub(cfg WSConfig) *WSHub {
	if cfg.MaxClients == 0 {
		cfg.MaxClients = WSDefaultConfig.MaxClients
	}
	if cfg.PingInterval == 0 {
		cfg.PingInterval = WSDefaultConfig.PingInterval
	}
	if cfg.MaxTopicLength == 0 {
		cfg.MaxTopicLength = WSDefaultConfig.MaxTopicLength
	}
	if cfg.RateLimitPerSec == 0 {
		cfg.RateLimitPerSec = WSDefaultConfig.RateLimitPerSec
	}
	if cfg.InactiveTimeout == 0 {
		cfg.InactiveTimeout = WSDefaultConfig.InactiveTimeout
	}

	h := &WSHub{
		config:     cfg,
		register:   make(chan *WSClient, cfg.ClientBufferSize),
		unregister: make(chan *WSClient, cfg.ClientBufferSize),
		broadcast:  make(map[string]chan WSMessage),
		shutdown:   make(chan struct{}),
		clientPool: sync.Pool{New: func() any {
			return &WSClient{
				send:        make(chan WSMessage, cfg.ClientBufferSize),
				topics:      make(map[string]struct{}),
				rateLimiter: time.NewTicker(time.Second / time.Duration(cfg.RateLimitPerSec)),
			}
		}},
	}
	h.wg.Add(2)
	go h.run()
	go h.cleanupInactiveClients()
	return h
}

// cleanupInactiveClients periodically checks and closes inactive clients.
func (h *WSHub) cleanupInactiveClients() {
	defer h.wg.Done()
	ticker := time.NewTicker(h.config.PingInterval)
	defer ticker.Stop()

	for {
		select {
		case <-h.shutdown:
			return
		case <-ticker.C:
			now := time.Now()
			h.clients.Range(func(key, _ interface{}) bool {
				client := key.(*WSClient)
				lastActive, _ := client.lastActive.Load().(time.Time)
				if now.Sub(lastActive) > h.config.InactiveTimeout {
					rlog.Info("Closing inactive client", "client_id", client.id, "inactive_duration", now.Sub(lastActive))
					h.unregister <- client
				}
				return true
			})
		}
	}
}

// Shutdown gracefully shuts down the hub.
func (h *WSHub) Shutdown(ctx context.Context) error {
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
func (h *WSHub) run() {
	defer h.wg.Done()
	for {
		select {
		case client := <-h.register:
			h.handleRegister(client)
		case client := <-h.unregister:
			h.handleUnregister(client)
		case <-h.shutdown:
			h.clients.Range(func(key, _ interface{}) bool {
				h.handleUnregister(key.(*WSClient))
				return true
			})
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
func (h *WSHub) handleRegister(client *WSClient) {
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
func (h *WSHub) handleUnregister(client *WSClient) {
	if _, loaded := h.clients.LoadAndDelete(client); !loaded {
		rlog.Warn("Client already unregistered", "client_id", client.id)
		return
	}
	h.clientCount.Add(-1)

	for topic := range client.topics {
		if tcRaw, ok := h.subscriptions.Load(topic); ok {
			tc := tcRaw.(*topicClients)
			tc.clients.Delete(client)
			if empty := func() bool {
				var hasClients bool
				tc.clients.Range(func(_, _ any) bool {
					hasClients = true
					return false
				})
				return !hasClients
			}(); empty {
				h.subscriptions.Delete(topic)
				h.broadcastMu.Lock()
				if ch, exists := h.broadcast[topic]; exists {
					close(ch)
					delete(h.broadcast, topic)
				}
				h.broadcastMu.Unlock()
			}
		}
	}

	client.closed.Do(func() {
		close(client.send)
		client.conn.Close()
		client.rateLimiter.Stop()
	})

	// Reset client before returning to pool
	client.send = make(chan WSMessage, h.config.ClientBufferSize)
	client.topics = make(map[string]struct{})
	client.rateLimiter = time.NewTicker(time.Second / time.Duration(h.config.RateLimitPerSec))
	client.lastActive.Store(time.Time{})
	client.conn = nil
	client.id = ""
	h.clientPool.Put(client)
	rlog.Info("Client unregistered", "client_id", client.id, "active", h.clientCount.Load())
}

// Broadcast sends msg to a topic's broadcast channel.
func (h *WSHub) Broadcast(msg WSMessage) error {
	if len(msg.Topic) > h.config.MaxTopicLength {
		return fmt.Errorf("topic too long: %d chars", len(msg.Topic))
	}
	if len(msg.Data) > int(h.config.MaxMessageSize) {
		return fmt.Errorf("message data too large: %d bytes", len(msg.Data))
	}
	if !json.Valid(msg.Data) {
		return fmt.Errorf("invalid JSON data")
	}
	if !utf8.ValidString(msg.Topic) {
		return fmt.Errorf("invalid topic: %s", msg.Topic)
	}

	if _, ok := h.subscriptions.Load(msg.Topic); !ok {
		rlog.Warn("No subscribers for topic, message dropped", "topic", msg.Topic)
		return nil
	}

	h.broadcastMu.Lock()
	ch, exists := h.broadcast[msg.Topic]
	if !exists {
		ch = make(chan WSMessage, h.config.BroadcastBufferSize)
		h.broadcast[msg.Topic] = ch
		go h.handleBroadcast(msg.Topic, ch)
	}
	h.broadcastMu.Unlock()

	select {
	case ch <- msg:
		rlog.Debug("Message broadcasted", "topic", msg.Topic)
		return nil
	default:
		rlog.Warn("Broadcast channel full, message dropped", "topic", msg.Topic)
		return fmt.Errorf("broadcast channel full for %s", msg.Topic)
	}
}

// handleBroadcast loops sending to clients or exiting on shutdown.
func (h *WSHub) handleBroadcast(topic string, ch chan WSMessage) {
	for {
		select {
		case msg, ok := <-ch:
			if !ok {
				return
			}
			if tcRaw, ok := h.subscriptions.Load(topic); ok {
				tc := tcRaw.(*topicClients)
				tc.clients.Range(func(key, _ interface{}) bool {
					c := key.(*WSClient)
					select {
					case c.send <- msg:
						rlog.Debug("Message sent to client", "client_id", c.id, "topic", topic)
						c.lastActive.Store(time.Now())
					default:
						rlog.Warn("Client buffer full, skipping message", "client_id", c.id, "topic", topic)
					}
					return true
				})
			}
		case <-h.shutdown:
			return
		}
	}
}

// Subscribe adds a client to a topic.
func (h *WSHub) Subscribe(client *WSClient, topic string) error {
	if len(topic) == 0 || len(topic) > h.config.MaxTopicLength {
		err := fmt.Errorf("invalid topic length: %d", len(topic))
		h.sendError(client, err)
		return err
	}
	if !utf8.ValidString(topic) {
		err := fmt.Errorf("invalid topic: %s", topic)
		h.sendError(client, err)
		return err
	}

	tcRaw, loaded := h.subscriptions.LoadOrStore(topic, &topicClients{})
	tc := tcRaw.(*topicClients)
	tc.clients.Store(client, struct{}{})

	client.topics[topic] = struct{}{}
	client.lastActive.Store(time.Now())
	if !loaded {
		rlog.Info("New topic created", "topic", topic)
	}
	rlog.Info("Client subscribed", "client_id", client.id, "topic", topic)
	return nil
}

// sendError sends an error message to the client.
func (h *WSHub) sendError(client *WSClient, err error) {
	msg := WSMessage{Topic: "error", Data: json.RawMessage(fmt.Sprintf(`{"error":"%s"}`, err))}
	select {
	case client.send <- msg:
		client.lastActive.Store(time.Now())
	default:
		rlog.Warn("Client buffer full, cannot send error", "client_id", client.id)
	}
}

// ServeWS handles WebSocket upgrade and starts pumps.
func (h *WSHub) ServeWS(w http.ResponseWriter, r *http.Request) {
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
		EnableCompression: true,
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("WebSocket upgrade error", "error", err)
		http.Error(w, "Upgrade failed", http.StatusBadRequest)
		return
	}

	ci := h.clientPool.Get().(*WSClient)
	ci.conn = conn
	ci.id = generateClientID()
	ci.lastActive.Store(time.Now())

	h.register <- ci
	defer func() { h.unregister <- ci }()

	conn.SetReadLimit(h.config.MaxMessageSize)
	conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(h.config.ReadTimeout))
		ci.lastActive.Store(time.Now())
		return nil
	})

	go ci.writePump(h)
	ci.readPump(h)
}

// readPump processes client messages with rate limiting.
func (c *WSClient) readPump(h *WSHub) {
	defer func() {
		c.conn.Close()
		c.rateLimiter.Stop()
	}()

	for {
		select {
		case <-h.shutdown:
			return
		default:
			_, msgBytes, err := c.conn.ReadMessage()
			if err != nil {
				if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
					rlog.Error("WebSocket read error", "error", err, "client_id", c.id)
				}
				h.unregister <- c
				return
			}

			if len(msgBytes) > int(h.config.MaxMessageSize) {
				rlog.Warn("Client message too large", "size", len(msgBytes), "client_id", c.id)
				h.sendError(c, fmt.Errorf("message too large"))
				continue
			}

			select {
			case <-c.rateLimiter.C:
				c.lastActive.Store(time.Now())
			default:
				rlog.Warn("Rate limit exceeded, dropping message", "client_id", c.id)
				h.sendError(c, fmt.Errorf("rate limit exceeded"))
				continue
			}

			// Validate JSON before deserializing
			if !json.Valid(msgBytes) {
				rlog.Warn("Invalid JSON message", "client_id", c.id)
				h.sendError(c, fmt.Errorf("invalid JSON message"))
				continue
			}
			var msg WSMessage
			if err := json.Unmarshal(msgBytes, &msg); err != nil {
				rlog.Error("Invalid message format", "error", err, "client_id", c.id)
				h.sendError(c, fmt.Errorf("invalid message format: %v", err))
				continue
			}
			if msg.Topic == "" {
				rlog.Warn("Empty topic in message", "client_id", c.id)
				h.sendError(c, fmt.Errorf("topic cannot be empty"))
				continue
			}
			if err := h.Subscribe(c, msg.Topic); err != nil {
				rlog.Error("Subscription error", "error", err, "client_id", c.id)
				h.sendError(c, err)
			}
		}
	}
}

// writePump sends messages and pings to the client.
func (c *WSClient) writePump(h *WSHub) {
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
				h.sendError(c, fmt.Errorf("failed to marshal message"))
				continue
			}

			var writeErr error
			for retry := range maxRetries {
				c.conn.SetWriteDeadline(time.Now().Add(h.config.WriteTimeout))
				writeErr = c.conn.WriteMessage(websocket.TextMessage, msgBytes)
				if writeErr == nil {
					c.lastActive.Store(time.Now())
					break
				}
				rlog.Warn("Write error, retrying", "error", writeErr, "client_id", c.id, "retry", retry+1)
				time.Sleep(100 * time.Millisecond)
			}
			if writeErr != nil {
				rlog.Error("Write failed after retries", "error", writeErr, "client_id", c.id)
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

// SendTo sends a message to a specific user by broadcasting to their personal topic.
func (h *WSHub) SendTo(userID string, data json.RawMessage) error {
	return h.Broadcast(WSMessage{
		Topic: h.config.UserTopicPrefix + userID,
		Data:  data,
	})
}
