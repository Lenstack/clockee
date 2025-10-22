package shared

import (
	"encoding/json"
	"sync"
	"time"
)

type SSEConfig struct {
	HeartbeatInterval time.Duration
	ClientTimeout     time.Duration
	MaxClientsPerHub  int
}

var SSEDefaultConfig = SSEConfig{
	HeartbeatInterval: 30 * time.Second,
	ClientTimeout:     5 * time.Minute,
	MaxClientsPerHub:  10000,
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
	clients    map[string]*SSEClient
	broadcast  chan SSEMessage
	register   chan *SSEClient
	unregister chan string
	heartbeat  *time.Ticker
	mu         sync.Mutex
	cfg        SSEConfig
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
	h := &SSEHub{
		clients:    make(map[string]*SSEClient),
		broadcast:  make(chan SSEMessage, 1000),
		register:   make(chan *SSEClient),
		unregister: make(chan string),
		heartbeat:  time.NewTicker(cfg.HeartbeatInterval),
		cfg:        cfg,
	}
	return h
}

func (h *SSEHub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			if len(h.clients) >= h.cfg.MaxClientsPerHub {
				close(client.SendChan)
			} else {
				h.clients[client.Id] = client
			}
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
		}
	}
}

func (h *SSEHub) broadcastMessage(msg SSEMessage) {
	h.mu.Lock()
	defer h.mu.Unlock()

	for _, client := range h.clients {
		if _, subbed := client.Subscriptions[msg.Topic]; subbed || msg.Topic == "global" {
			if msg.Filter == "" || msg.Filter == client.Id {
				select {
				case client.SendChan <- string(msg.Data):
					client.LastPing = time.Now()
				default:
					go func(id string) { h.unregister <- id }(client.Id)
				}
			}
		}
	}
}

func (h *SSEHub) sendHeartbeats() {
	h.mu.Lock()
	defer h.mu.Unlock()

	now := time.Now()
	for id, client := range h.clients {
		if now.Sub(client.LastPing) > h.cfg.ClientTimeout {
			go func(id string) { h.unregister <- id }(id)
			continue
		}
		select {
		case client.SendChan <- ":ping":
			client.LastPing = now
		default:
			go func(id string) { h.unregister <- id }(id)
		}
	}
}
