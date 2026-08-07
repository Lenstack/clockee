package shared

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

type SSEConfig struct {
	HeartbeatInterval time.Duration
	ClientTimeout     time.Duration
	MaxClientsPerHub  int
	SendBufferSize    int
	BroadcastBuffer   int
	EventReplaySize   int
	ReconnectDelay    int
	AllowedOrigins    []string
	Logger            *slog.Logger
}

var SSEDefaultConfig = SSEConfig{
	HeartbeatInterval: 30 * time.Second,
	ClientTimeout:     5 * time.Minute,
	MaxClientsPerHub:  10_000,
	SendBufferSize:    256,
	BroadcastBuffer:   10_000,
	EventReplaySize:   512,
	ReconnectDelay:    3_000,
}

func (c SSEConfig) withDefaults() SSEConfig {
	if c.HeartbeatInterval == 0 {
		c.HeartbeatInterval = SSEDefaultConfig.HeartbeatInterval
	}
	if c.ClientTimeout == 0 {
		c.ClientTimeout = SSEDefaultConfig.ClientTimeout
	}
	if c.MaxClientsPerHub == 0 {
		c.MaxClientsPerHub = SSEDefaultConfig.MaxClientsPerHub
	}
	if c.SendBufferSize == 0 {
		c.SendBufferSize = SSEDefaultConfig.SendBufferSize
	}
	if c.BroadcastBuffer == 0 {
		c.BroadcastBuffer = SSEDefaultConfig.BroadcastBuffer
	}
	if c.EventReplaySize == 0 {
		c.EventReplaySize = SSEDefaultConfig.EventReplaySize
	}
	if c.ReconnectDelay == 0 {
		c.ReconnectDelay = SSEDefaultConfig.ReconnectDelay
	}
	if c.Logger == nil {
		c.Logger = slog.Default()
	}
	return c
}

// ---------------------------------------------------------------------------
// SSE wire-format types
// ---------------------------------------------------------------------------

type SSEEvent struct {
	ID      string
	Event   string
	Data    string
	Comment string
	Retry   int
}

func (e SSEEvent) encode() string {
	var b strings.Builder
	if e.Retry > 0 {
		fmt.Fprintf(&b, "retry: %d\n", e.Retry)
	}
	if e.Comment != "" {
		fmt.Fprintf(&b, ": %s\n", e.Comment)
	}
	if e.ID != "" {
		fmt.Fprintf(&b, "id: %s\n", e.ID)
	}
	if e.Event != "" {
		fmt.Fprintf(&b, "event: %s\n", e.Event)
	}
	if e.Data != "" {
		for line := range strings.SplitSeq(e.Data, "\n") {
			fmt.Fprintf(&b, "data: %s\n", line)
		}
	}
	b.WriteByte('\n')
	return b.String()
}

