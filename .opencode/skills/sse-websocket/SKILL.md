---
name: sse-websocket
description: SSE Hub and WebSocket Hub patterns — real-time streaming, topic subscriptions, reconnection, rate limiting, graceful shutdown.
summary: "shared/sse.go (677 lines) + shared/ws.go (521 lines) — SSEHub with ring buffer replay, WSHub with gorilla/websocket, client lifecycle, broadcast, metrics."
token_hint: full
compatibility: opencode
---

# SSE & WebSocket — Clockee Real-Time Patterns

## Architecture

Clockee has two real-time systems in `shared/`:

| System | File | Protocol | Use Case |
|--------|------|----------|----------|
| **SSEHub** | `shared/sse.go` (677 lines) | Server-Sent Events | Notifications, appointment updates, AI chat streaming |
| **WSHub** | `shared/ws.go` (521 lines) | WebSocket (gorilla/websocket) | Real-time appointment streams, live dashboard |

## SSEHub Pattern

### Server-Side Setup

```go
import "encore.app/server/shared"

// Create hub with defaults (or custom config)
hub := shared.NewSSEHub(shared.SSEDefaultConfig)

// Raw endpoint for SSE stream
//encore:api auth raw method=GET path=/sse/notifications
func (s *Server) NotificationStream(w http.ResponseWriter, r *http.Request) {
    userID := auth.UserID(r.Context())
    hub.ServeSSEForUser(w, r, userID)
}
```

### Publishing to SSE

```go
import "encore.app/server/shared"

// Broadcast to all subscribers of a topic
hub.Broadcast(shared.SSEMessage{
    Topic: "notifications",
    Event: "new_notification",
    Data:  json.RawMessage(`{"id":"123","title":"New booking","body":"Haircut at 3pm"}`),
})

// Send to specific client
hub.SendTo(clientID, shared.SSEEvent{
    Event: "private_message",
    Data:  `{"text":"Hello"}`,
})

// Subscribe/unsubscribe client to topic
hub.Subscribe(clientID, "appointments")
hub.Unsubscribe(clientID, "appointments")
```

### SSEHub Configuration

```go
shared.SSEConfig{
    HeartbeatInterval: 30 * time.Second,   // Ping interval
    ClientTimeout:     5 * time.Minute,    // Evict inactive clients
    MaxClientsPerHub:  10_000,             // Connection limit
    SendBufferSize:    256,                // Per-client event buffer
    BroadcastBuffer:   10_000,             // Global broadcast buffer
    EventReplaySize:   512,                // Last-Event-ID ring buffer
    ReconnectDelay:    3_000,              // Client reconnect hint (ms)
}
```

### SSEHub Features

1. **Event ring buffer** — `Last-Event-ID` replay on reconnect (512 events)
2. **Topic-based subscriptions** — clients subscribe via `?topics=notifications,appointments`
3. **Global topic** — `topic: "global"` delivers to all connected clients
4. **Client filtering** — `Filter` field delivers to specific client ID only
5. **Heartbeat** — 30s ping with timeout eviction (5 min inactive)
6. **Metrics** — `hub.Metrics()` returns connections, messages, dropped, heartbeats
7. **Graceful shutdown** — `hub.Shutdown(ctx)` drains broadcast, cancels all clients

### SSE Wire Format

```
retry: 3000
: ping
id: 42
event: new_notification
data: {"id":"123","title":"New booking"}

```

### SSE Client-Side (React)

```typescript
function useSSE(url: string, topics: string[]) {
  const [events, setEvents] = useState<SSEMessage[]>([]);

  useEffect(() => {
    const es = new EventSource(`${url}?topics=${topics.join(',')}`);

    es.addEventListener('connected', (e) => {
      console.log('SSE connected', JSON.parse(e.data));
    });

    es.onmessage = (e) => {
      const msg: SSEMessage = JSON.parse(e.data);
      setEvents(prev => [...prev, msg]);
    };

    es.onerror = () => {
      // Browser auto-reconnects with Last-Event-ID
      console.warn('SSE connection lost, reconnecting...');
    };

    return () => es.close();
  }, [url, topics.join(',')]);

  return events;
}
```

