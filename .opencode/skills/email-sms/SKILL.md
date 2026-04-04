---
name: email-sms
description: Email and SMS delivery patterns — notification channels, template rendering, retry logic, delivery tracking.
summary: "shared/email.go + shared/sms.go — notification delivery via email/SMS, template rendering, retry logic, delivery status tracking in notification_log table."
token_hint: full
compatibility: opencode
---

# Email & SMS Delivery — Clockee

## Architecture

Clockee delivers notifications through multiple channels:

| Channel | File | Purpose | Status |
|---------|------|---------|--------|
| **Email** | `shared/email.go` | Verification, password reset, invitations, booking confirmations | Stub (needs implementation) |
| **SMS** | `shared/sms.go` | Booking reminders, urgent notifications | Stub (needs implementation) |
| **In-app** | `notifications/` service | Real-time notifications via SSE | ✅ Implemented |
| **WhatsApp** | `messaging/` service | Customer conversations | ✅ Implemented |
| **Instagram** | `messaging/` service | Customer conversations | ✅ Implemented |
| **Messenger** | `messaging/` service | Customer conversations | ✅ Implemented |
| **Telegram** | `messaging/` service | Customer conversations | ✅ Implemented |

## Notification Channel Architecture

```
notifications service
  ├── In-app (SSE)          ✅ Real-time via SSEHub
  ├── Email                 📧 Stub — needs provider integration
  ├── SMS                   📱 Stub — needs provider integration
  └── Push (future)         🔔 Not yet implemented

messaging service
  ├── WhatsApp              ✅ Meta Business API
  ├── Instagram             ✅ Instagram Graph API
  ├── Messenger             ✅ Messenger Platform API
  └── Telegram              ✅ Telegram Bot API
```

## Email Delivery Pattern (To Implement)

### Provider Options

| Provider | SDK | Cost | Best For |
|----------|-----|------|----------|
| **SendGrid** | `github.com/sendgrid/sendgrid-go` | Free tier 100/day | Transactional emails |
| **Resend** | `github.com/resend/resend-go` | Free tier 3K/month | Modern API, React templates |
| **AWS SES** | `github.com/aws/aws-sdk-go-v2/service/ses` | Pay-per-use | High volume, low cost |
| **Postmark** | `github.com/ActiveCampaign/postmark-go` | Pay-per-use | Deliverability |

### Email Service Pattern

```go
package shared

import (
    "context"
    "encore.dev/beta/errs"
    "encore.dev/rlog"
)

type EmailClient interface {
    Send(ctx context.Context, to, subject, html string) error
    SendTemplate(ctx context.Context, to, templateID string, data map[string]any) error
}

type SendGridClient struct {
    apiKey string
    from   string
}

func (c *SendGridClient) Send(ctx context.Context, to, subject, html string) error {
    // Implement SendGrid API call
    // Return errs.Internal on failure
}

func (c *SendGridClient) SendTemplate(ctx context.Context, to, templateID string, data map[string]any) error {
    // Implement SendGrid template API
}
```

### Email Templates

Clockee uses `communication_templates` table for email templates:

```sql
CREATE TABLE IF NOT EXISTS communication_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    type            TEXT NOT NULL CHECK (type IN ('email', 'sms', 'whatsapp')),
    subject         TEXT,                    -- Email subject
    body            TEXT NOT NULL,           -- Template body with {{placeholders}}
    variables       JSONB,                   -- Available variables
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Template Rendering

```go
func RenderTemplate(template string, data map[string]any) (string, error) {
    tmpl, err := template.New("email").Parse(template)
    if err != nil {
        return "", errs.B().Code(errs.Internal).Cause(err).Msg("failed to parse template").Err()
    }

    var buf strings.Builder
    if err := tmpl.Execute(&buf, data); err != nil {
        return "", errs.B().Code(errs.Internal).Cause(err).Msg("failed to render template").Err()
    }

    return buf.String(), nil
}
```

## SMS Delivery Pattern (To Implement)

### Provider Options

| Provider | SDK | Best For |
|----------|-----|----------|
| **Twilio** | `github.com/twilio/twilio-go` | Global coverage, reliable |
| **Vonage** | `github.com/vonage/vonage-go-sdk` | Competitive pricing |
| **AWS SNS** | `github.com/aws/aws-sdk-go-v2/service/sns` | AWS-native, pay-per-use |

### SMS Service Pattern

```go
package shared

type SMSClient interface {
    Send(ctx context.Context, to, message string) error
    SendTemplate(ctx context.Context, to, templateID string, data map[string]any) error
}

type TwilioClient struct {
    accountSid string
    authToken  string
    fromNumber string
}

func (c *TwilioClient) Send(ctx context.Context, to, message string) error {
    // Implement Twilio API call
    // Return errs.Internal on failure
}
```

## Delivery Tracking

```sql
CREATE TABLE IF NOT EXISTS notification_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    notification_id UUID NOT NULL,
    channel         TEXT NOT NULL,           -- 'email', 'sms', 'whatsapp'
    status          TEXT NOT NULL,           -- 'pending', 'sent', 'delivered', 'failed'
    sent_at         TIMESTAMPTZ,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (sent_at);
```

## Retry Logic

```go
func sendWithRetry(ctx context.Context, client EmailClient, to, subject, body string, maxRetries int) error {
    var lastErr error
    for attempt := 0; attempt < maxRetries; attempt++ {
        err := client.Send(ctx, to, subject, body)
        if err == nil {
            return nil
        }
        lastErr = err

        // Exponential backoff
        backoff := time.Duration(1<<uint(attempt)) * time.Second
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(backoff):
        }
    }
    return errs.B().Code(errs.Internal).Cause(lastErr).Msg("failed to send email after retries").Err()
}
```

## Email Types Clockee Needs

| Email Type | Trigger | Template Variables |
|------------|---------|-------------------|
| **Email verification** | Sign-up | `name`, `verification_url` |
| **Password reset** | Forgot password | `name`, `reset_url`, `expiry` |
| **Invitation** | Team invite | `inviter_name`, `org_name`, `invitation_url` |
| **Booking confirmation** | Appointment created | `customer_name`, `service`, `date`, `time` |
| **Booking reminder** | Before appointment | `customer_name`, `service`, `date`, `time` |
| **Booking cancellation** | Appointment cancelled | `customer_name`, `service`, `date` |
| **Payment receipt** | Invoice paid | `customer_name`, `amount`, `invoice_id` |
| **Trial ending** | 3 days before trial expiry | `org_name`, `plan_name`, `expiry_date` |

## Rules

1. **Always track delivery status** — log every send attempt
2. **Use templates** — never hardcode email/SMS content
3. **Retry with backoff** — exponential backoff, max 3 retries
4. **Handle bounces** — update delivery status on bounce
5. **Respect unsubscribe** — include unsubscribe link in marketing emails
6. **Use HTML + plain text** — both versions for email
7. **Validate phone numbers** — E.164 format for SMS
8. **Rate limit sends** — prevent spam, respect provider limits