type SSEMessage struct {
	ID     string          `json:"id,omitempty"`
	Topic  string          `json:"topic"`
	Event  string          `json:"event,omitempty"`
	Data   json.RawMessage `json:"data"`
	Filter string          `json:"filter,omitempty"`
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

type SSEMetrics struct {
	TotalConnections  atomic.Int64
	ActiveConnections atomic.Int64
	TotalMessages     atomic.Int64
	DroppedMessages   atomic.Int64
	TotalHeartbeats   atomic.Int64
	TimeoutEvictions  atomic.Int64
}

func (m *SSEMetrics) Snapshot() map[string]int64 {
	return map[string]int64{
		"total_connections":  m.TotalConnections.Load(),
		"active_connections": m.ActiveConnections.Load(),
		"total_messages":     m.TotalMessages.Load(),
		"dropped_messages":   m.DroppedMessages.Load(),
		"total_heartbeats":   m.TotalHeartbeats.Load(),
		"timeout_evictions":  m.TimeoutEvictions.Load(),
	}
}

// ---------------------------------------------------------------------------
// SSEClient
// ---------------------------------------------------------------------------

type SSEClient struct {
	ID           string
	sendChan     chan SSEEvent
	subs         map[string]struct{}
	subMu        sync.RWMutex
	lastActivity atomic.Int64
	connected    time.Time
	ctx          context.Context
	cancel       context.CancelFunc
}

func newSSEClient(id string, bufSize int, parentCtx context.Context) *SSEClient {
	ctx, cancel := context.WithCancel(parentCtx)
	c := &SSEClient{
		ID:        id,
		sendChan:  make(chan SSEEvent, bufSize),
		subs:      make(map[string]struct{}),
		connected: time.Now(),
		ctx:       ctx,
		cancel:    cancel,
	}
	c.touch()
	return c
}

func (c *SSEClient) touch() {
	c.lastActivity.Store(time.Now().UnixNano())
}

func (c *SSEClient) lastSeen() time.Time {
	return time.Unix(0, c.lastActivity.Load())
}

func (c *SSEClient) subscribe(topic string) {
	c.subMu.Lock()
	c.subs[topic] = struct{}{}
	c.subMu.Unlock()
}

func (c *SSEClient) unsubscribe(topic string) {
	c.subMu.Lock()
	delete(c.subs, topic)
	c.subMu.Unlock()
}

func (c *SSEClient) isSubscribed(topic string) bool {
	c.subMu.RLock()
	_, ok := c.subs[topic]
	c.subMu.RUnlock()
	return ok
}

// ---------------------------------------------------------------------------
// Event ring buffer  (Last-Event-ID replay)
// ---------------------------------------------------------------------------

type replayEntry struct {
	id    string
	topic string
	event SSEEvent
}

type eventRing struct {
	mu    sync.RWMutex
	buf   []replayEntry
	size  int
	head  int
	count int
}

func newEventRing(size int) *eventRing {
	return &eventRing{buf: make([]replayEntry, size), size: size}
}

func (r *eventRing) push(e replayEntry) {
	r.mu.Lock()
	r.buf[r.head] = e
	r.head = (r.head + 1) % r.size
	if r.count < r.size {
		r.count++
	}
	r.mu.Unlock()
}

func (r *eventRing) since(lastID string) []replayEntry {
	r.mu.RLock()
	defer r.mu.RUnlock()
	if r.count == 0 {
		return nil
	}

	startOffset := -1
	for i := 0; i < r.count; i++ {
		idx := (r.head - r.count + i + r.size) % r.size
		if r.buf[idx].id == lastID {
			startOffset = i + 1
			break
		}
	}
	if startOffset < 0 || startOffset >= r.count {
		startOffset = 0
	}
	out := make([]replayEntry, r.count-startOffset)
	for i := startOffset; i < r.count; i++ {
		idx := (r.head - r.count + i + r.size) % r.size
		out[i-startOffset] = r.buf[idx]
	}
	return out
}

// ---------------------------------------------------------------------------
// SSEHub
// ---------------------------------------------------------------------------

type SSEHub struct {
	cfg       SSEConfig
	log       *slog.Logger
	metrics   SSEMetrics
	ring      *eventRing
	eventSeq  atomic.Int64
	clientSeq atomic.Int64

	mu      sync.RWMutex
	clients map[string]*SSEClient

	broadcast  chan SSEMessage
	register   chan *SSEClient
	unregister chan string
	heartbeat  *time.Ticker

	shutdownCtx context.Context
	shutdownFn  context.CancelFunc
	once        sync.Once
	stopped     chan struct{}
}

func NewSSEHub(cfg SSEConfig) *SSEHub {
	cfg = cfg.withDefaults()
	ctx, cancel := context.WithCancel(context.Background())
	h := &SSEHub{
		cfg:         cfg,
		log:         cfg.Logger,
		ring:        newEventRing(cfg.EventReplaySize),
		clients:     make(map[string]*SSEClient),
		broadcast:   make(chan SSEMessage, cfg.BroadcastBuffer),
		register:    make(chan *SSEClient),
		unregister:  make(chan string),
		heartbeat:   time.NewTicker(cfg.HeartbeatInterval),
		shutdownCtx: ctx,
		shutdownFn:  cancel,
		stopped:     make(chan struct{}),
	}
	go h.run()
	return h
}

func (h *SSEHub) Broadcast(msg SSEMessage) error {
	select {
	case h.broadcast <- msg:
		return nil
	case <-h.shutdownCtx.Done():
		return errors.New("sse: hub is shutting down")
	default:
		h.metrics.DroppedMessages.Add(1)
		return errors.New("sse: broadcast buffer full, message dropped")
	}
}

func (h *SSEHub) SendTo(clientID string, event SSEEvent) error {
	h.mu.RLock()
	client, ok := h.clients[clientID]
	h.mu.RUnlock()
	if !ok {
		return fmt.Errorf("sse: client %q not found", clientID)
	}
	return h.trySend(client, event)
}

func (h *SSEHub) Subscribe(clientID, topic string) error {
	h.mu.RLock()
	c, ok := h.clients[clientID]
	h.mu.RUnlock()
	if !ok {
		return fmt.Errorf("sse: client %q not found", clientID)
	}
	c.subscribe(topic)
	return nil
}

func (h *SSEHub) Unsubscribe(clientID, topic string) error {
	h.mu.RLock()
	c, ok := h.clients[clientID]
	h.mu.RUnlock()
	if !ok {
		return fmt.Errorf("sse: client %q not found", clientID)
	}
	c.unsubscribe(topic)
	return nil
}

func (h *SSEHub) ClientCount() int {
	h.mu.RLock()
	n := len(h.clients)
	h.mu.RUnlock()
	return n
}

func (h *SSEHub) Metrics() map[string]int64 {
	return h.metrics.Snapshot()
}

func (h *SSEHub) Shutdown(ctx context.Context) error {
	h.once.Do(h.shutdownFn)
	select {
	case <-h.stopped:
		return nil
	case <-ctx.Done():
		return fmt.Errorf("sse: shutdown timed out: %w", ctx.Err())
	}
}

// ---------------------------------------------------------------------------
// HTTP handlers
// ---------------------------------------------------------------------------

func (h *SSEHub) ServeSSE(w http.ResponseWriter, r *http.Request) {
	id := strconv.FormatInt(h.clientSeq.Add(1), 10)
	h.serveSSEWithID(w, r, id)
}

func (h *SSEHub) ServeSSEForUser(w http.ResponseWriter, r *http.Request, userID string) {
	h.serveSSEWithID(w, r, userID)
}

func (h *SSEHub) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.ServeSSE(w, r)
}

