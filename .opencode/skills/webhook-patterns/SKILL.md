---
name: webhook-patterns
description: Webhook handling patterns — Stripe, WhatsApp, Instagram, Messenger, Telegram signature verification, idempotency, async processing.
summary: "6 webhook handlers with platform-specific verification, idempotent processing via event IDs, return-200-immediately pattern, pub/sub async processing."
token_hint: full
compatibility: opencode
---

# Webhook Patterns — Clockee

## Architecture

Clockee handles webhooks from 6 platforms, each with unique verification:

| Platform | Endpoint | Verification Method | SDK |
|----------|----------|-------------------|-----|
| **Stripe** | `POST /stripe/webhook` | `Stripe-Signature` header + webhook secret | `stripe/webhook.ConstructEvent()` |
| **WhatsApp** | `POST /messaging/whatsapp/webhook/:orgId` | `x-hub-signature-256` + app secret | Meta Business API |
| **Instagram** | `POST /messaging/instagram/webhook/:orgId` | `x-hub-signature-256` + app secret | Instagram Graph API |
| **Messenger** | `POST /messaging/messenger/webhook/:orgId` | `x-hub-signature-256` + app secret | Messenger Platform API |
| **Telegram** | `POST /messaging/telegram/webhook/:orgId` | Bot token in URL path | Telegram Bot API |
| **Encore** | Various raw endpoints | JWT or API key | Encore auth |

## Universal Webhook Pattern

### 1. Return 200 Immediately

```go
//encore:api public raw method=POST path=/stripe/webhook
func (s *Server) StripeWebhook(w http.ResponseWriter, r *http.Request) {
    // Read body
    payload, err := io.ReadAll(r.Body)
    if err != nil {
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    // 2. Verify signature
    sigHeader := r.Header.Get("Stripe-Signature")
    endpointSecret := config.Secret("StripeWebhookSecret")
    event, err := webhook.ConstructEvent(payload, sigHeader, endpointSecret)
    if err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    // 3. Check idempotency
    var exists bool
    sqldb.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM subscription_events WHERE stripe_event_id = $1)`, event.ID).Scan(&exists)
    if exists {
        w.WriteHeader(http.StatusOK)  // Already processed
        return
    }

    // 4. Process asynchronously via pub/sub (DON'T block)
    topics.PaymentEventTopic.Publish(r.Context(), &events.PaymentEvent{
        BaseEvent: events.NewBaseEvent("stripe.webhook", "", ""),
        EventType: string(event.Type),
        EventID:   event.ID,
        Data:      payload,
    })

    // 5. Log event for idempotency
    sqldb.Exec(r.Context(), `INSERT INTO subscription_events (stripe_event_id, event_type, created_at) VALUES ($1, $2, NOW())`, event.ID, event.Type)

    // 6. Return 200 immediately
    w.WriteHeader(http.StatusOK)
}
```

### 2. Messaging Platform Webhook Pattern

```go
//encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func (s *Server) ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
    platform := mux.Vars(r)["platform"]
    orgID := mux.Vars(r)["organizationId"]

    // 1. Get platform strategy
    strategy, ok := strategies[platform]
    if !ok {
        http.Error(w, "unsupported platform", http.StatusBadRequest)
        return
    }

    // 2. Read and verify
    body, _ := io.ReadAll(r.Body)
    if err := strategy.VerifyWebhook(r, body); err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    // 3. Parse inbound message
    msg, err := strategy.ParseInboundMessage(body)
    if err != nil {
        rlog.Error("failed to parse message", "platform", platform, "error", err)
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    // 4. Publish to pub/sub for async processing
    topics.MessagingEventTopic.Publish(r.Context(), &events.MessagingEvent{
        BaseEvent:      events.NewBaseEvent("messaging.inbound", orgID, ""),
        Platform:       platform,
        ExternalUserID: msg.ExternalUserID,
        Message:        msg.Content,
        MediaType:      msg.MediaType,
    })

    // 5. Return 200 immediately
    w.WriteHeader(http.StatusOK)
}
```

## Platform-Specific Verification

### Stripe
```go
import "github.com/stripe/stripe-go/v83/webhook"

event, err := webhook.ConstructEvent(payload, sigHeader, webhookSecret)
```

### Meta (WhatsApp/Instagram/Messenger)
```go
import "crypto/hmac"
import "crypto/sha256"

func verifyMetaSignature(body []byte, sigHeader, appSecret string) bool {
    expected := strings.TrimPrefix(sigHeader, "sha256=")
    mac := hmac.New(sha256.New, []byte(appSecret))
    mac.Write(body)
    actual := hex.EncodeToString(mac.Sum(nil))
    return hmac.Equal([]byte(expected), []byte(actual))
}
```

### Telegram
```go
// Telegram webhooks are verified by the bot token in the URL path
// POST /messaging/telegram/webhook/:orgId?token=BOT_TOKEN
func verifyTelegramToken(token string) bool {
    return token == config.Secret("TelegramBotToken")
}
```

## Idempotency Pattern

```sql
-- Deduplication table
CREATE TABLE IF NOT EXISTS webhook_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source      TEXT NOT NULL,           -- 'stripe', 'whatsapp', etc.
    event_id    TEXT NOT NULL UNIQUE,    -- Platform's unique event ID
    event_type  TEXT NOT NULL,
    processed   BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_source_id ON webhook_events(source, event_id);
```

```go
// Check before processing
var exists bool
sqldb.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM webhook_events WHERE source = $1 AND event_id = $2)`, source, eventID).Scan(&exists)
if exists {
    return nil  // Already processed
}

// Process...

// Mark as processed
sqldb.Exec(ctx, `INSERT INTO webhook_events (source, event_id, event_type, processed) VALUES ($1, $2, $3, true)`, source, eventID, eventType)
```

## Pub/Sub Async Processing

```go
// Subscriber processes webhook events asynchronously
var _ = pubsub.NewSubscription(topics.PaymentEventTopic, "stripe-webhook-handler",
    pubsub.SubscriptionConfig[*events.PaymentEvent]{
        Handler: func(ctx context.Context, event *events.PaymentEvent) error {
            return ProcessStripeEvent(ctx, event)
        },
    },
)

func ProcessStripeEvent(ctx context.Context, event *events.PaymentEvent) error {
    switch event.EventType {
    case "checkout.session.completed":
        return handleCheckoutCompleted(ctx, event)
    case "customer.subscription.updated":
        return handleSubscriptionUpdated(ctx, event)
    // ... more event types
    default:
        rlog.Info("unhandled stripe event", "type", event.EventType)
        return nil  // Don't error on unknown events
    }
}
```

## Rules

1. **Always return 200 immediately** — even on processing failure (log internally, retry via pub/sub)
2. **Always verify signatures** — never trust raw webhook body
3. **Always check idempotency** — use platform event IDs for dedup
4. **Process asynchronously** — publish to pub/sub, don't block in webhook handler
5. **Handle unknown event types gracefully** — log and return nil, don't error
6. **Use `raw` endpoints** — need full `http.ResponseWriter` access
7. **Log all webhook events** — for debugging and audit trail
8. **Never expose webhook errors to the platform** — Stripe/Meta will retry on non-200
