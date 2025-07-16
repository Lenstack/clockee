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
// Ahora incluye un campo Topic para enrutamiento.
type WSMessage struct {
	Payload  []byte            `json:"payload"`  // Datos del mensaje (binario o textual)
	Sender   string            `json:"sender"`   // Identificador único del cliente
	Topic    string            `json:"topic"`    // Tema al que se envía el mensaje
	Metadata map[string]string `json:"metadata"` // Metadatos como pares clave-valor
}

// WSBroker gestiona conexiones WebSocket y distribución de mensajes de forma agnóstica.
type WSBroker struct {
	config           Config
	mu               sync.RWMutex
	clients          map[*websocket.Conn]string              // clients: Conexión → client ID. Mantiene un registro de todas las conexiones activas.
	clientTopics     map[string]map[string]struct{}          // clientTopics: client ID → map[topic]struct{}. Mantiene un registro de los temas a los que cada cliente está suscrito.
	topics           map[string]map[*websocket.Conn]struct{} // topics: topic → map[connection]struct{}. Mantiene un registro de las conexiones suscritas a cada tema.
	lastActivity     map[*websocket.Conn]time.Time           // Conexión → última actividad
	broadcast        chan broadcastMsg                       // broadcast: Canal para mensajes que deben ser distribuidos localmente.
	quit             chan struct{}                           // quit: Canal para cerrar el broker.
	activeClients    int                                     // Contador de conexiones activas
	messagesSent     int64                                   // Contador de mensajes enviados
	messagesReceived int64                                   // Contador de mensajes recibidos
}

// broadcastMsg encapsula un mensaje para difusión local.
type broadcastMsg struct {
	mt        int
	payload   []byte
	senderID  string // ID del cliente que originó el mensaje
	topic     string // Tema al que se envía el mensaje
	excludeID string // ID del cliente a excluir de la difusión local (si aplica)
}

// NewWSBroker inicializa un nuevo WSBroker con la configuración proporcionada.
func NewWSBroker(config Config) *WSBroker {
	// Aplicar valores por defecto si no se proporcionan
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
		clientTopics:     make(map[string]map[string]struct{}),
		topics:           make(map[string]map[*websocket.Conn]struct{}),
		lastActivity:     make(map[*websocket.Conn]time.Time),
		broadcast:        make(chan broadcastMsg, 10000), // Aumentar buffer para alto tráfico
		quit:             make(chan struct{}),
		activeClients:    0,
		messagesSent:     0,
		messagesReceived: 0,
	}
	go b.run() // Iniciar el goroutine principal del broker
	rlog.Info("WebSocket broker initialized", "max_connections", config.MaxConnections)
	return b
}

// run maneja mensajes entrantes del canal broadcast y procesa la cola temporal.
// Este goroutine es el único responsable de la difusión local.
func (b *WSBroker) run() {
	for {
		select {
		case msg := <-b.broadcast:
			// Procesa el mensaje de difusión localmente
			b.distributeLocalMessage(msg.mt, msg.payload, msg.topic, msg.excludeID)
		case <-b.quit:
			rlog.Info("WebSocket broker run goroutine stopping")
			return
		}
	}
}