// ---------------------------------------------------------------------------
// Core serve logic
// ---------------------------------------------------------------------------

func (h *SSEHub) serveSSEWithID(w http.ResponseWriter, r *http.Request, clientID string) {

	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	select {
	case <-h.shutdownCtx.Done():
		http.Error(w, "service unavailable", http.StatusServiceUnavailable)
		return
	default:
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming not supported", http.StatusInternalServerError)
		return
	}

	h.writeSSEHeaders(w, r)

	client := newSSEClient(clientID, h.cfg.SendBufferSize, h.shutdownCtx)
	if raw := r.URL.Query().Get("topics"); raw != "" {
		for t := range strings.SplitSeq(raw, ",") {
			if t = strings.TrimSpace(t); t != "" {
				client.subscribe(t)
			}
		}
	}

	select {
	case h.register <- client:
	case <-h.shutdownCtx.Done():
		http.Error(w, "service unavailable", http.StatusServiceUnavailable)
		return
	case <-r.Context().Done():
		return
	}

	retryLine := fmt.Sprintf("retry: %d\n\n", h.cfg.ReconnectDelay)
	if _, err := io.WriteString(w, retryLine); err != nil {
		h.safeUnregister(clientID)
		return
	}
	flusher.Flush()

	lastEventID := r.Header.Get("Last-Event-ID")
	if lastEventID != "" {
		for _, entry := range h.ring.since(lastEventID) {
			if _, err := io.WriteString(w, entry.event.encode()); err != nil {
				h.safeUnregister(clientID)
				return
			}
		}
		flusher.Flush()
	}

	connEvt := SSEEvent{
		Event: "connected",
		Data:  fmt.Sprintf(`{"clientId":%q,"time":%q}`, clientID, time.Now().UTC().Format(time.RFC3339)),
	}
	if _, err := io.WriteString(w, connEvt.encode()); err != nil {
		h.safeUnregister(clientID)
		return
	}
	flusher.Flush()

	h.log.Info("sse client connected", "client_id", clientID,
		"remote_addr", r.RemoteAddr, "active", h.metrics.ActiveConnections.Load())

	reqCtx := r.Context()
	for {
		select {
		case <-reqCtx.Done():
			h.safeUnregister(clientID)
			return
		case <-client.ctx.Done():
			return
		case evt, ok := <-client.sendChan:
			if !ok {
				return
			}
			payload := evt.encode()
			if _, err := io.WriteString(w, payload); err != nil {
				h.safeUnregister(clientID)
				return
			}
			flusher.Flush()
		}
	}
}

// ---------------------------------------------------------------------------
// Hub run loop
// ---------------------------------------------------------------------------

func (h *SSEHub) run() {
	defer close(h.stopped)
	defer h.heartbeat.Stop()

	for {
		select {
		case c := <-h.register:
			h.mu.Lock()
			if len(h.clients) >= h.cfg.MaxClientsPerHub {
				h.mu.Unlock()
				c.cancel()
				h.log.Warn("sse hub at capacity, client rejected",
					"client_id", c.ID, "max", h.cfg.MaxClientsPerHub)
				continue
			}

			if prev, exists := h.clients[c.ID]; exists {
				prev.cancel()
				h.metrics.ActiveConnections.Add(-1)
			}
			h.clients[c.ID] = c
			h.mu.Unlock()
			h.metrics.TotalConnections.Add(1)
			h.metrics.ActiveConnections.Add(1)

		case id := <-h.unregister:
			h.evict(id)

		case msg := <-h.broadcast:
			h.dispatchBroadcast(msg)

		case <-h.heartbeat.C:
			h.sendHeartbeats()

		case <-h.shutdownCtx.Done():
			h.drainAndClose()
			return
		}
	}
}

