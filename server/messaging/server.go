package messaging

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/entities"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager  = sqldb.Named("clockee")
	cacheManager     = cache.NewCluster("cache-messaging-events", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	instagramManager = shared.NewInstagram()
	messengerManager = shared.NewMessenger()
	whatsappManager  = shared.NewWhatsappBusiness()
)

var _ = pubsub.NewSubscription(shared.OutgoingMessagingEventManager, "outgoing-messaging-events", pubsub.SubscriptionConfig[*entities.OutgoingMessagingEvent]{
	Handler: SendOutgoingMessagingEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: time.Minute,
	},
})

var (
	IdempotencyKeyspace = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
		KeyPattern:    ":key",
		DefaultExpiry: cache.ExpireIn(24 * time.Hour),
	})
)

type IMessagingStrategy interface {
	Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error
	Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationID string) error
}

var strategies = map[string]IMessagingStrategy{
	"whatsapp":  &WhatsAppStrategy{},
	"instagram": &InstagramStrategy{},
	"messenger": &MessengerStrategy{},
	"telegram":  &TelegramStrategy{},
	"web":       &WebStrategy{},
}

func GetStrategy(platform string) (IMessagingStrategy, error) {
	strategy, ok := strategies[platform]
	if !ok {
		return nil, fmt.Errorf("unsupported platform: %s", platform)
	}
	return strategy, nil
}

func ParseWebhookEvent(r *http.Request) (*entities.IncomingMessagingEvent, error) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return nil, err
	}
	var payload map[string]any
	if err := json.Unmarshal(body, &payload); err != nil {
		return nil, err
	}

	shared.IncomingNotificationEventManager.Publish(r.Context(), &entities.IncomingNotificationEvent{
		Id: uuid.NewString(),
	})

	return &entities.IncomingMessagingEvent{
		Id:      uuid.NewString(),
		Payload: body,
	}, nil
}

// encore:api public raw method=GET path=/messaging/:platform/webhook/:organizationId
func VerifyWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	organizationId := r.PathValue("organizationId")
	ctx := r.Context()

	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if err := strategy.Verify(ctx, w, r, organizationId); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}

// encore:api public raw method=POST path=/messaging/:platform/webhook/:organizationId
func ReceiveWebhook(w http.ResponseWriter, r *http.Request) {
	platform := r.PathValue("platform")
	organizationId := r.PathValue("organizationId")
	ctx := r.Context()

	strategy, err := GetStrategy(platform)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if err := strategy.Webhook(ctx, w, r, organizationId); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	} else {
		w.WriteHeader(http.StatusOK)
	}
}

// Placeholder functions to fetch configuration (implement these to retrieve from DB or config service)
func getVerifyToken(ctx context.Context, organizationId, platform string) string {
	// TODO: Fetch verify token for the organization and platform
	return "your-verify-token"
}

func getAppSecret(ctx context.Context, organizationId, platform string) string {
	// TODO: Fetch app secret for the organization and platform
	return "your-app-secret"
}

func getSecretToken(ctx context.Context, organizationId, platform string) string {
	// TODO: Fetch secret token for the organization and platform
	return "your-secret-token"
}

// Helper function to check and set idempotency
func handleIdempotency(ctx context.Context, platform, organizationId string, body []byte, event *entities.IncomingMessagingEvent) error {
	hash := sha256.Sum256(body)
	key := fmt.Sprintf("%s:%s:%s", platform, organizationId, hex.EncodeToString(hash[:]))

	_, err := IdempotencyKeyspace.Get(ctx, key)
	if err == nil {
		rlog.Info("Duplicate webhook event detected", "key", key)
		return nil // Already processed
	} else if err != cache.Miss {
		rlog.Error("Cache error during idempotency check", "err", err)
		// Proceed anyway
	}

	_, err = shared.IncomingMessagingEventManager.Publish(ctx, event)
	if err != nil {
		rlog.Error("Failed to publish event", "err", err)
		return fmt.Errorf("failed to publish event: %w", err)
	}

	err = IdempotencyKeyspace.Set(ctx, key, "processed")
	if err != nil {
		rlog.Error("Failed to set idempotency cache", "err", err)
		// Non-fatal, proceed
	}

	return nil
}

// WhatsAppStrategy implements the MessagingStrategy interface for WhatsApp.
type WhatsAppStrategy struct{}

func (s *WhatsAppStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	mode := r.URL.Query().Get("hub.mode")
	verifyToken := r.URL.Query().Get("hub.verify_token")
	challenge := r.URL.Query().Get("hub.challenge")

	if mode != "subscribe" || verifyToken != getVerifyToken(ctx, organizationId, "whatsapp") {
		http.Error(w, "verification failed", http.StatusForbidden)
		return nil
	}

	_, err := w.Write([]byte(challenge))
	if err != nil {
		return err
	}
	return nil
}