// Register agrega un cliente WebSocket, valida clientID, autentica y inicia ping/pong.
func (b *WSBroker) Register(conn *websocket.Conn, clientID string) (string, error) {
	// Verificar límite de conexiones
	b.mu.RLock()
	if b.activeClients >= b.config.MaxConnections {
		b.mu.RUnlock()
		return "", fmt.Errorf("max connections reached: %d", b.config.MaxConnections)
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
			return "", fmt.Errorf("clientID %s already in use", clientID)
		}
	}
	b.mu.RUnlock()

	// Autenticar cliente si se proporcionó una función
	if b.config.Authenticate != nil {
		if err := b.config.Authenticate(conn, clientID); err != nil {
			return "", fmt.Errorf("authentication failed: %v", err)
		}
	}

	// Configurar límites y keep-alive
	conn.SetReadLimit(b.config.MaxMessageSize)
	conn.SetPongHandler(func(string) error {
		// Actualiza la última actividad cuando se recibe un pong
		b.mu.Lock()
		b.lastActivity[conn] = time.Now()
		b.mu.Unlock()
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
	go b.handle(conn, clientID) // Inicia el goroutine para leer mensajes del cliente
	return clientID, nil
}

// Subscribe permite a un cliente suscribirse a un tema.
func (b *WSBroker) Subscribe(conn *websocket.Conn, clientID string, topic string) error {
	if topic == "" {
		return fmt.Errorf("topic cannot be empty")
	}

	b.mu.Lock()
	defer b.mu.Unlock()

	// Asegurarse de que el cliente exista
	if _, exists := b.clients[conn]; !exists {
		return fmt.Errorf("connection not registered")
	}

	// Añadir el tema al mapa de clientTopics
	if _, ok := b.clientTopics[clientID]; !ok {
		b.clientTopics[clientID] = make(map[string]struct{})
	}
	b.clientTopics[clientID][topic] = struct{}{}

	// Añadir la conexión al mapa de topics
	if _, ok := b.topics[topic]; !ok {
		b.topics[topic] = make(map[*websocket.Conn]struct{})
	}
	b.topics[topic][conn] = struct{}{}

	rlog.Info("client subscribed to topic", "client_id", clientID, "topic", topic)
	return nil
}

// Unsubscribe permite a un cliente desuscribirse de un tema.
func (b *WSBroker) Unsubscribe(conn *websocket.Conn, clientID string, topic string) error {
	if topic == "" {
		return fmt.Errorf("topic cannot be empty")
	}

	b.mu.Lock()
	defer b.mu.Unlock()

	// Eliminar el tema del mapa de clientTopics
	if clientTopics, ok := b.clientTopics[clientID]; ok {
		delete(clientTopics, topic)
		if len(clientTopics) == 0 {
			delete(b.clientTopics, clientID) // Eliminar entrada si no hay más temas
		}
	}

	// Eliminar la conexión del mapa de topics
	if topicConns, ok := b.topics[topic]; ok {
		delete(topicConns, conn)
		if len(topicConns) == 0 {
			delete(b.topics, topic) // Eliminar entrada si no hay más conexiones
		}
	}

	rlog.Info("client unsubscribed from topic", "client_id", clientID, "topic", topic)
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
			// Envía un ping y espera un pong. El pong handler actualiza lastActivity.
			if err := conn.WriteControl(websocket.PingMessage, []byte{}, time.Now().Add(5*time.Second)); err != nil {
				rlog.Error("failed to send ping, closing client", "err", err)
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
	ticker := time.NewTicker(30 * time.Second) // Revisa cada 30 segundos
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			b.mu.RLock()
			lastActivity, exists := b.lastActivity[conn]
			b.mu.RUnlock()

			if !exists {
				// Conexión ya eliminada, salir
				return
			}

			if time.Since(lastActivity) > b.config.IdleTimeout {
				rlog.Info("closing inactive client", "client_id", clientID, "inactive_for", time.Since(lastActivity))
				// Enviar un mensaje de cierre al cliente antes de cerrarlo
				_ = conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Inactivity timeout"))
				b.removeClient(conn)
				return
			}
		case <-b.quit:
			return
		}
	}
}

// handle lee mensajes de un cliente, los valida y actualiza la actividad.
// Los mensajes recibidos de los clientes no son directamente "broadcasted" por el broker.
// En su lugar, se espera que la lógica de negocio use el método `Publish` del broker.
func (b *WSBroker) handle(conn *websocket.Conn, clientID string) {
	defer b.removeClient(conn)
	for {
		// Establecer un deadline de lectura para detectar clientes inactivos o desconectados
		if err := conn.SetReadDeadline(time.Now().Add(b.config.PingInterval * 2)); err != nil {
			rlog.Error("failed to set read deadline", "client_id", clientID, "err", err)
			return
		}

		mt, msg, err := conn.ReadMessage()
		if err != nil {
			if !websocket.IsCloseError(err, websocket.CloseNormalClosure, websocket.CloseGoingAway) {
				rlog.Info("client disconnected unexpectedly", "client_id", clientID, "err", err)
			} else {
				rlog.Info("client disconnected gracefully", "client_id", clientID)
			}
			return // Salir del bucle al desconectarse
		}

		// Validar tamaño del mensaje
		if len(msg) > int(b.config.MaxMessageSize) {
			rlog.Warn("message too large from client", "client_id", clientID, "size", len(msg))
			continue // Ignorar mensaje grande y continuar leyendo
		}

		// Validar mensaje si se proporcionó un validador
		if b.config.ValidateMessage != nil {
			if err := b.config.ValidateMessage(msg); err != nil {
				rlog.Warn("invalid message from client", "client_id", clientID, "err", err)
				continue // Ignorar mensaje inválido
			}
		}

		// Actualizar última actividad y métricas
		b.mu.Lock()
		b.lastActivity[conn] = time.Now()
		b.messagesReceived++
		b.mu.Unlock()

		// Aquí, el broker recibe el mensaje del cliente.
		// No lo difunde directamente. Se espera que la lógica de negocio
		// lo procese y luego llame a `Broker.Publish` si necesita difundirlo.
		rlog.Debug("received message from client", "client_id", clientID, "message_type", mt, "message_size", len(msg))
		// Puedes añadir un canal para pasar estos mensajes a tu lógica de negocio si es necesario.
		// Por ejemplo: b.inboundMessages <- InboundMessage{ClientID: clientID, Payload: msg, Type: mt}
	}
}

