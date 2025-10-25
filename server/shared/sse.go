package shared

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type SSEConfig struct {
	HeartbeatInterval time.Duration
	ClientTimeout     time.Duration
	MaxClientsPerHub  int
	SendBufferSize    int
	BroadcastBuffer   int
}

var SSEDefaultConfig = SSEConfig{
	HeartbeatInterval: 30 * time.Second,
	ClientTimeout:     5 * time.Minute,
	MaxClientsPerHub:  10000,
	SendBufferSize:    256,
	BroadcastBuffer:   10000,
}

type SSEMessage struct {
	Id     string          `json:"id"`
	Topic  string          `json:"topic"`
	Data   json.RawMessage `json:"data"`
	Filter string          `json:"filter,omitempty"`
}

type SSEClient struct {
	Id            string
	SendChan      chan string
	Subscriptions map[string]struct{}
	LastPing      time.Time
}

type SSEHub struct {
	clients      map[string]*SSEClient
	broadcast    chan SSEMessage
	register     chan *SSEClient
	unregister   chan string
	heartbeat    *time.Ticker
	mu           sync.RWMutex
	cfg          SSEConfig
	nextClientId atomic.Int64
	done         chan struct{}
}

func NewSSEHub(cfg SSEConfig) *SSEHub {
	if cfg.HeartbeatInterval == 0 {
		cfg.HeartbeatInterval = SSEDefaultConfig.HeartbeatInterval
	}
	if cfg.ClientTimeout == 0 {
		cfg.ClientTimeout = SSEDefaultConfig.ClientTimeout
	}
	if cfg.MaxClientsPerHub == 0 {
		cfg.MaxClientsPerHub = SSEDefaultConfig.MaxClientsPerHub
	}
	if cfg.SendBufferSize == 0 {
		cfg.SendBufferSize = SSEDefaultConfig.SendBufferSize
	}
	if cfg.BroadcastBuffer == 0 {
		cfg.BroadcastBuffer = SSEDefaultConfig.BroadcastBuffer
	}
	h := &SSEHub{
		clients:    make(map[string]*SSEClient),
		broadcast:  make(chan SSEMessage, cfg.BroadcastBuffer),
		register:   make(chan *SSEClient),
		unregister: make(chan string),
		heartbeat:  time.NewTicker(cfg.HeartbeatInterval),
		done:       make(chan struct{}),
		cfg:        cfg,
	}
	return h
}

func (h *SSEHub) Run() {
	defer h.heartbeat.Stop()
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			if len(h.clients) >= h.cfg.MaxClientsPerHub {
				h.mu.Unlock()
				close(client.SendChan)
				continue
			}
			h.clients[client.Id] = client
			h.mu.Unlock()
		case clientID := <-h.unregister:
			h.mu.Lock()
			if client, ok := h.clients[clientID]; ok {
				delete(h.clients, clientID)
				close(client.SendChan)
			}
			h.mu.Unlock()
		case msg := <-h.broadcast:
			h.broadcastMessage(msg)
		case <-h.heartbeat.C:
			h.sendHeartbeats()
		case <-h.done:
			h.mu.Lock()
			for _, client := range h.clients {
				close(client.SendChan)
			}
			h.clients = make(map[string]*SSEClient)
			h.mu.Unlock()
			return
		}
	}
}

func (h *SSEHub) Shutdown() {
	close(h.done)
	<-h.done // Wait for Run to exit
}

func (h *SSEHub) Subscribe(client *SSEClient, topic string) {
	h.mu.Lock()
	client.Subscriptions[topic] = struct{}{}
	h.mu.Unlock()
}

func (h *SSEHub) Unsubscribe(client *SSEClient, topic string) {
	h.mu.Lock()
	delete(client.Subscriptions, topic)
	h.mu.Unlock()
}

func (h *SSEHub) SendTo(clientID string, payload json.RawMessage) error {
	h.mu.RLock()
	client, ok := h.clients[clientID]
	h.mu.RUnlock()
	if !ok {
		return fmt.Errorf("client %s not found", clientID)
	}

	select {
	case client.SendChan <- string(payload):
		h.mu.Lock()
		if c, ok := h.clients[clientID]; ok && c == client {
			c.LastPing = time.Now()
		}
		h.mu.Unlock()
		return nil
	default:
		go func() {
			h.unregister <- clientID
		}()
		return errors.New("send failed: client send queue full")
	}
}

func (h *SSEHub) broadcastMessage(msg SSEMessage) {
	h.mu.RLock()
	toUnregister := make([]string, 0, 32) // Pre-allocate small buffer
	for _, client := range h.clients {
		if _, subbed := client.Subscriptions[msg.Topic]; subbed || msg.Topic == "global" {
			if msg.Filter == "" || msg.Filter == client.Id {
				select {
				case client.SendChan <- string(msg.Data):
					client.LastPing = time.Now()
				default:
					toUnregister = append(toUnregister, client.Id)
				}
			}
		}
	}
	h.mu.RUnlock()

	if len(toUnregister) > 0 {
		h.mu.Lock()
		for _, id := range toUnregister {
			if client, ok := h.clients[id]; ok {
				delete(h.clients, id)
				close(client.SendChan)
			}
		}
		h.mu.Unlock()
	}
}

func (h *SSEHub) sendHeartbeats() {
	h.mu.RLock()
	toUnregister := make([]string, 0, 32)
	now := time.Now()
	for id, client := range h.clients {
		if now.Sub(client.LastPing) > h.cfg.ClientTimeout {
			toUnregister = append(toUnregister, id)
			continue
		}
		select {
		case client.SendChan <- ":ping":
			client.LastPing = now
		default:
			toUnregister = append(toUnregister, id)
		}
	}
	h.mu.RUnlock()

	if len(toUnregister) > 0 {
		h.mu.Lock()
		for _, id := range toUnregister {
			if client, ok := h.clients[id]; ok {
				delete(h.clients, id)
				close(client.SendChan)
			}
		}
		h.mu.Unlock()
	}
}

// ServeSSE handles an HTTP request for Server-Sent Events.
func (hub *SSEHub) ServeSSE(w http.ResponseWriter, r *http.Request) {
	if r.Method != "GET" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Set SSE headers
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("Access-Control-Allow-Origin", "*")

	// Create client
	clientId := strconv.FormatInt(hub.nextClientId.Add(1), 10)
	client := &SSEClient{
		Id:            clientId,
		SendChan:      make(chan string, hub.cfg.SendBufferSize),
		Subscriptions: make(map[string]struct{}),
		LastPing:      time.Now(),
	}

	// Subscribe to initial topics from query param
	if topics := r.URL.Query().Get("topics"); topics != "" {
		for topic := range strings.SplitSeq(topics, ",") {
			topic = strings.TrimSpace(topic)
			if topic != "" {
				hub.Subscribe(client, topic)
			}
		}
	}

	// Register client
	hub.register <- client

	// Notify client connected (optional)
	connectedMsg := `{"status":"connected"}`
	select {
	case client.SendChan <- connectedMsg:
	default:
		// If buffer full already, unlikely
	}

	flusher, canFlush := w.(http.Flusher)

	for data := range client.SendChan {
		var eventData string
		if data == ":ping" {
			eventData = ":\n\n"
		} else {
			eventData = fmt.Sprintf("data: %s\n\n", data)
		}

		if _, err := io.WriteString(w, eventData); err != nil {
			hub.unregister <- client.Id
			return
		}

		if canFlush {
			flusher.Flush()
		}
	}
}
