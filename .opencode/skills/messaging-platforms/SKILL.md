---
name: messaging-platforms
summary: "Omnichannel messaging — WhatsApp, Instagram, Messenger, Telegram, Web webhook patterns and SDK usage."
token_hint: full
compatibility: opencode
---

# Messaging Platforms — Clockee

## Architecture

- **Service**: `messaging/` handles webhook ingestion for all platforms
- **Strategy pattern**: Each platform implements `PlatformStrategy` interface
- **SDKs**: `shared/whatsapp.go`, `shared/instagram.go`, `shared/messenger.go`, `shared/telegram.go`
- **Pipeline**: Webhook → Parse → Upsert Customer → Upsert Conversation → Persist Message → Publish Agent Event

## Webhook Endpoint

```go
//encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func (s *Server) ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
    platform := mux.Vars(r)["platform"]
    orgID := mux.Vars(r)["organizationId"]

    strategy, ok := strategies[platform]
    if !ok {
        http.Error(w, "unsupported platform", http.StatusBadRequest)
        return
    }

    body, _ := io.ReadAll(r.Body)

    // Verify platform signature
    if err := strategy.VerifyWebhook(r, body); err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    // Parse inbound message
    msg, err := strategy.ParseInboundMessage(body)
    if err != nil {
        rlog.Error("failed to parse message", "platform", platform, "error", err)
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    // Process asynchronously via pub/sub
    topics.MessagingEventTopic.Publish(r.Context(), &events.MessagingEvent{
        BaseEvent:      events.NewBaseEvent("messaging.inbound", orgID, ""),
        Platform:       platform,
        ExternalUserID: msg.ExternalUserID,
        Message:        msg.Content,
        MediaType:      msg.MediaType,
    })

    // Return 200 immediately
    w.WriteHeader(http.StatusOK)
}
```

## Platform SDKs (shared/)

### WhatsApp (`shared/whatsapp.go`)
```go
// Send message via WhatsApp Business API
func SendWhatsAppMessage(phoneNumber, message string) error {
    // Uses Meta Business API
    // Supports text, image, video, document, template messages
}

// Verify webhook for WhatsApp
func VerifyWhatsAppWebhook(r *http.Request, body []byte) error {
    // Verify hub.challenge for GET verification
    // Verify x-hub-signature-256 for POST
}
```

### Instagram (`shared/instagram.go`)
```go
// Send message via Instagram Graph API
func SendInstagramMessage(recipientID, message string) error {
    // Uses Instagram Messaging API
    // Supports text, image, quick replies
}
```

### Messenger (`shared/messenger.go`)
```go
// Send message via Facebook Messenger Platform
func SendMessengerMessage(recipientID, message string) error {
    // Uses Messenger Platform API
    // Supports text, buttons, templates
}
```

### Telegram (`shared/telegram.go`)
```go
// Send message via Telegram Bot API
func SendTelegramMessage(chatID int64, message string) error {
    // Uses Telegram Bot API
    // Supports text, markdown, inline keyboards
}
```

## Message Processing Pipeline

1. **Guard**: Verify integration is active for the organization
2. **Resolve**: Get integration ID from platform + org
3. **Upsert customer**: Match by phone/external ID, create if new
4. **Upsert conversation**: Keyed on org + integration + external user
5. **Persist message**: Append to `messages` table with AI metadata
6. **Publish agent event**: Trigger AI processing via `AgentEventTopic`
7. **Publish usage event**: Track message count via `UsageEventTopic`

## Outbound Message Routing

```go
func SendOutgoingMessage(ctx context.Context, msg *entities.Message) error {
    switch msg.Platform {
    case "whatsapp":
        return shared.SendWhatsAppMessage(msg.To, msg.Content)
    case "instagram":
        return shared.SendInstagramMessage(msg.To, msg.Content)
    case "messenger":
        return shared.SendMessengerMessage(msg.To, msg.Content)
    case "telegram":
        return shared.SendTelegramMessage(msg.ChatID, msg.Content)
    case "web":
        return shared.SendWebMessage(msg.SessionID, msg.Content)
    default:
        return errs.B().Code(errs.InvalidArgument).Msg("unsupported platform").Err()
    }
}
```

## Rules

1. **Always verify webhook signatures** — each platform has its own verification method
2. **Return 200 immediately** — process asynchronously via pub/sub
3. **Idempotent message processing** — use platform message IDs for dedup
4. **Customer matching** — match by phone (WhatsApp/Telegram) or external ID (Instagram/Messenger)
5. **Conversation keying** — org + integration + external user ID
6. **AI metadata** — store intent, confidence, tool calls in message record