## WSHub Pattern

### Server-Side Setup

```go
import "encore.app/server/shared"

hub := shared.NewWSHub(shared.WSDefaultConfig)

// Raw endpoint for WebSocket
//encore:api auth raw method=GET path=/ws/appointments
func (s *Server) AppointmentStream(w http.ResponseWriter, r *http.Request) {
    hub.ServeWS(w, r)
}
```

### Publishing to WebSocket

```go
hub.Broadcast(shared.WSMessage{
    Topic: "appointments",
    Data:  json.RawMessage(`{"id":"123","status":"confirmed","time":"2026-04-04T15:00:00Z"}`),
})

// Send to specific user
hub.SendTo(userID, json.RawMessage(`{"type":"booking_confirmed","appointment_id":"123"}`))
```

### WSHub Configuration

```go
shared.WSConfig{
    BroadcastBufferSize: 256,          // Per-topic broadcast buffer
    ClientBufferSize:    128,          // Per-client send buffer
    WriteTimeout:        5 * time.Second,
    ReadTimeout:         30 * time.Second,
    MaxMessageSize:      1024 * 1024,  // 1MB
    MaxClients:          100_000,
    PingInterval:        15 * time.Second,
    RateLimitPerSec:     50,           // Per-client message rate limit
    MaxTopicLength:      256,
    InactiveTimeout:     30 * time.Second,
    UserTopicPrefix:     "user:",      // SendTo uses "user:<userID>"
}
```

### WSHub Features

1. **Topic-based subscriptions** — clients send `{"topic":"appointments"}` to subscribe
2. **Rate limiting** — 50 messages/sec per client, drops excess with error
3. **Client pooling** — `sync.Pool` for WSClient reuse
4. **Inactive eviction** — closes clients inactive for 30s
5. **Write retries** — 3 retries with 100ms backoff on write errors
6. **Compression** — `EnableCompression: true` on upgrader
7. **Graceful shutdown** — closes all connections, drains broadcasts

### WebSocket Client-Side (React)

```typescript
function useWebSocket(url: string, topics: string[]) {
  const [messages, setMessages] = useState<WSMessage[]>([]);

  useEffect(() => {
    const ws = new WebSocket(url);

    ws.onopen = () => {
      // Subscribe to topics
      topics.forEach(topic => {
        ws.send(JSON.stringify({ topic }));
      });
    };

    ws.onmessage = (e) => {
      const msg: WSMessage = JSON.parse(e.data);
      if (msg.topic === 'error') {
        console.error('WS error:', msg.data);
        return;
      }
      setMessages(prev => [...prev, msg]);
    };

    ws.onclose = () => {
      // Reconnect with backoff
      setTimeout(() => useWebSocket(url, topics), 1000);
    };

    return () => ws.close();
  }, [url, topics.join(',')]);

  return messages;
}
```

## Choosing SSE vs WebSocket

| Criteria | SSE | WebSocket |
|----------|-----|-----------|
| Direction | Server → Client only | Bidirectional |
| Protocol | HTTP/1.1 or HTTP/2 | WebSocket (ws:// or wss://) |
| Reconnection | Built-in (browser auto-reconnects) | Manual |
| Complexity | Simple | More complex |
| Clockee use | Notifications, AI streaming | Live appointment dashboard |

## Rules

1. **Always use `raw` endpoints** for both SSE and WebSocket
2. **Set SSE headers**: `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`
3. **Handle client disconnect** — unregister from hub, don't leak goroutines
4. **Use topic subscriptions** — don't broadcast to all clients when only some need it
5. **Monitor dropped messages** — `hub.Metrics().dropped_messages` indicates buffer overflow
6. **Graceful shutdown** — call `hub.Shutdown(ctx)` before service stops
7. **Never block in broadcast handlers** — publish to hub, don't process inline
