package shared

// Telegram Bot API Implementation
// Supported methods based on official docs: Text (sendMessage), Image (sendPhoto), Video (sendVideo), Audio (sendAudio), Document (sendDocument), Location (sendLocation), Contact (sendContact), Sticker (sendSticker), Poll (sendPoll)
// Interactive elements via reply_markup (InlineKeyboardMarkup, ReplyKeyboardMarkup) can be included in send requests.
// No templates, lists, carousels as in WhatsApp; use keyboards for interactivity.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type ITelegramBot interface {
	SendTextMessage(ctx context.Context, req TGSendTextMessageRequest) error
	SendImageMessage(ctx context.Context, req TGSendImageMessageRequest) error
	SendVideoMessage(ctx context.Context, req TGSendVideoMessageRequest) error
	SendAudioMessage(ctx context.Context, req TGSendAudioMessageRequest) error
	SendDocumentMessage(ctx context.Context, req TGSendDocumentMessageRequest) error
	SendLocationMessage(ctx context.Context, req TGSendLocationMessageRequest) error
	SendContactMessage(ctx context.Context, req TGSendContactMessageRequest) error
	SendStickerMessage(ctx context.Context, req TGSendStickerMessageRequest) error
	SendPollMessage(ctx context.Context, req TGSendPollMessageRequest) error
	WebhookCallback(wr http.ResponseWriter, req *http.Request)
}

type TelegramBot struct {
	BotToken    string
	SecretToken string
	verifyToken bool
	httpClient  *http.Client
}

type TelegramBotOption func(*TelegramBot)

// NewTelegramBot creates a new TelegramBot instance
func NewTelegramBot(opts ...TelegramBotOption) *TelegramBot {
	tb := &TelegramBot{
		BotToken:    "",
		SecretToken: "",
		verifyToken: false,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}

	for _, opt := range opts {
		opt(tb)
	}

	return tb
}

// TGWithBotToken sets the bot token
func TGWithBotToken(botToken string) TelegramBotOption {
	return func(tb *TelegramBot) {
		tb.BotToken = botToken
	}
}

// TGWithSecretToken sets the secret token for webhook verification
func TGWithSecretToken(secretToken string) TelegramBotOption {
	return func(tb *TelegramBot) {
		tb.SecretToken = secretToken
	}
}

// TGWithVerifyToken sets whether to verify webhook requests using secret token
func TGWithVerifyToken(verify bool) TelegramBotOption {
	return func(tb *TelegramBot) {
		tb.verifyToken = verify
	}
}

type TGSendTextMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Text        string `json:"text"`
	ReplyMarkup any    `json:"reply_markup,omitempty"` // InlineKeyboardMarkup or ReplyKeyboardMarkup
}

type TGSendImageMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Photo       string `json:"photo"` // file_id or URL
	Caption     string `json:"caption,omitempty"`
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendVideoMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Video       string `json:"video"` // file_id or URL
	Caption     string `json:"caption,omitempty"`
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendAudioMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Audio       string `json:"audio"` // file_id or URL
	Caption     string `json:"caption,omitempty"`
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendDocumentMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Document    string `json:"document"` // file_id or URL
	Caption     string `json:"caption,omitempty"`
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendLocationMessageRequest struct {
	ChatID      string  `json:"chat_id"`
	Latitude    float64 `json:"latitude"`
	Longitude   float64 `json:"longitude"`
	ReplyMarkup any     `json:"reply_markup,omitempty"`
}

