package shared

// Facebook Messenger Platform Implementation
// Supported methods based on docs: Text, Image, Audio, Video, Document (file), Template (includes buttons, generic/carousel, list), Quick Replies
// Location is supported as attachment type "location".
// No contacts, stickers, polls, surveys.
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

type IMessenger interface {
	SendTextMessage(ctx context.Context, req MSSendTextMessageRequest) error
	SendImageMessage(ctx context.Context, req MSSendImageMessageRequest) error
	SendVideoMessage(ctx context.Context, req MSSendVideoMessageRequest) error
	SendAudioMessage(ctx context.Context, req MSSendAudioMessageRequest) error
	SendDocumentMessage(ctx context.Context, req MSSendDocumentMessageRequest) error
	SendLocationMessage(ctx context.Context, req MSSendLocationMessageRequest) error
	SendTemplateMessage(ctx context.Context, req MSSendTemplateMessageRequest) error
	SendQuickReplyMessage(ctx context.Context, req MSSendQuickReplyMessageRequest) error
	WebhookCallback(wr http.ResponseWriter, req *http.Request)
	WebhookVerify(wr http.ResponseWriter, req *http.Request)
}

type Messenger struct {
	ApiVersion      string
	AppSecret       string
	VerifyToken     string
	AccessToken     string
	PageID          string
	verifySignature bool
	httpClient      *http.Client
}

type MessengerOption func(*Messenger)

func NewMessenger(opts ...MessengerOption) *Messenger {
	m := &Messenger{
		ApiVersion:      "v20.0",
		AppSecret:       "",
		VerifyToken:     "",
		AccessToken:     "",
		PageID:          "",
		verifySignature: false,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}

	for _, opt := range opts {
		opt(m)
	}

	return m
}

func MSWithApiVersion(apiVersion string) MessengerOption {
	return func(m *Messenger) {
		m.ApiVersion = apiVersion
	}
}

func MSWithAppSecret(appSecret string) MessengerOption {
	return func(m *Messenger) {
		m.AppSecret = appSecret
	}
}

func MSWithVerifyToken(verifyToken string) MessengerOption {
	return func(m *Messenger) {
		m.VerifyToken = verifyToken
	}
}

func MSWithConfig(accessToken string, pageID string) MessengerOption {
	return func(m *Messenger) {
		m.AccessToken = accessToken
		m.PageID = pageID
	}
}

func MSWithVerifySignature(verify bool) MessengerOption {
	return func(m *Messenger) {
		m.verifySignature = verify
	}
}

type MSSendTextMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	Message     string `json:"message"`
}

type MSSendImageMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	ImageUrl    string `json:"image_url"`
}

type MSSendVideoMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	VideoUrl    string `json:"video_url"`
}

type MSSendAudioMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	AudioUrl    string `json:"audio_url"`
}

type MSSendDocumentMessageRequest struct {
	RecipientID string `json:"recipient_id"`
	DocumentUrl string `json:"document_url"`
}

type MSSendLocationMessageRequest struct {
	RecipientID string  `json:"recipient_id"`
	Latitude    float64 `json:"latitude"`
	Longitude   float64 `json:"longitude"`
	Name        string  `json:"name,omitempty"`
	Address     string  `json:"address,omitempty"`
}

type MSSendTemplateMessageRequest struct {
	RecipientID  string `json:"recipient_id"`
	TemplateType string `json:"template_type"` // e.g., "button", "generic", "list"
	// Add specific fields based on type
	Text     string      `json:"text,omitempty"`
	Buttons  []MSButton  `json:"buttons,omitempty"`
	Elements []MSElement `json:"elements,omitempty"`
}

type MSButton struct {
	Type    string `json:"type"` // web_url, postback, phone_number
	Title   string `json:"title"`
	URL     string `json:"url,omitempty"`
	Payload string `json:"payload,omitempty"`
}

type MSElement struct {
	Title    string     `json:"title"`
	Subtitle string     `json:"subtitle,omitempty"`
	ImageURL string     `json:"image_url,omitempty"`
	Buttons  []MSButton `json:"buttons,omitempty"`
}

type MSSendQuickReplyMessageRequest struct {
	RecipientID  string         `json:"recipient_id"`
	Text         string         `json:"text"`
	QuickReplies []MSQuickReply `json:"quick_replies"`
}

type MSQuickReply struct {
	ContentType string `json:"content_type"` // text, location, etc.
	Title       string `json:"title"`
	Payload     string `json:"payload"`
}

const msAPIEndpoint = "https://graph.facebook.com/%s/%s/messages"

