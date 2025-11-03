package shared

// Instagram Messaging API Implementation
// Supported methods based on docs: Text, Image, Video, Audio, Sticker (like_heart only)
// No document, location, contact, template, interactive, poll, survey.
// Webhook payload structs included based on official docs.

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
	"strings"
	"time"
)

type IInstagram interface {
	SendTextMessage(ctx context.Context, req IGSendTextMessageRequest) error
	SendImageMessage(ctx context.Context, req IGSendImageMessageRequest) error
	SendVideoMessage(ctx context.Context, req IGSendVideoMessageRequest) error
	SendAudioMessage(ctx context.Context, req IGSendAudioMessageRequest) error
	SendStickerMessage(ctx context.Context, req IGSendStickerMessageRequest) error
	WebhookCallback(wr http.ResponseWriter, req *http.Request)
	WebhookVerify(wr http.ResponseWriter, req *http.Request)
}

type Instagram struct {
	ApiVersion      string
	AppSecret       string
	VerifyToken     string
	AccessToken     string
	verifySignature bool
	httpClient      *http.Client
}

type InstagramOption func(*Instagram)

func NewInstagram(opts ...InstagramOption) *Instagram {
	ig := &Instagram{
		ApiVersion:      "v20.0",
		AppSecret:       "",
		VerifyToken:     "",
		AccessToken:     "",
		verifySignature: false,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}

	for _, opt := range opts {
		opt(ig)
	}

	return ig
}

func IGWithApiVersion(apiVersion string) InstagramOption {
	return func(ig *Instagram) {
		ig.ApiVersion = apiVersion
	}
}

func IGWithAppSecret(appSecret string) InstagramOption {
	return func(ig *Instagram) {
		ig.AppSecret = appSecret
	}
}

func IGWithVerifyToken(verifyToken string) InstagramOption {
	return func(ig *Instagram) {
		ig.VerifyToken = verifyToken
	}
}

func IGWithAccessToken(accessToken string) InstagramOption {
	return func(ig *Instagram) {
		ig.AccessToken = accessToken
	}
}

func IGWithVerifySignature(verify bool) InstagramOption {
	return func(ig *Instagram) {
		ig.verifySignature = verify
	}
}

type IGSendTextMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	Message     string `json:"message"`
}

type IGSendImageMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	ImageUrl    string `json:"image_url"`
}

type IGSendVideoMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	VideoUrl    string `json:"video_url"`
}

type IGSendAudioMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	AudioUrl    string `json:"audio_url"`
}

type IGSendStickerMessageRequest struct {
	RecipientID string `json:"recipient_id"` // For like_heart
}

const igAPIEndpoint = "https://graph.facebook.com/%s/me/messages"

func (ig *Instagram) sendMessage(ctx context.Context, payload any) error {
	apiURL := fmt.Sprintf(igAPIEndpoint, ig.ApiVersion)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "POST", apiURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", ig.AccessToken))
	req.Header.Set("Content-Type", "application/json")

	resp, err := ig.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("API request failed with status code: %d, response: %s", resp.StatusCode, string(body))
	}

	return nil
}

func (ig *Instagram) SendTextMessage(ctx context.Context, req IGSendTextMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message":   map[string]string{"text": req.Message},
	}
	return ig.sendMessage(ctx, payload)
}

func (ig *Instagram) SendImageMessage(ctx context.Context, req IGSendImageMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "image",
				"payload": map[string]string{"url": req.ImageUrl},
			},
		},
	}
	return ig.sendMessage(ctx, payload)
}

func (ig *Instagram) SendVideoMessage(ctx context.Context, req IGSendVideoMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "video",
				"payload": map[string]string{"url": req.VideoUrl},
			},
		},
	}
	return ig.sendMessage(ctx, payload)
}

func (ig *Instagram) SendAudioMessage(ctx context.Context, req IGSendAudioMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "audio",
				"payload": map[string]string{"url": req.AudioUrl},
			},
		},
	}
	return ig.sendMessage(ctx, payload)
}

func (ig *Instagram) SendStickerMessage(ctx context.Context, req IGSendStickerMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]string{"type": "like_heart"},
		},
	}
	return ig.sendMessage(ctx, payload)
}

type InstagramWebhookPayload struct {
	Object string                  `json:"object"`
	Entry  []InstagramWebhookEntry `json:"entry"`
}

type InstagramWebhookEntry struct {
	ID        string                    `json:"id"`
	Time      int64                     `json:"time"`
	Messaging []InstagramMessagingEvent `json:"messaging"`
}

type InstagramMessagingEvent struct {
	Sender    InstagramUser      `json:"sender"`
	Recipient InstagramUser      `json:"recipient"`
	Timestamp int64              `json:"timestamp"`
	Message   *InstagramMessage  `json:"message,omitempty"`
	Reaction  *InstagramReaction `json:"reaction,omitempty"`
	Postback  *InstagramPostback `json:"postback,omitempty"`
	Referral  *InstagramReferral `json:"referral,omitempty"`
	Read      *InstagramRead     `json:"read,omitempty"`
}

