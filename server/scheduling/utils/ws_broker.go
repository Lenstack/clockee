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

// Config define parámetros configurables para el WSBroker.
type Config struct {
	MaxMessageSize    int64                               // Límite de tamaño de mensaje en bytes (default: 1MB)
	PublishRetryCount int                                 // Número de reintentos para publicación en Pub/Sub (default: 3)
	PublishRetryDelay time.Duration                       // Retraso entre reintentos (default: 100ms)
	PingInterval      time.Duration                       // Intervalo para mensajes ping (default: 30s)
	IdleTimeout       time.Duration                       // Timeout por inactividad (default: 5m)
	MaxConnections    int                                 // Límite de conexiones simultáneas (default: 1000)
	ValidateMessage   func([]byte) error                  // Función opcional para validar mensajes
	ValidateMetadata  func(map[string]string) error       // Función opcional para validar metadatos
	Authenticate      func(*websocket.Conn, string) error // Función opcional para autenticar clientes
}

// DefaultConfig proporciona valores por defecto para el broker.
func DefaultConfig() Config {
	return Config{
		MaxMessageSize:    1024 * 1024, // 1MB
		PublishRetryCount: 3,
		PublishRetryDelay: 100 * time.Millisecond,
		PingInterval:      30 * time.Second,
		IdleTimeout:       5 * time.Minute,
		MaxConnections:    1000, // Límite razonable para producción
		ValidateMessage:   nil,
		ValidateMetadata:  nil,
		Authenticate:      nil,
	}
}

// WSMessage representa un mensaje genérico para WebSocket y Pub/Sub.
type WSMessage struct {
	Payload  []byte            `json:"payload"`  // Datos del mensaje (binario o textual)
	Sender   string            `json:"sender"`   // Identificador único del cliente
	Metadata map[string]string `json:"metadata"` // Metadatos como pares clave-valor
}

// WSBroker gestiona conexiones WebSocket y distribución de mensajes de forma agnóstica.
type WSBroker struct {
	config           Config
	mu               sync.RWMutex
	clients          map[*websocket.Conn]string    // Conexión → client ID
	lastActivity     map[*websocket.Conn]time.Time // Conexión → última actividad
	broadcast        chan broadcastMsg             // Canal para mensajes locales
	broadcastQueue   []broadcastMsg                // Cola temporal si el canal está lleno
	quit             chan struct{}                 // Canal para cerrar el broker
	activeClients    int                           // Contador de conexiones activas
	messagesSent     int64                         // Contador de mensajes enviados
	messagesReceived int64                         // Contador de mensajes recibidos
}

// broadcastMsg encapsula un mensaje para difusión local.
type broadcastMsg struct {
	mt        int
	payload   []byte
	excludeID string
}

// NewWSBroker inicializa un nuevo WSBroker con la configuración proporcionada.
func NewWSBroker(config Config) *WSBroker {
	if config.MaxMessageSize <= 0 {
		config.MaxMessageSize = DefaultConfig().MaxMessageSize
	}
	if config.PublishRetryCount <= 0 {
		config.PublishRetryCount = DefaultConfig().PublishRetryCount
	}
	if config.PublishRetryDelay <= 0 {
		config.PublishRetryDelay = DefaultConfig().PublishRetryDelay
	}
	if config.PingInterval <= 0 {
		config.PingInterval = DefaultConfig().PingInterval
	}
	if config.IdleTimeout <= 0 {
		config.IdleTimeout = DefaultConfig().IdleTimeout
	}
	if config.MaxConnections <= 0 {
		config.MaxConnections = DefaultConfig().MaxConnections
	}

	b := &WSBroker{
		config:           config,
		clients:          make(map[*websocket.Conn]string),
		lastActivity:     make(map[*websocket.Conn]time.Time),
		broadcast:        make(chan broadcastMsg, 1000),
		broadcastQueue:   make([]broadcastMsg, 0, 100), // Cola temporal para mensajes
		quit:             make(chan struct{}),
		activeClients:    0,
		messagesSent:     0,
		messagesReceived: 0,
	}
	go b.run()
	rlog.Info("WebSocket broker initialized", "max_connections", config.MaxConnections)
	return b
}

// run maneja mensajes entrantes del canal broadcast y procesa la cola temporal.
func (b *WSBroker) run() {
	for {
		select {
		case msg := <-b.broadcast:
			b.processBroadcast(msg)
		case <-b.quit:
			return
		}
	}
}

// processBroadcast maneja un mensaje de difusión, usando la cola si el canal está lleno.
func (b *WSBroker) processBroadcast(msg broadcastMsg) {
	b.mu.Lock()
	b.messagesSent++
	b.mu.Unlock()

	select {
	case b.broadcast <- msg:
		b.broadcastLocalFiltered(msg.mt, msg.payload, msg.excludeID)
	default:
		// Canal lleno: añadir a la cola temporal
		b.mu.Lock()
		if len(b.broadcastQueue) < cap(b.broadcastQueue) {
			b.broadcastQueue = append(b.broadcastQueue, msg)
			rlog.Warn("broadcast channel full, queued message", "queue_size", len(b.broadcastQueue))
		} else {
			rlog.Error("broadcast queue full, dropping message")
		}
		b.mu.Unlock()
	}

	// Procesar mensajes en la cola
	b.processQueue()
}

