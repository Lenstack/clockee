package utils

import (
	"sync"

	"github.com/gorilla/websocket"
)

type Broker struct {
	mu      sync.Mutex
	clients map[*websocket.Conn]bool
}

func NewWSBroker() *Broker {
	return &Broker{clients: make(map[*websocket.Conn]bool)}
}

func (b *Broker) Register(conn *websocket.Conn) {
	b.mu.Lock()
	b.clients[conn] = true
	b.mu.Unlock()
	go b.handle(conn)
}

func (b *Broker) handle(conn *websocket.Conn) {
	defer func() {
		b.mu.Lock()
		delete(b.clients, conn)
		b.mu.Unlock()
		conn.Close()
	}()
	for {
		mt, msg, err := conn.ReadMessage()
		if err != nil {
			return
		}
		b.Broadcast(mt, msg)
	}
}

func (b *Broker) Broadcast(mt int, msg []byte) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for c := range b.clients {
		if err := c.WriteMessage(mt, msg); err != nil {
			c.Close()
			delete(b.clients, c)
		}
	}
}
