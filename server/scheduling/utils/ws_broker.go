package utils

import (
	"context"
	"fmt"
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
	PingInterval      = 30 * time.Second // Intervalo para keep-alive
	IdleTimeout       = 5 * time.Minute  // Timeout para inactividad de mensajes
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
	mu            sync.RWMutex
	clients       map[*websocket.Conn]string    // Conexión → client ID
	lastActivity  map[*websocket.Conn]time.Time // Conexión → última actividad
	broadcast     chan broadcastMsg             // Canal para mensajes locales
	quit          chan struct{}                 // Canal para cerrar el broker
	activeClients int                           // Contador de conexiones activas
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
		clients:       make(map[*websocket.Conn]string),
		lastActivity:  make(map[*websocket.Conn]time.Time),
		broadcast:     make(chan broadcastMsg, 1000), // Buffer para evitar bloqueos
		quit:          make(chan struct{}),
		activeClients: 0,
	}
	go b.run()
	rlog.Info("WebSocket broker initialized", "active_clients", b.activeClients)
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

// Register agrega un cliente WebSocket, valida clientID, inicia ping/pong y monitoreo de inactividad.
func (b *WSBroker) Register(conn *websocket.Conn, clientID string) error {
	// Validar o generar clientID
	if clientID == "" || !isValidUUID(clientID) {
		clientID = uuid.New().String()
		rlog.Info("generated new clientID", "client_id", clientID)
	}

	// Verificar unicidad de clientID
	b.mu.RLock()
	for _, id := range b.clients {
		if id == clientID {
			b.mu.RUnlock()
			return fmt.Errorf("clientID %s already in use", clientID)
		}
	}
	b.mu.RUnlock()

	// Configurar límites y keep-alive
	conn.SetReadLimit(MaxMessageSize)
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(PingInterval * 2))
	})

	b.mu.Lock()
	b.clients[conn] = clientID
	b.lastActivity[conn] = time.Now()
	b.activeClients++
	b.mu.Unlock()

	rlog.Info("client registered", "client_id", clientID, "active_clients", b.activeClients)
	go b.keepAlive(conn)
	go b.monitorIdle(conn, clientID)
	go b.handle(conn, clientID)
	return nil
}

// isValidUUID verifica si un string es un UUID válido.
func isValidUUID(id string) bool {
	_, err := uuid.Parse(id)
	return err == nil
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

// monitorIdle verifica la inactividad de mensajes y cierra la conexión si excede el timeout.
func (b *WSBroker) monitorIdle(conn *websocket.Conn, clientID string) {
	ticker := time.NewTicker(30 * time.Second) // Verificar cada 30 segundos
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			b.mu.RLock()
			lastActivity, exists := b.lastActivity[conn]
			b.mu.RUnlock()
			if !exists {
				return
			}
			if time.Since(lastActivity) > IdleTimeout {
				rlog.Info("closing inactive client", "client_id", clientID, "inactive_for", time.Since(lastActivity))
				conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Inactivity timeout"))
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
		if err := conn.SetReadDeadline(time.Now().Add(PingInterval * 2)); err != nil {
			rlog.Error("failed to set read deadline", "client_id", clientID, "err", err)
			return
		}
		mt, msg, err := conn.ReadMessage()
		if err != nil {
			if !websocket.IsCloseError(err, websocket.CloseNormalClosure, websocket.CloseGoingAway) {
				rlog.Info("client disconnected", "client_id", clientID, "err", err)
			}
			return
		}
		if len(msg) > MaxMessageSize {
			rlog.Warn("message too large", "client_id", clientID, "size", len(msg))
			continue
		}
		// Actualizar última actividad
		b.mu.Lock()
		b.lastActivity[conn] = time.Now()
		b.mu.Unlock()
		b.Broadcast(mt, msg, clientID)
	}
}

// removeClient elimina un cliente de manera segura y cierra la conexión.
func (b *WSBroker) removeClient(conn *websocket.Conn) {
	b.mu.Lock()
	clientID, exists := b.clients[conn]
	if exists {
		b.activeClients--
		delete(b.clients, conn)
		delete(b.lastActivity, conn)
	}
	b.mu.Unlock()
	conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Connection closed"))
	conn.Close()
	rlog.Info("client removed", "client_id", clientID, "active_clients", b.activeClients)
}

// Broadcast envía un mensaje a clientes locales y lo publica globalmente.
func (b *WSBroker) Broadcast(mt int, msg []byte, senderID string) {
	select {
	case b.broadcast <- broadcastMsg{mt: mt, payload: msg, excludeID: senderID}:
	default:
		rlog.Warn("broadcast channel full, dropping message")
	}
	ctx := context.Background()
	for i := 0; i < PublishRetryCount; i++ {
		_, err := wsTopic.Publish(ctx, &WSMessage{Payload: msg, Sender: senderID})
		if err == nil {
			return
		}
		rlog.Warn("failed to publish, retrying", "attempt", i+1, "err", err)
		time.Sleep(PublishRetryDelay)
	}
	rlog.Error("failed to publish after retries", "sender_id", senderID)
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
			rlog.Error("failed to write message", "client_id", id, "err", err)
			go b.removeClient(conn)
		}
	}
}

// Close detiene el broker y cierra todas las conexiones.
func (b *WSBroker) Close() {
	close(b.quit)
	b.mu.Lock()
	for conn := range b.clients {
		conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Broker shutdown"))
		conn.Close()
		delete(b.clients, conn)
		delete(b.lastActivity, conn)
	}
	b.activeClients = 0
	b.mu.Unlock()
	rlog.Info("WebSocket broker closed", "active_clients", b.activeClients)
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
