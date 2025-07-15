package utils

import (
	"context"
	"sync"
	"time"

	"encore.dev/pubsub"
	"encore.dev/rlog"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

// Configuración para el WebSocket broker, ajustable para producción.
const (
	MaxMessageSize    = 1024 * 1024 // 1MB límite de tamaño de mensaje
	PublishRetryCount = 3           // Intentos de publicación en Pub/Sub
	PublishRetryDelay = 100 * time.Millisecond
	PingInterval      = 30 * time.Second // Intervalo para mantener conexiones vivas
)

// WSMessage representa la estructura de mensajes intercambiados vía Pub/Sub.
type WSMessage struct {
	Payload []byte `json:"payload"`
	Sender  string `json:"sender"` // UUID único del cliente
}

// wsTopic es el topic global de Pub/Sub para mensajes WebSocket.
var wsTopic = pubsub.NewTopic[*WSMessage]("ws-topic", pubsub.TopicConfig{
	DeliveryGuarantee: pubsub.AtLeastOnce,
})

// WSBroker gestiona clientes WebSocket y distribución de mensajes.
type WSBroker struct {
	mu        sync.RWMutex
	clients   map[*websocket.Conn]string // Conexión → client ID
	broadcast chan broadcastMsg          // Canal para mensajes locales
	quit      chan struct{}              // Canal para cerrar el broker
}

// broadcastMsg encapsula un mensaje para difusión local.
type broadcastMsg struct {
	mt        int
	payload   []byte
	excludeID string
}

// Singleton broker instance
var Broker = NewWSBroker()

// NewWSBroker inicializa un nuevo WSBroker con soporte para concurrencia.
func NewWSBroker() *WSBroker {
	b := &WSBroker{
		clients:   make(map[*websocket.Conn]string),
		broadcast: make(chan broadcastMsg, 100), // Buffer para evitar bloqueos
		quit:      make(chan struct{}),
	}
	go b.run() // Inicia el loop de difusión
	return b
}

// run maneja mensajes entrantes del canal broadcast.
func (b *WSBroker) run() {
	for {
		select {
		case msg := <-b.broadcast:
			b.broadcastLocalFiltered(msg.mt, msg.payload, msg.excludeID)
		case <-b.quit:
			return
		}
	}
}

// Register agrega un cliente WebSocket, inicia ping/pong y escucha mensajes.
func (b *WSBroker) Register(conn *websocket.Conn) error {
	clientID := uuid.New().String() // UUID para identificación única

	// Configurar límites y keep-alive
	conn.SetReadLimit(MaxMessageSize)
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(PingInterval * 2))
	})

	b.mu.Lock()
	b.clients[conn] = clientID
	b.mu.Unlock()

	go b.keepAlive(conn)
	go b.handle(conn, clientID)
	return nil
}

// keepAlive envía mensajes ping para mantener la conexión viva.
func (b *WSBroker) keepAlive(conn *websocket.Conn) {
	ticker := time.NewTicker(PingInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			if err := conn.WriteControl(websocket.PingMessage, []byte{}, time.Now().Add(5*time.Second)); err != nil {
				b.removeClient(conn)
				return
			}
		case <-b.quit:
			return
		}
	}
}

// handle lee mensajes de un cliente y los difunde.
func (b *WSBroker) handle(conn *websocket.Conn, clientID string) {
	defer b.removeClient(conn)

	for {
		// Establecer timeout de lectura
		if err := conn.SetReadDeadline(time.Now().Add(PingInterval * 2)); err != nil {
			rlog.Error("failed to set read deadline", "err", err)
			return
		}

		mt, msg, err := conn.ReadMessage()
		if err != nil {
			if !websocket.IsCloseError(err, websocket.CloseNormalClosure, websocket.CloseGoingAway) {
				rlog.Info("client disconnected", "clientID", clientID, "err", err)
			}
			return
		}

		// Validar tamaño del mensaje
		if len(msg) > MaxMessageSize {
			rlog.Warn("message too large", "clientID", clientID, "size", len(msg))
			continue
		}

		b.Broadcast(mt, msg, clientID)
	}
}

// removeClient elimina un cliente de manera segura y cierra la conexión.
func (b *WSBroker) removeClient(conn *websocket.Conn) {
	b.mu.Lock()
	delete(b.clients, conn)
	b.mu.Unlock()
	conn.Close()
}

// Broadcast envía un mensaje a clientes locales y lo publica globalmente.
func (b *WSBroker) Broadcast(mt int, msg []byte, senderID string) {
	// Difusión local a través del canal
	select {
	case b.broadcast <- broadcastMsg{mt: mt, payload: msg, excludeID: senderID}:
	default:
		rlog.Warn("broadcast channel full, dropping message")
	}

	// Publicación global con reintentos
	ctx := context.Background()
	for i := 0; i < PublishRetryCount; i++ {
		_, err := wsTopic.Publish(ctx, &WSMessage{Payload: msg, Sender: senderID})
		if err == nil {
			return
		}
		rlog.Warn("failed to publish, retrying", "attempt", i+1, "err", err)
		time.Sleep(PublishRetryDelay)
	}
	rlog.Error("failed to publish after retries", "senderID", senderID)
}

// broadcastLocalFiltered envía un mensaje a todos los clientes locales, excluyendo excludeID.
func (b *WSBroker) broadcastLocalFiltered(mt int, msg []byte, excludeID string) {
	b.mu.RLock()
	defer b.mu.RUnlock()

	for conn, id := range b.clients {
		if id == excludeID {
			continue
		}
		if err := conn.WriteMessage(mt, msg); err != nil {
			rlog.Error("failed to write message", "clientID", id, "err", err)
			go b.removeClient(conn)
		}
	}
}

// Close detiene el broker y cierra todas las conexiones.
func (b *WSBroker) Close() {
	close(b.quit)
	b.mu.Lock()
	for conn := range b.clients {
		conn.Close()
		delete(b.clients, conn)
	}
	b.mu.Unlock()
}

// Suscripción para recibir mensajes de Pub/Sub y difundirlos localmente.
var _ = pubsub.NewSubscription(
	wsTopic, "ws-subscription",
	pubsub.SubscriptionConfig[*WSMessage]{
		Handler: func(ctx context.Context, msg *WSMessage) error {
			Broker.broadcastLocalFiltered(websocket.BinaryMessage, msg.Payload, msg.Sender)
			return nil
		},
	},
)