func (m *Messenger) sendMessage(ctx context.Context, payload any) error {
	apiURL := fmt.Sprintf(msAPIEndpoint, m.ApiVersion, m.PageID)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "POST", apiURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", m.AccessToken))
	req.Header.Set("Content-Type", "application/json")

	resp, err := m.httpClient.Do(req)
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

func (m *Messenger) SendTextMessage(ctx context.Context, req MSSendTextMessageRequest) error {
	payload := map[string]any{
		"recipient":      map[string]string{"id": req.RecipientID},
		"message":        map[string]string{"text": req.Message},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendImageMessage(ctx context.Context, req MSSendImageMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "image",
				"payload": map[string]string{"url": req.ImageUrl},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendVideoMessage(ctx context.Context, req MSSendVideoMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "video",
				"payload": map[string]string{"url": req.VideoUrl},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendAudioMessage(ctx context.Context, req MSSendAudioMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "audio",
				"payload": map[string]string{"url": req.AudioUrl},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendDocumentMessage(ctx context.Context, req MSSendDocumentMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type":    "file",
				"payload": map[string]string{"url": req.DocumentUrl},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendLocationMessage(ctx context.Context, req MSSendLocationMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type": "location",
				"payload": map[string]any{
					"coordinates": map[string]float64{
						"lat":  req.Latitude,
						"long": req.Longitude,
					},
				},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendTemplateMessage(ctx context.Context, req MSSendTemplateMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"attachment": map[string]any{
				"type": "template",
				"payload": map[string]any{
					"template_type": req.TemplateType,
					"text":          req.Text,
					"buttons":       req.Buttons,
					"elements":      req.Elements,
				},
			},
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

func (m *Messenger) SendQuickReplyMessage(ctx context.Context, req MSSendQuickReplyMessageRequest) error {
	payload := map[string]any{
		"recipient": map[string]string{"id": req.RecipientID},
		"message": map[string]any{
			"text":          req.Text,
			"quick_replies": req.QuickReplies,
		},
		"messaging_type": "RESPONSE",
	}
	return m.sendMessage(ctx, payload)
}

type MessengerWebhookPayload struct {
	Object string                  `json:"object"`
	Entry  []MessengerWebhookEntry `json:"entry"`
}

type MessengerWebhookEntry struct {
	ID        string                    `json:"id"`
	Time      int64                     `json:"time"`
	Messaging []MessengerMessagingEvent `json:"messaging"`
}

type MessengerMessagingEvent struct {
	Sender    MessengerUser      `json:"sender"`
	Recipient MessengerUser      `json:"recipient"`
	Timestamp int64              `json:"timestamp"`
	Message   *MessengerMessage  `json:"message,omitempty"`
	Postback  *MessengerPostback `json:"postback,omitempty"`
	Delivery  *MessengerDelivery `json:"delivery,omitempty"`
	Read      *MessengerRead     `json:"read,omitempty"`
	Referral  *MessengerReferral `json:"referral,omitempty"`
	Optin     *MessengerOptin    `json:"optin,omitempty"`
}

type MessengerUser struct {
	ID string `json:"id"`
}

type MessengerMessage struct {
	MID         string                `json:"mid"`
	Text        string                `json:"text,omitempty"`
	Attachments []MessengerAttachment `json:"attachments,omitempty"`
	QuickReply  *MessengerQuickReply  `json:"quick_reply,omitempty"`
	IsEcho      bool                  `json:"is_echo,omitempty"`
	AppID       int64                 `json:"app_id,omitempty"`
	Metadata    string                `json:"metadata,omitempty"`
}

type MessengerAttachment struct {
	Type    string                     `json:"type"` // audio, fallback, file, image, location, video
	Payload MessengerAttachmentPayload `json:"payload"`
}

type MessengerAttachmentPayload struct {
	URL         string                `json:"url,omitempty"`
	StickerID   string                `json:"sticker_id,omitempty"`
	Coordinates *MessengerCoordinates `json:"coordinates,omitempty"`
}

type MessengerCoordinates struct {
	Lat  float64 `json:"lat"`
	Long float64 `json:"long"`
}

type MessengerQuickReply struct {
	Payload string `json:"payload"`
}

type MessengerPostback struct {
	Title    string             `json:"title"`
	Payload  string             `json:"payload"`
	Referral *MessengerReferral `json:"referral,omitempty"`
	MID      string             `json:"mid,omitempty"`
}

type MessengerDelivery struct {
	MIDs      []string `json:"mids"`
	Watermark int64    `json:"watermark"`
}

type MessengerRead struct {
	Watermark int64 `json:"watermark"`
}

type MessengerReferral struct {
	Ref    string `json:"ref"`
	Source string `json:"source"`
	Type   string `json:"type"`
	AdID   string `json:"ad_id,omitempty"`
}

type MessengerOptin struct {
	Ref     string `json:"ref"`
	UserRef string `json:"user_ref,omitempty"`
}

func (m *Messenger) WebhookCallback(wr http.ResponseWriter, req *http.Request) {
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

	if m.verifySignature && !m.isRequestSignatureValid(bodyBytes, req) {
		http.Error(wr, "Forbidden", http.StatusForbidden)
		return
	}

	var payload MessengerWebhookPayload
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

func (m *Messenger) WebhookVerify(wr http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodGet {
		wr.WriteHeader(http.StatusMethodNotAllowed)
		_, _ = wr.Write([]byte("Method not allowed"))
		return
	}

	hubChallenge := req.URL.Query().Get("hub.challenge")
	hubMode := req.URL.Query().Get("hub.mode")
	hubVerifyToken := req.URL.Query().Get("hub.verify_token")

	if hubMode == "subscribe" && hubVerifyToken == m.VerifyToken {
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte(hubChallenge))
		return
	}

	wr.WriteHeader(http.StatusForbidden)
	_, _ = wr.Write([]byte("Failed validation"))
}

func (m *Messenger) isRequestSignatureValid(body []byte, req *http.Request) bool {
	signature := req.Header.Get("X-Hub-Signature-256")
	if signature == "" {
		return false
	}

	const prefix = "sha256="
	if !strings.HasPrefix(signature, prefix) {
		return false
	}
	signature = signature[len(prefix):]

	mac := hmac.New(sha256.New, []byte(m.AppSecret))
	mac.Write(body)
	expectedMAC := mac.Sum(nil)
	providedMAC, err := hex.DecodeString(signature)
	if err != nil {
		return false
	}

	return hmac.Equal(expectedMAC, providedMAC)
}
