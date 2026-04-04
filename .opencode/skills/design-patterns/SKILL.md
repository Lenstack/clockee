---
name: design-patterns
summary: "Go + React design patterns and anti-patterns catalogue for Clockee architecture."
token_hint: full
compatibility: opencode
---

# Design Patterns — Clockee Go + React

## Go Patterns

### Strategy Pattern (Used in Messaging)
Different platform strategies (WhatsApp, Instagram, Messenger, Telegram, Web) implement a common interface:

```go
type PlatformStrategy interface {
    VerifyWebhook(r *http.Request) error
    ParseInboundMessage(body []byte) (*entities.Message, error)
    FormatOutboundMessage(msg *entities.Message) ([]byte, error)
}

// Registry
var strategies = map[string]PlatformStrategy{
    "whatsapp":  &WhatsAppStrategy{},
    "instagram": &InstagramStrategy{},
    "messenger": &MessengerStrategy{},
    "telegram":  &TelegramStrategy{},
    "web":       &WebStrategy{},
}
```

### Repository Pattern
Database access abstracted behind service methods — no direct DB calls from handlers:

```go
// Handler calls service method
func (s *Server) GetService(ctx context.Context, req *dto.GetRequest) (*dto.Response, error) {
    svc, err := s.getService(ctx, orgID, req.ID) // repository method
}

// Repository method handles DB
func (s *Server) getService(ctx context.Context, orgID, id string) (*dto.Response, error) {
    // DB query logic
}
```

### Event-Driven Pattern
Pub/Sub for async communication between services:

```go
// Publisher (messaging service)
topics.MessagingEventTopic.Publish(ctx, event)

// Subscriber (agents service)
var _ = pubsub.NewSubscription(topics.MessagingEventTopic, "agent-handler",
    pubsub.SubscriptionConfig{Handler: ProcessMessagingEvent})
```

### Factory Pattern (LLM/Agent)
```go
// shared/agent.go — creates Google ADK agent from config
func NewAgent(ctx context.Context, cfg *entities.Agent) (*Agent, error) {
    // Creates LLM client, tools, sub-agents based on config
}
```

## React Patterns

### Compound Components
shadcn/ui uses compound components for composability:

```tsx
<Select onValueChange={onChange} value={value}>
  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
  <SelectContent>
    <SelectItem value="a">A</SelectItem>
    <SelectItem value="b">B</SelectItem>
  </SelectContent>
</Select>
```

### Render Props (React Query)
```tsx
const { data, isLoading, error } = useQuery({ ... });
// Consumer decides how to render each state
```

### Custom Hooks
Extract reusable logic into hooks:

```tsx
// useSearchParam — debounced URL search param sync
function useSearchParam(key: string, defaultValue = "", debounceMs = 400) {
  const [value, setValue] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get(key) || defaultValue;
  });
  // ... debounce + URL sync logic
}
```

### Provider Pattern
```tsx
// SessionProvider wraps app, provides session data
<SessionProvider>
  <App />
</SessionProvider>

// ThemeProvider for dark/light mode
<ThemeProvider defaultTheme="dark" storageKey="clockee-theme">
  <App />
</ThemeProvider>
```

## Anti-Patterns (Avoid)

1. **God objects** — no single struct with 50+ fields. Split into focused structs.
2. **N+1 queries** — never loop-query. Use JOINs or batch `IN` queries.
3. **Prop drilling** — use React Query for server state, nanostores for client state.
4. **Inline styles** — use Tailwind classes exclusively.
5. **Mixed concerns** — separate data fetching (hooks) from rendering (components).
6. **Magic strings** — use typed constants for status values, event types, platform names.
