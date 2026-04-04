---
name: encore-go/secrets
summary: "Encore.go secrets: struct declaration, usage, CLI set commands. Never os.Getenv."
token_hint: full
---
# Encore.go — Secrets Patterns

## Declaration
```go
var secrets struct {
    StripeAPIKey string
    SendgridKey  string
}
```

## Usage
```go
client := stripe.New(secrets.StripeAPIKey)
```

## Setting
```bash
encore secret set --type=production StripeAPIKey
encore secret set --type=development StripeAPIKey
```

## ❌ Never
```go
os.Getenv("STRIPE_API_KEY")      // FORBIDDEN — fails in Encore
const apiKey = "sk_live_abc..."  // FORBIDDEN — hardcoded secret
```
