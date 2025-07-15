package utils

import (
	"context"
	"sync"

	"encore.dev/pubsub"
	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

// WSMessage represents the message structure sent through the Pub/Sub topic.
type WSMessage struct {
	Payload []byte
}

// wsTopic is the global Pub/Sub topic used to distribute messages across instances.
var wsTopic = pubsub.NewTopic[*WSMessage]("ws-topic", pubsub.TopicConfig{
	DeliveryGuarantee: pubsub.AtLeastOnce,
})

// WSBroker manages local WebSocket client connections and message broadcasting.
type WSBroker struct {
	mu      sync.Mutex
	clients map[*websocket.Conn]bool
}

// Broker is the singleton instance of WSBroker used across the application.
var Broker = NewWSBroker()

// NewWSBroker creates a new instance of WSBroker.
func NewWSBroker() *WSBroker {
	return &WSBroker{clients: make(map[*websocket.Conn]bool)}
}

// Register adds a new WebSocket client and starts listening for its messages.
func (b *WSBroker) Register(conn *websocket.Conn) {
	b.mu.Lock()
	b.clients[conn] = true
	b.mu.Unlock()
	go b.handle(conn)
}

// handle listens for incoming messages from a single WebSocket client,
// and broadcasts them both locally and globally via Pub/Sub.
func (b *WSBroker) handle(conn *websocket.Conn) {
	defer func() {
		b.mu.Lock()
		delete(b.clients, conn)
		b.mu.Unlock()
		conn.Close()
	}()
	for {
		mt, msg, err := conn.ReadMessage()
		if err != nil {
			rlog.Info("client disconnected", "err", err)
			return
		}
		b.Broadcast(mt, msg)
	}
}

// Broadcast sends a message to all connected local WebSocket clients,
// and also publishes it to the global Pub/Sub topic.
func (b *WSBroker) Broadcast(mt int, msg []byte) {
	// Send to all local clients
	b.mu.Lock()
	for c := range b.clients {
		if err := c.WriteMessage(mt, msg); err != nil {
			c.Close()
			delete(b.clients, c)
		}
	}
	b.mu.Unlock()

	// Publish to global Pub/Sub topic
	ctx := context.Background()
	_, err := wsTopic.Publish(ctx, &WSMessage{Payload: msg})
	if err != nil {
		rlog.Error("failed to publish WebSocket message", "err", err)
	}
}

// Subscription that listens to the Pub/Sub topic and rebroadcasts messages
// to all local WebSocket clients on this instance.
var _ = pubsub.NewSubscription(
	wsTopic, "ws-subscription",
	pubsub.SubscriptionConfig[*WSMessage]{
		Handler: func(ctx context.Context, msg *WSMessage) error {
			Broker.Broadcast(websocket.BinaryMessage, msg.Payload)
			return nil
		},
	},
)
