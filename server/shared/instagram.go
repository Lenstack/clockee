package shared

// Instagram Messaging API Implementation
// Supported methods based on docs: Text, Image, Video, Audio, Sticker (like_heart only)
// Reactions can be sent as sender_action, but here as sticker for like_heart.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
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