type TGSendContactMessageRequest struct {
	ChatID      string `json:"chat_id"`
	PhoneNumber string `json:"phone_number"`
	FirstName   string `json:"first_name"`
	LastName    string `json:"last_name,omitempty"`
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendStickerMessageRequest struct {
	ChatID      string `json:"chat_id"`
	Sticker     string `json:"sticker"` // file_id or URL
	ReplyMarkup any    `json:"reply_markup,omitempty"`
}

type TGSendPollMessageRequest struct {
	ChatID                string   `json:"chat_id"`
	Question              string   `json:"question"`
	Options               []string `json:"options"`
	IsAnonymous           bool     `json:"is_anonymous,omitempty"`
	AllowsMultipleAnswers bool     `json:"allows_multiple_answers,omitempty"`
	ReplyMarkup           any      `json:"reply_markup,omitempty"`
}

type TGInlineKeyboardMarkup struct {
	InlineKeyboard [][]TGInlineKeyboardButton `json:"inline_keyboard"`
}

type TGInlineKeyboardButton struct {
	Text         string `json:"text"`
	URL          string `json:"url,omitempty"`
	CallbackData string `json:"callback_data,omitempty"`
	// Other fields like LoginURL, etc.
}

type TGReplyKeyboardMarkup struct {
	Keyboard              [][]TGKeyboardButton `json:"keyboard"`
	ResizeKeyboard        bool                 `json:"resize_keyboard,omitempty"`
	OneTimeKeyboard       bool                 `json:"one_time_keyboard,omitempty"`
	InputFieldPlaceholder string               `json:"input_field_placeholder,omitempty"`
	Selective             bool                 `json:"selective,omitempty"`
}

type TGKeyboardButton struct {
	Text            string `json:"text"`
	RequestContact  bool   `json:"request_contact,omitempty"`
	RequestLocation bool   `json:"request_location,omitempty"`
	// Other fields
}

func (tb *TelegramBot) apiURL(method string) string {
	return fmt.Sprintf("https://api.telegram.org/bot%s/%s", tb.BotToken, method)
}

func (tb *TelegramBot) sendMessage(ctx context.Context, method string, payload any) error {
	apiURL := tb.apiURL(method)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "POST", apiURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := tb.httpClient.Do(req)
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

func (tb *TelegramBot) SendTextMessage(ctx context.Context, req TGSendTextMessageRequest) error {
	return tb.sendMessage(ctx, "sendMessage", req)
}

func (tb *TelegramBot) SendImageMessage(ctx context.Context, req TGSendImageMessageRequest) error {
	return tb.sendMessage(ctx, "sendPhoto", req)
}

func (tb *TelegramBot) SendVideoMessage(ctx context.Context, req TGSendVideoMessageRequest) error {
	return tb.sendMessage(ctx, "sendVideo", req)
}

func (tb *TelegramBot) SendAudioMessage(ctx context.Context, req TGSendAudioMessageRequest) error {
	return tb.sendMessage(ctx, "sendAudio", req)
}

func (tb *TelegramBot) SendDocumentMessage(ctx context.Context, req TGSendDocumentMessageRequest) error {
	return tb.sendMessage(ctx, "sendDocument", req)
}

func (tb *TelegramBot) SendLocationMessage(ctx context.Context, req TGSendLocationMessageRequest) error {
	return tb.sendMessage(ctx, "sendLocation", req)
}

func (tb *TelegramBot) SendContactMessage(ctx context.Context, req TGSendContactMessageRequest) error {
	return tb.sendMessage(ctx, "sendContact", req)
}

func (tb *TelegramBot) SendStickerMessage(ctx context.Context, req TGSendStickerMessageRequest) error {
	return tb.sendMessage(ctx, "sendSticker", req)
}

func (tb *TelegramBot) SendPollMessage(ctx context.Context, req TGSendPollMessageRequest) error {
	return tb.sendMessage(ctx, "sendPoll", req)
}

type TGUpdate struct {
	UpdateID           int                   `json:"update_id"`
	Message            *TGMessage            `json:"message,omitempty"`
	EditedMessage      *TGMessage            `json:"edited_message,omitempty"`
	ChannelPost        *TGMessage            `json:"channel_post,omitempty"`
	EditedChannelPost  *TGMessage            `json:"edited_channel_post,omitempty"`
	CallbackQuery      *TGCallbackQuery      `json:"callback_query,omitempty"`
	InlineQuery        *TGInlineQuery        `json:"inline_query,omitempty"`
	ChosenInlineResult *TGChosenInlineResult `json:"chosen_inline_result,omitempty"`
	// Other fields like Poll, PollAnswer, etc.
}

type TGMessage struct {
	MessageID   int                     `json:"message_id"`
	From        *TGUser                 `json:"from,omitempty"`
	Chat        TGChat                  `json:"chat"`
	Date        int                     `json:"date"`
	Text        string                  `json:"text,omitempty"`
	Entities    []TGMessageEntity       `json:"entities,omitempty"`
	Audio       *TGAudio                `json:"audio,omitempty"`
	Document    *TGDocument             `json:"document,omitempty"`
	Photo       []TGPhotoSize           `json:"photo,omitempty"`
	Sticker     *TGSticker              `json:"sticker,omitempty"`
	Video       *TGVideo                `json:"video,omitempty"`
	Contact     *TGContact              `json:"contact,omitempty"`
	Location    *TGLocation             `json:"location,omitempty"`
	Poll        *TGPoll                 `json:"poll,omitempty"`
	ReplyMarkup *TGInlineKeyboardMarkup `json:"reply_markup,omitempty"`
	// Other fields
}

type TGUser struct {
	ID        int    `json:"id"`
	IsBot     bool   `json:"is_bot"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name,omitempty"`
	Username  string `json:"username,omitempty"`
}

type TGChat struct {
	ID    int    `json:"id"`   // Can be negative for supergroups
	Type  string `json:"type"` // private, group, supergroup, channel
	Title string `json:"title,omitempty"`
}

type TGMessageEntity struct {
	Type   string `json:"type"`
	Offset int    `json:"offset"`
	Length int    `json:"length"`
	// Other fields
}

type TGAudio struct {
	FileID   string `json:"file_id"`
	Duration int    `json:"duration"`
	// Other fields
}

type TGDocument struct {
	FileID string `json:"file_id"`
	// Other fields
}

type TGPhotoSize struct {
	FileID string `json:"file_id"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type TGSticker struct {
	FileID string `json:"file_id"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Emoji  string `json:"emoji,omitempty"`
}

type TGVideo struct {
	FileID   string `json:"file_id"`
	Duration int    `json:"duration"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
}

type TGContact struct {
	PhoneNumber string `json:"phone_number"`
	FirstName   string `json:"first_name"`
	LastName    string `json:"last_name,omitempty"`
	UserID      int    `json:"user_id,omitempty"`
}

type TGLocation struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type TGPoll struct {
	ID                    string         `json:"id"`
	Question              string         `json:"question"`
	Options               []TGPollOption `json:"options"`
	IsAnonymous           bool           `json:"is_anonymous"`
	Type                  string         `json:"type"`
	AllowsMultipleAnswers bool           `json:"allows_multiple_answers"`
	// Other fields
}

type TGPollOption struct {
	Text       string `json:"text"`
	VoterCount int    `json:"voter_count"`
}

type TGCallbackQuery struct {
	ID              string     `json:"id"`
	From            TGUser     `json:"from"`
	Message         *TGMessage `json:"message,omitempty"`
	InlineMessageID string     `json:"inline_message_id,omitempty"`
	Data            string     `json:"data,omitempty"`
}

type TGInlineQuery struct {
	ID     string `json:"id"`
	From   TGUser `json:"from"`
	Query  string `json:"query"`
	Offset string `json:"offset"`
}

type TGChosenInlineResult struct {
	ResultID        string `json:"result_id"`
	From            TGUser `json:"from"`
	InlineMessageID string `json:"inline_message_id,omitempty"`
}

func (tb *TelegramBot) WebhookCallback(wr http.ResponseWriter, req *http.Request) {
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

	if tb.verifyToken && req.Header.Get("X-Telegram-Bot-Api-Secret-Token") != tb.SecretToken {
		http.Error(wr, "Forbidden", http.StatusForbidden)
		return
	}

	var update TGUpdate
	if err := json.Unmarshal(bodyBytes, &update); err != nil {
		http.Error(wr, "Bad Request", http.StatusBadRequest)
		return
	}

	if update.Message == nil {
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte("No message found"))
		return
	}

	payloadBytes, err := json.Marshal(update)
	if err != nil {
		http.Error(wr, "Internal Server Error", http.StatusInternalServerError)
		return
	}

	// Publish to queue or handle
	fmt.Printf("Payload %s\n", payloadBytes)

	wr.WriteHeader(http.StatusOK)
	_, _ = wr.Write([]byte("Update received successfully"))
}
