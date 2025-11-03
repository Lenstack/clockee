package shared

// Facebook Messenger Platform Implementation
// Supported methods based on docs: Text, Image, Audio, Video, Document (file), Template (includes buttons, generic/carousel, list), Quick Replies
// Location is supported as attachment type "location".
// No contacts, stickers, polls, surveys.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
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