func (h *SSEHub) dispatchBroadcast(msg SSEMessage) {

	eventID := msg.ID
	if eventID == "" {
		eventID = strconv.FormatInt(h.eventSeq.Add(1), 10)
	}
	evt := SSEEvent{
		ID:    eventID,
		Event: msg.Event,
		Data:  string(msg.Data),
	}

	h.mu.RLock()
	toEvict := make([]string, 0, 8)
	for _, c := range h.clients {
		if !h.shouldDeliver(c, msg) {
			continue
		}
		if err := h.trySend(c, evt); err != nil {
			toEvict = append(toEvict, c.ID)
		} else {
			h.metrics.TotalMessages.Add(1)
		}
	}
	h.mu.RUnlock()

	h.ring.push(replayEntry{id: eventID, topic: msg.Topic, event: evt})

	if len(toEvict) > 0 {
		h.evictBatch(toEvict)
	}
}

func (h *SSEHub) shouldDeliver(c *SSEClient, msg SSEMessage) bool {
	if msg.Filter != "" && msg.Filter != c.ID {
		return false
	}
	if msg.Topic == "global" {
		return true
	}
	return c.isSubscribed(msg.Topic)
}

func (h *SSEHub) trySend(c *SSEClient, evt SSEEvent) error {
	select {
	case c.sendChan <- evt:
		c.touch()
		return nil
	default:
		h.metrics.DroppedMessages.Add(1)
		return fmt.Errorf("sse: client %q send buffer full", c.ID)
	}
}

func (h *SSEHub) sendHeartbeats() {
	ping := SSEEvent{Comment: "ping"}
	h.mu.RLock()
	now := time.Now()
	toEvict := make([]string, 0, 8)
	for id, c := range h.clients {
		if now.Sub(c.lastSeen()) > h.cfg.ClientTimeout {
			h.metrics.TimeoutEvictions.Add(1)
			toEvict = append(toEvict, id)
			continue
		}
		if err := h.trySend(c, ping); err != nil {
			toEvict = append(toEvict, id)
		} else {
			h.metrics.TotalHeartbeats.Add(1)
		}
	}
	h.mu.RUnlock()
	if len(toEvict) > 0 {
		h.evictBatch(toEvict)
	}
}

func (h *SSEHub) evict(id string) {
	h.mu.Lock()
	if c, ok := h.clients[id]; ok {
		delete(h.clients, id)
		c.cancel()
		h.metrics.ActiveConnections.Add(-1)
		h.log.Debug("sse client unregistered", "client_id", id,
			"active", h.metrics.ActiveConnections.Load())
	}
	h.mu.Unlock()
}

func (h *SSEHub) evictBatch(ids []string) {
	h.mu.Lock()
	for _, id := range ids {
		if c, ok := h.clients[id]; ok {
			delete(h.clients, id)
			c.cancel()
			h.metrics.ActiveConnections.Add(-1)
			h.log.Debug("sse client evicted (buffer full)", "client_id", id)
		}
	}
	h.mu.Unlock()
}

func (h *SSEHub) drainAndClose() {
	for {
		select {
		case msg := <-h.broadcast:
			h.dispatchBroadcast(msg)
		default:
			goto done
		}
	}
done:
	h.mu.Lock()
	for _, c := range h.clients {
		c.cancel()
	}
	h.clients = make(map[string]*SSEClient)
	h.mu.Unlock()
	h.log.Info("sse hub shutdown complete",
		"total_connections", h.metrics.TotalConnections.Load(),
		"total_messages", h.metrics.TotalMessages.Load())
}

func (h *SSEHub) safeUnregister(clientID string) {
	select {
	case h.unregister <- clientID:
	case <-h.shutdownCtx.Done():
	}
}

// ---------------------------------------------------------------------------
// CORS & headers helpers
// ---------------------------------------------------------------------------

func (h *SSEHub) writeSSEHeaders(w http.ResponseWriter, r *http.Request) {
	hdr := w.Header()
	hdr.Set("Content-Type", "text/event-stream")
	hdr.Set("Cache-Control", "no-cache, no-transform")
	hdr.Set("Connection", "keep-alive")
	hdr.Set("X-Accel-Buffering", "no")
	hdr.Set("Transfer-Encoding", "chunked")

	if len(h.cfg.AllowedOrigins) == 0 {
		return
	}
	origin := r.Header.Get("Origin")
	for _, allowed := range h.cfg.AllowedOrigins {
		if allowed == "*" || allowed == origin {
			hdr.Set("Access-Control-Allow-Origin", origin)
			hdr.Add("Vary", "Origin")
			hdr.Set("Access-Control-Allow-Credentials", "true")
			return
		}
	}
}