// removeClient elimina un cliente de manera segura y cierra la conexión.
func (b *WSBroker) removeClient(conn *websocket.Conn) {
	b.mu.Lock()
	defer b.mu.Unlock()

	clientID, exists := b.clients[conn]
	if !exists {
		return // Cliente ya removido
	}

	// Eliminar de `clients`
	delete(b.clients, conn)
	delete(b.lastActivity, conn)
	b.activeClients--

	// Eliminar de `clientTopics` y `topics`
	if topicsSubscribed, ok := b.clientTopics[clientID]; ok {
		for topic := range topicsSubscribed {
			if topicConns, ok := b.topics[topic]; ok {
				delete(topicConns, conn)
				if len(topicConns) == 0 {
					delete(b.topics, topic)
				}
			}
		}
		delete(b.clientTopics, clientID)
	}

	// Cerrar la conexión WebSocket
	_ = conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Connection closed by broker"))
	_ = conn.Close() // Cerrar la conexión subyacente

	rlog.Info("client removed", "client_id", clientID, "active_clients", b.activeClients)
}

// Publish envía un mensaje a un tema específico, difundiéndolo localmente
// y publicándolo globalmente a través de Pub/Sub.
// Este es el método que tu lógica de negocio debería usar para enviar mensajes.
func (b *WSBroker) Publish(ctx context.Context, msgType int, payload []byte, senderID string, topic string, metadata map[string]string) error {
	if topic == "" {
		return fmt.Errorf("topic cannot be empty for publishing")
	}

	// Validar metadatos si se proporcionó un validador
	if b.config.ValidateMetadata != nil {
		if err := b.config.ValidateMetadata(metadata); err != nil {
			rlog.Warn("invalid metadata provided for publish", "sender_id", senderID, "topic", topic, "err", err)
			return err
		}
	}

	// Enviar el mensaje al canal de difusión local
	select {
	case b.broadcast <- broadcastMsg{mt: msgType, payload: payload, senderID: senderID, topic: topic, excludeID: senderID}:
		// Mensaje encolado para difusión local
	default:
		// Si el canal está lleno, esto indica una sobrecarga local.
		// Considerar un mecanismo de cola más sofisticado o simplemente registrar un error.
		rlog.Error("local broadcast channel full, dropping message for local delivery", "sender_id", senderID, "topic", topic)
	}

	// Publicar el mensaje en Pub/Sub para difusión global
	wsMsg := &WSMessage{
		Payload:  payload,
		Sender:   senderID,
		Topic:    topic,
		Metadata: metadata,
	}

	var publishErr error
	for i := 0; i < b.config.PublishRetryCount; i++ {
		_, err := wsTopic.Publish(ctx, wsMsg)
		if err == nil {
			rlog.Debug("message published to Pub/Sub", "sender_id", senderID, "topic", topic)
			return nil // Publicación exitosa
		}
		publishErr = err
		rlog.Warn("failed to publish message to Pub/Sub, retrying", "attempt", i+1, "err", err)
		time.Sleep(b.config.PublishRetryDelay)
	}
	rlog.Error("failed to publish message to Pub/Sub after retries", "sender_id", senderID, "topic", topic, "final_err", publishErr)
	return fmt.Errorf("failed to publish message after retries: %v", publishErr)
}

// distributeLocalMessage envía un mensaje a todos los clientes locales suscritos a un tema, excluyendo excludeID.
// Este método es llamado únicamente por el goroutine `run`.
func (b *WSBroker) distributeLocalMessage(mt int, msg []byte, topic string, excludeID string) {
	b.mu.RLock()
	defer b.mu.RUnlock()

	// Obtener las conexiones suscritas a este tema
	connsInTopic, exists := b.topics[topic]
	if !exists || len(connsInTopic) == 0 {
		rlog.Debug("no local clients subscribed to topic", "topic", topic)
		return
	}

	// Iterar sobre las conexiones y enviar el mensaje
	for conn := range connsInTopic {
		// Verificar si la conexión todavía está registrada y no es el remitente a excluir
		clientID, clientExists := b.clients[conn]
		if !clientExists || clientID == excludeID {
			continue // Saltar si la conexión no existe o es el remitente a excluir
		}

		// Incrementar el contador de mensajes enviados para esta instancia del broker
		b.messagesSent++

		// Enviar el mensaje al cliente
		if err := conn.WriteMessage(mt, msg); err != nil {
			rlog.Error("failed to write message to client", "client_id", clientID, "topic", topic, "err", err)
			// Si falla el envío, remover el cliente asincrónicamente para no bloquear el bucle
			go b.removeClient(conn)
		}
	}
}