type InstagramUser struct {
	ID string `json:"id"`
}

type InstagramMessage struct {
	MID           string                `json:"mid"`
	Text          string                `json:"text,omitempty"`
	Attachments   []InstagramAttachment `json:"attachments,omitempty"`
	IsDeleted     bool                  `json:"is_deleted,omitempty"`
	IsEcho        bool                  `json:"is_echo,omitempty"`
	IsUnsupported bool                  `json:"is_unsupported,omitempty"`
	QuickReply    *InstagramQuickReply  `json:"quick_reply,omitempty"`
	Referral      *InstagramReferral    `json:"referral,omitempty"`
	ReplyTo       *InstagramReplyTo     `json:"reply_to,omitempty"`
}

type InstagramAttachment struct {
	Type    string           `json:"type"` // image, audio, file, video, share, story_mention, ig_reel, reel
	Payload InstagramPayload `json:"payload"`
}

type InstagramPayload struct {
	URL string `json:"url"`
}

type InstagramQuickReply struct {
	Payload string `json:"payload"`
}

type InstagramReferral struct {
	Product        *InstagramProduct        `json:"product,omitempty"`
	Ref            string                   `json:"ref,omitempty"`
	AdID           string                   `json:"ad_id,omitempty"`
	Source         string                   `json:"source,omitempty"`
	Type           string                   `json:"type,omitempty"`
	AdsContextData *InstagramAdsContextData `json:"ads_context_data,omitempty"`
}

type InstagramProduct struct {
	ID string `json:"id"`
}

type InstagramAdsContextData struct {
	AdTitle  string `json:"ad_title"`
	PhotoURL string `json:"photo_url"`
	VideoURL string `json:"video_url"`
}

type InstagramReplyTo struct {
	MID   string          `json:"mid,omitempty"`
	Story *InstagramStory `json:"story,omitempty"`
}

type InstagramStory struct {
	URL string `json:"url"`
	ID  string `json:"id"`
}

type InstagramReaction struct {
	MID      string `json:"mid"`
	Action   string `json:"action"`             // react, unreact
	Reaction string `json:"reaction,omitempty"` // angry, sad, wow, love, like, laugh, other
	Emoji    string `json:"emoji,omitempty"`
}

type InstagramPostback struct {
	MID     string `json:"mid"`
	Title   string `json:"title"`
	Payload string `json:"payload"`
}

type InstagramRead struct {
	MID string `json:"mid"`
}

func (ig *Instagram) WebhookCallback(wr http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodPost {
		wr.WriteHeader(http.StatusMethodNotAllowed)
		_, _ = wr.Write([]byte("Method not allowed"))
		return
	}

	bodyBytes, err := io.ReadAll(req.Body)
	if err != nil {
		http.Error(wr, "Bad Request", http.StatusBadRequest)
		return
	}

	req.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))

	if ig.verifySignature && !ig.isRequestSignatureValid(bodyBytes, req) {
		http.Error(wr, "Forbidden", http.StatusForbidden)
		return
	}

	var payload InstagramWebhookPayload
	if err := json.Unmarshal(bodyBytes, &payload); err != nil {
		http.Error(wr, "Bad Request", http.StatusBadRequest)
		return
	}

	if len(payload.Entry) == 0 || len(payload.Entry[0].Messaging) == 0 {
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte("No messages found"))
		return
	}

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		http.Error(wr, "Internal Server Error", http.StatusInternalServerError)
		return
	}

	// Publish to queue or handle
	fmt.Printf("Payload %s\n", payloadBytes)

	wr.WriteHeader(http.StatusOK)
	_, _ = wr.Write([]byte("Message received successfully"))
}

func (ig *Instagram) WebhookVerify(wr http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodGet {
		wr.WriteHeader(http.StatusMethodNotAllowed)
		_, _ = wr.Write([]byte("Method not allowed"))
		return
	}

	hubChallenge := req.URL.Query().Get("hub.challenge")
	hubMode := req.URL.Query().Get("hub.mode")
	hubVerifyToken := req.URL.Query().Get("hub.verify_token")

	if hubMode == "subscribe" && hubVerifyToken == ig.VerifyToken {
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte(hubChallenge))
		return
	}

	wr.WriteHeader(http.StatusForbidden)
	_, _ = wr.Write([]byte("Failed validation"))
}

func (ig *Instagram) isRequestSignatureValid(body []byte, req *http.Request) bool {
	signature := req.Header.Get("X-Hub-Signature-256")
	if signature == "" {
		return false
	}

	const prefix = "sha256="
	if !strings.HasPrefix(signature, prefix) {
		return false
	}
	signature = signature[len(prefix):]

	mac := hmac.New(sha256.New, []byte(ig.AppSecret))
	mac.Write(body)
	expectedMAC := mac.Sum(nil)
	providedMAC, err := hex.DecodeString(signature)
	if err != nil {
		return false
	}

	return hmac.Equal(expectedMAC, providedMAC)
}