func (s *WhatsAppStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return err
	}
	r.Body = io.NopCloser(bytes.NewReader(body))

	sigHeader := r.Header.Get("X-Hub-Signature-256")
	if sigHeader == "" {
		return fmt.Errorf("missing signature")
	}

	appSecret := getAppSecret(ctx, organizationId, "whatsapp")
	hash := hmac.New(sha256.New, []byte(appSecret))
	hash.Write(body)
	expectedSig := "sha256=" + hex.EncodeToString(hash.Sum(nil))
	if sigHeader != expectedSig {
		return fmt.Errorf("invalid signature")
	}

	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	return handleIdempotency(ctx, "whatsapp", organizationId, body, event)
}

// InstagramStrategy implements the MessagingStrategy interface for Instagram.
type InstagramStrategy struct{}

func (s *InstagramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	mode := r.URL.Query().Get("hub.mode")
	verifyToken := r.URL.Query().Get("hub.verify_token")
	challenge := r.URL.Query().Get("hub.challenge")

	if mode != "subscribe" || verifyToken != getVerifyToken(ctx, organizationId, "instagram") {
		http.Error(w, "verification failed", http.StatusForbidden)
		return nil
	}

	_, err := w.Write([]byte(challenge))
	if err != nil {
		return err
	}
	return nil
}

func (s *InstagramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return err
	}
	r.Body = io.NopCloser(bytes.NewReader(body))

	sigHeader := r.Header.Get("X-Hub-Signature-256")
	if sigHeader == "" {
		return fmt.Errorf("missing signature")
	}

	appSecret := getAppSecret(ctx, organizationId, "instagram")
	hash := hmac.New(sha256.New, []byte(appSecret))
	hash.Write(body)
	expectedSig := "sha256=" + hex.EncodeToString(hash.Sum(nil))
	if sigHeader != expectedSig {
		return fmt.Errorf("invalid signature")
	}

	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	return handleIdempotency(ctx, "instagram", organizationId, body, event)
}

// MessengerStrategy implements the MessagingStrategy interface for Messenger.
type MessengerStrategy struct{}

func (s *MessengerStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	mode := r.URL.Query().Get("hub.mode")
	verifyToken := r.URL.Query().Get("hub.verify_token")
	challenge := r.URL.Query().Get("hub.challenge")

	if mode != "subscribe" || verifyToken != getVerifyToken(ctx, organizationId, "messenger") {
		http.Error(w, "verification failed", http.StatusForbidden)
		return nil
	}

	_, err := w.Write([]byte(challenge))
	if err != nil {
		return err
	}
	return nil
}

func (s *MessengerStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return err
	}
	r.Body = io.NopCloser(bytes.NewReader(body))

	sigHeader := r.Header.Get("X-Hub-Signature-256")
	if sigHeader == "" {
		return fmt.Errorf("missing signature")
	}

	appSecret := getAppSecret(ctx, organizationId, "messenger")
	hash := hmac.New(sha256.New, []byte(appSecret))
	hash.Write(body)
	expectedSig := "sha256=" + hex.EncodeToString(hash.Sum(nil))
	if sigHeader != expectedSig {
		return fmt.Errorf("invalid signature")
	}

	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	return handleIdempotency(ctx, "messenger", organizationId, body, event)
}

// TelegramStrategy implements the MessagingStrategy interface for Telegram.
type TelegramStrategy struct{}

func (s *TelegramStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	// Telegram does not require GET verification, but respond with 200 OK
	return nil
}

func (s *TelegramStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	secretHeader := r.Header.Get("X-Telegram-Bot-Api-Secret-Token")
	expectedSecret := getSecretToken(ctx, organizationId, "telegram")
	if expectedSecret != "" && secretHeader != expectedSecret {
		return fmt.Errorf("invalid secret token")
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		return err
	}
	r.Body = io.NopCloser(bytes.NewReader(body))

	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	return handleIdempotency(ctx, "telegram", organizationId, body, event)
}

// WebStrategy implements the MessagingStrategy interface for web.
type WebStrategy struct{}

func (s *WebStrategy) Verify(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	// Web does not require verification, but respond with 200 OK
	return nil
}

func (s *WebStrategy) Webhook(ctx context.Context, w http.ResponseWriter, r *http.Request, organizationId string) error {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return err
	}
	r.Body = io.NopCloser(bytes.NewReader(body))

	event, err := ParseWebhookEvent(r)
	if err != nil {
		return fmt.Errorf("invalid payload: %w", err)
	}

	return handleIdempotency(ctx, "web", organizationId, body, event)
}

func SendOutgoingMessagingEvent(ctx context.Context, event *entities.OutgoingMessagingEvent) error {
	rlog.Info("Sending outgoing messaging event", "event", event)
	return nil
}