// Close detiene el broker y cierra todas las conexiones.
func (b *WSBroker) Close() {
	close(b.quit) // Señal para detener el goroutine `run` y `keepAlive`/`monitorIdle`
	b.mu.Lock()
	defer b.mu.Unlock()

	// Cerrar todas las conexiones activas
	for conn := range b.clients {
		_ = conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, "Broker shutdown"))
		_ = conn.Close()
	}

	// Limpiar mapas
	b.clients = make(map[*websocket.Conn]string)
	b.clientTopics = make(map[string]map[string]struct{})
	b.topics = make(map[string]map[*websocket.Conn]struct{})
	b.lastActivity = make(map[*websocket.Conn]time.Time)

	b.activeClients = 0
	rlog.Info("WebSocket broker closed", "active_clients", b.activeClients, "messages_sent", b.messagesSent, "messages_received", b.messagesReceived)
}

// GetMetrics devuelve métricas básicas del broker.
func (b *WSBroker) GetMetrics() (activeClients int, messagesSent, messagesReceived int64) {
	b.mu.RLock()
	defer b.mu.RUnlock()
	return b.activeClients, b.messagesSent, b.messagesReceived
}

// wsTopic es el topic global de Pub/Sub para mensajes WebSocket.
// Encore Pub/Sub garantiza la entrega y la escalabilidad entre instancias del servicio.
var wsTopic = pubsub.NewTopic[*WSMessage]("ws-topic", pubsub.TopicConfig{
	DeliveryGuarantee: pubsub.AtLeastOnce, // Asegura que los mensajes se entreguen al menos una vez
})

// Suscripción para recibir mensajes de Pub/Sub y difundirlos localmente.
// Esta suscripción asegura que los mensajes publicados en cualquier instancia del broker
// sean recibidos por todas las demás instancias y distribuidos a sus clientes locales.
var _ = pubsub.NewSubscription(
	wsTopic, "ws-subscription", // Nombre de la suscripción
	pubsub.SubscriptionConfig[*WSMessage]{
		Handler: func(ctx context.Context, msg *WSMessage) error {
			// Validar mensaje si se proporcionó un validador
			if Broker.config.ValidateMessage != nil {
				if err := Broker.config.ValidateMessage(msg.Payload); err != nil {
					rlog.Warn("invalid message from Pub/Sub", "sender_id", msg.Sender, "topic", msg.Topic, "err", err)
					return nil // No reintentar si el mensaje es inválido
				}
			}
			// Validar metadatos si se proporcionó un validador
			if Broker.config.ValidateMetadata != nil {
				if err := Broker.config.ValidateMetadata(msg.Metadata); err != nil {
					rlog.Warn("invalid metadata from Pub/Sub", "sender_id", msg.Sender, "topic", msg.Topic, "err", err)
					return nil // No reintentar si los metadatos son inválidos
				}
			}

			// Enviar el mensaje al canal de difusión local del broker.
			// Usamos websocket.BinaryMessage o websocket.TextMessage según el contenido.
			// Para agnosticismos, asumimos que el payload es binario o textual según lo defina la lógica de negocio.
			// Aquí, por simplicidad, usamos BinaryMessage. Si necesitas TextMessage, la lógica de negocio
			// que llama a `Publish` debería especificarlo, y el `WSMessage` debería llevar el `mt` original.
			// Para mantenerlo agnóstico, el broker no debería inferir el tipo de mensaje.
			// Por ahora, asumimos que todos los mensajes de Pub/Sub son para ser enviados como BinaryMessage.
			// Si necesitas preservar el tipo original (Text/Binary), deberías añadir `mt` al `WSMessage` struct.
			Broker.broadcast <- broadcastMsg{
				mt:        websocket.BinaryMessage, // Asumimos BinaryMessage para mensajes de Pub/Sub
				payload:   msg.Payload,
				senderID:  msg.Sender,
				topic:     msg.Topic,
				excludeID: msg.Sender, // Excluir al remitente original para evitar eco si está en la misma instancia
			}
			return nil
		},
	},
)

// Singleton broker instance
var Broker = NewWSBroker(DefaultConfig())