// processQueue intenta enviar mensajes de la cola temporal.
func (b *WSBroker) processQueue() {
	b.mu.Lock()
	defer b.mu.Unlock()
	for len(b.broadcastQueue) > 0 {
		select {
		case b.broadcast <- b.broadcastQueue[0]:
			b.broadcastLocalFiltered(b.broadcastQueue[0].mt, b.broadcastQueue[0].payload, b.broadcastQueue[0].excludeID)
			b.broadcastQueue = b.broadcastQueue[1:]
		default:
			return // Canal aún lleno, intentar de nuevo más tarde
		}
	}
}

// Register agrega un cliente WebSocket, valida clientID, autentica y inicia ping/pong.
func (b *WSBroker) Register(conn *websocket.Conn, clientID string) error {
	// Verificar límite de conexiones
	b.mu.RLock()
	if b.activeClients >= b.config.MaxConnections {
		b.mu.RUnlock()
		return fmt.Errorf("max connections reached: %d", b.config.MaxConnections)
	}
	b.mu.RUnlock()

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

	// Autenticar cliente si se proporcionó una función
	if b.config.Authenticate != nil {
		if err := b.config.Authenticate(conn, clientID); err != nil {
			return fmt.Errorf("authentication failed: %v", err)
		}
	}

	// Configurar límites y keep-alive
	conn.SetReadLimit(b.config.MaxMessageSize)
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(b.config.PingInterval * 2))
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
	ticker := time.NewTicker(b.config.PingInterval)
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
	ticker := time.NewTicker(30 * time.Second)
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
			if time.Since(lastActivity) > b.config.IdleTimeout {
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

// handle lee mensajes de un cliente, los valida y los difunde.
func (b *WSBroker) handle(conn *websocket.Conn, clientID string) {
	defer b.removeClient(conn)
	for {
		if err := conn.SetReadDeadline(time.Now().Add(b.config.PingInterval * 2)); err != nil {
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
		if len(msg) > int(b.config.MaxMessageSize) {
			rlog.Warn("message too large", "client_id", clientID, "size", len(msg))
			continue
		}
		// Validar mensaje si se proporcionó un validador
		if b.config.ValidateMessage != nil {
			if err := b.config.ValidateMessage(msg); err != nil {
				rlog.Warn("invalid message", "client_id", clientID, "err", err)
				continue
			}
		}
		// Actualizar última actividad y métricas
		b.mu.Lock()
		b.lastActivity[conn] = time.Now()
		b.messagesReceived++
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
	// Validar metadatos si se proporcionó un validador
	metadata := make(map[string]string) // Por defecto vacío
	if b.config.ValidateMetadata != nil {
		if err := b.config.ValidateMetadata(metadata); err != nil {
			rlog.Warn("invalid metadata", "sender_id", senderID, "err", err)
			return
		}
	}

	select {
	case b.broadcast <- broadcastMsg{mt: mt, payload: msg, excludeID: senderID}:
	default:
		b.mu.Lock()
		if len(b.broadcastQueue) < cap(b.broadcastQueue) {
			b.broadcastQueue = append(b.broadcastQueue, broadcastMsg{mt: mt, payload: msg, excludeID: senderID})
			rlog.Warn("broadcast channel full, queued message", "queue_size", len(b.broadcastQueue))
		} else {
			rlog.Error("broadcast queue full, dropping message")
		}
		b.mu.Unlock()
	}

	ctx := context.Background()
	for i := 0; i < b.config.PublishRetryCount; i++ {
		_, err := wsTopic.Publish(ctx, &WSMessage{
			Payload:  msg,
			Sender:   senderID,
			Metadata: metadata,
		})
		if err == nil {
			return
		}
		rlog.Warn("failed to publish, retrying", "attempt", i+1, "err", err)
		time.Sleep(b.config.PublishRetryDelay)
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
	rlog.Info("WebSocket broker closed", "active_clients", b.activeClients, "messages_sent", b.messagesSent, "messages_received", b.messagesReceived)
	b.mu.Unlock()
}

// GetMetrics devuelve métricas básicas del broker.
func (b *WSBroker) GetMetrics() (activeClients int, messagesSent, messagesReceived int64) {
	b.mu.RLock()
	defer b.mu.RUnlock()
	return b.activeClients, b.messagesSent, b.messagesReceived
}

// wsTopic es el topic global de Pub/Sub para mensajes WebSocket.
var wsTopic = pubsub.NewTopic[*WSMessage]("ws-topic", pubsub.TopicConfig{
	DeliveryGuarantee: pubsub.AtLeastOnce,
})

// Suscripción para recibir mensajes de Pub/Sub y difundirlos localmente.
var _ = pubsub.NewSubscription(
	wsTopic, "ws-subscription",
	pubsub.SubscriptionConfig[*WSMessage]{
		Handler: func(ctx context.Context, msg *WSMessage) error {
			// Validar mensaje si se proporcionó un validador
			if Broker.config.ValidateMessage != nil {
				if err := Broker.config.ValidateMessage(msg.Payload); err != nil {
					rlog.Warn("invalid message from Pub/Sub", "sender_id", msg.Sender, "err", err)
					return nil
				}
			}
			// Validar metadatos si se proporcionó un validador
			if Broker.config.ValidateMetadata != nil {
				if err := Broker.config.ValidateMetadata(msg.Metadata); err != nil {
					rlog.Warn("invalid metadata from Pub/Sub", "sender_id", msg.Sender, "err", err)
					return nil
				}
			}
			Broker.broadcastLocalFiltered(websocket.BinaryMessage, msg.Payload, msg.Sender)
			return nil
		},
	},
)

// Singleton broker instance
var Broker = NewWSBroker(DefaultConfig())
