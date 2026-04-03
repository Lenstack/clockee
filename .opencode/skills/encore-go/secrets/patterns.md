# Encore.go — Secrets Patterns

## Declaration (never use os.Getenv)
```go
// In service.go — declares the secret requirement
var secrets struct {
    StripeAPIKey string
    SendgridKey  string
}
```

## Usage
```go
func (s *Service) CreatePayment(ctx context.Context) error {
    client := stripe.New(secrets.StripeAPIKey)
    // ...
}
```

## Setting secrets (CLI)
```bash
encore secret set --type=production StripeAPIKey
encore secret set --type=development StripeAPIKey
```

## ❌ Never
```go
// FORBIDDEN — fails at runtime in Encore
os.Getenv("STRIPE_API_KEY")

// FORBIDDEN — hardcoded secret
const apiKey = "sk_live_abc123..."
```
