package utils

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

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
}

// Hub maintains the set of active clients and topic subscriptions.
type Hub struct {
	clients       map[*Client]struct{}
	subscriptions map[string]map[*Client]struct{}
	register      chan *Client
	unregister    chan *Client
	broadcast     chan Message
	mu            sync.RWMutex
}

// NewHub initializes and returns a new Hub instance.
func NewHub() *Hub {
	h := &Hub{
		clients:       make(map[*Client]struct{}),
		subscriptions: make(map[string]map[*Client]struct{}),
		register:      make(chan *Client),
		unregister:    make(chan *Client),
		broadcast:     make(chan Message, 1000),
	}
	go h.run()
	return h
}

// run starts the main loop to manage client events and broadcasts.
func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = struct{}{}
			h.mu.Unlock()

		case client := <-h.unregister:
			h.mu.Lock()
			delete(h.clients, client)
			for topic := range client.topics {
				delete(h.subscriptions[topic], client)
			}
			h.mu.Unlock()
			close(client.send)

		case msg := <-h.broadcast:
			h.mu.RLock()
			clients := h.subscriptions[msg.Topic]
			for c := range clients {
				select {
				case c.send <- msg:
				default:
					close(c.send)
					h.mu.RUnlock()
					h.mu.Lock()
					delete(h.clients, c)
					h.mu.Unlock()
					h.mu.RLock()
				}
			}
			h.mu.RUnlock()
		}
	}
}

// Subscribe registers a client to a given topic.
func (h *Hub) Subscribe(client *Client, topic string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, ok := h.subscriptions[topic]; !ok {
		h.subscriptions[topic] = make(map[*Client]struct{})
	}
	h.subscriptions[topic][client] = struct{}{}
	client.topics[topic] = struct{}{}
}

// ServeWS upgrades the HTTP connection to a WebSocket and registers the client.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	upgrader := websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool { return true },
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("WebSocket upgrade error:", err)
		return
	}
	defer conn.Close()

	client := &Client{
		conn:   conn,
		send:   make(chan Message, 256),
		topics: make(map[string]struct{}),
	}

	h.register <- client
	defer func() { h.unregister <- client }()

	go client.writePump()
	client.readPump(h)
}

// readPump handles incoming messages from the client.
func (c *Client) readPump(h *Hub) {
	for {
		_, msgBytes, err := c.conn.ReadMessage()
		if err != nil {
			rlog.Error("WebSocket read error:", err)
			break
		}

		var msg Message
		if err := json.Unmarshal(msgBytes, &msg); err != nil {
			rlog.Error("Invalid message format:", err)
			continue
		}

		h.Subscribe(c, msg.Topic)
	}
}

// writePump sends messages from the hub to the WebSocket client.
func (c *Client) writePump() {
	for msg := range c.send {
		msgBytes, err := json.Marshal(msg)
		if err != nil {
			rlog.Error("Error marshaling message:", err)
			continue
		}
		c.conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
		if err := c.conn.WriteMessage(websocket.TextMessage, msgBytes); err != nil {
			rlog.Error("WebSocket write error:", err)
			break
		}
	}
}
