package shared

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

type IWhatsappBusiness interface {
	SendTextMessage(ctx context.Context, req SendTextMessageRequest) error
	SendImageMessage(ctx context.Context, req SendImageMessageRequest) error
	SendVideoMessage(ctx context.Context, req SendVideoMessageRequest) error
	SendAudioMessage(ctx context.Context, req SendAudioMessageRequest) error
	SendDocumentMessage(ctx context.Context, req SendDocumentMessageRequest) error
	SendLocationMessage(ctx context.Context, req SendLocationMessageRequest) error
	SendContactMessage(ctx context.Context, req SendContactMessageRequest) error
	SendTemplateMessage(ctx context.Context, req SendTemplateMessageRequest) error
	SendInteractiveMessage(ctx context.Context, req SendInteractiveMessageRequest) error
	SendListMessage(ctx context.Context, req SendListMessageRequest) error
	SendCarouselMessage(ctx context.Context, req SendCarouselMessageRequest) error
	SendButtonMessage(ctx context.Context, req SendButtonMessageRequest) error
	SendQuickReplyMessage(ctx context.Context, req SendQuickReplyMessageRequest) error
	SendStickerMessage(ctx context.Context, req SendStickerMessageRequest) error
	SendPollMessage(ctx context.Context, req SendPollMessageRequest) error
	SendSurveyMessage(ctx context.Context, req SendSurveyMessageRequest) error
	WebhookCallback(wr http.ResponseWriter, req *http.Request)
	WebhookVerify(wr http.ResponseWriter, req *http.Request)
}

type WhatsappBusiness struct {
	ApiVersion           string
	SecretKey            string
	AccessToken          string
	PhoneNumberId        string
	BusinessAccountId    string
	RecipientPhoneNumber string
	verifySignature      bool
	httpClient           *http.Client
}

type WhatsappBusinessOption func(*WhatsappBusiness)

// NewWhatsappBusiness creates a new WhatsappBusiness
func NewWhatsappBusiness(opts ...WhatsappBusinessOption) *WhatsappBusiness {
	whatsappBusiness := &WhatsappBusiness{
		ApiVersion:           "v16.0",
		SecretKey:            "",
		AccessToken:          "",
		PhoneNumberId:        "",
		BusinessAccountId:    "",
		RecipientPhoneNumber: "",
		verifySignature:      false,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}

	for _, opt := range opts {
		opt(whatsappBusiness)
	}

	return whatsappBusiness
}

// WithApiVersion sets the api version
func WithApiVersion(apiVersion string) WhatsappBusinessOption {
	return func(wb *WhatsappBusiness) {
		wb.ApiVersion = apiVersion
	}
}

// WithSecretKey sets the secret key
func WithSecretKey(secretKey string) WhatsappBusinessOption {
	return func(wb *WhatsappBusiness) {
		wb.SecretKey = secretKey
	}
}

// WithConfig sets the config
func WithConfig(accessToken string, phoneNumberId string, businessAccountId string) WhatsappBusinessOption {
	return func(wb *WhatsappBusiness) {
		wb.AccessToken = accessToken
		wb.PhoneNumberId = phoneNumberId
		wb.BusinessAccountId = businessAccountId
	}
}

// WithRecipientPhoneNumber sets the recipient phone number
func WithRecipientPhoneNumber(recipientPhoneNumber string) WhatsappBusinessOption {
	return func(wb *WhatsappBusiness) {
		wb.RecipientPhoneNumber = recipientPhoneNumber
	}
}

// WithVerifySignature sets the verify signature
func WithVerifySignature(verifySignature bool) WhatsappBusinessOption {
	return func(wb *WhatsappBusiness) {
		wb.verifySignature = verifySignature
	}
}

type SendTextMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	Message     string `json:"message"`
}

type SendImageMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	ImageUrl    string `json:"image_url"`
	Caption     string `json:"caption,omitempty"`
}

type SendVideoMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	VideoUrl    string `json:"video_url"`
	Caption     string `json:"caption,omitempty"`
}

type SendAudioMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	AudioUrl    string `json:"audio_url"`
}

type SendDocumentMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	DocumentUrl string `json:"document_url"`
	Caption     string `json:"caption,omitempty"`
	Filename    string `json:"filename,omitempty"`
}

type SendLocationMessageRequest struct {
	PhoneNumber string  `json:"phone_number"`
	Latitude    float64 `json:"latitude"`
	Longitude   float64 `json:"longitude"`
	Name        string  `json:"name,omitempty"`
	Address     string  `json:"address,omitempty"`
}

type SendContactMessageRequest struct {
	PhoneNumber string        `json:"phone_number"`
	Contacts    []ContactInfo `json:"contacts"`
}

type ContactInfo struct {
	Name      ContactName  `json:"name"`
	Phones    []Phone      `json:"phones,omitempty"`
	Emails    []Email      `json:"emails,omitempty"`
	Org       Organization `json:"org"`
	Addresses []Address    `json:"addresses,omitempty"`
	Websites  []Website    `json:"websites,omitempty"`
	Birthday  string       `json:"birthday,omitempty"`
}

type ContactName struct {
	FormattedName string `json:"formatted_name"`
	FirstName     string `json:"first_name,omitempty"`
	LastName      string `json:"last_name,omitempty"`
	MiddleName    string `json:"middle_name,omitempty"`
	Suffix        string `json:"suffix,omitempty"`
	Prefix        string `json:"prefix,omitempty"`
}

type Phone struct {
	PhoneNumber string `json:"phone"`
	Type        string `json:"type,omitempty"`
	WaId        string `json:"wa_id,omitempty"`
}

type Email struct {
	Email string `json:"email"`
	Type  string `json:"type,omitempty"`
}

type Organization struct {
	Company    string `json:"company"`
	Department string `json:"department,omitempty"`
	Title      string `json:"title,omitempty"`
}

type Address struct {
	Street      string `json:"street,omitempty"`
	City        string `json:"city,omitempty"`
	State       string `json:"state,omitempty"`
	Zip         string `json:"zip,omitempty"`
	Country     string `json:"country,omitempty"`
	CountryCode string `json:"country_code,omitempty"`
	Type        string `json:"type,omitempty"`
}

type Website struct {
	URL  string `json:"url"`
	Type string `json:"type,omitempty"`
}

type SendTemplateMessageRequest struct {
	PhoneNumber string         `json:"phone_number"`
	Template    TemplateObject `json:"template"`
}

type TemplateObject struct {
	Name       string              `json:"name"`
	Language   LanguageObject      `json:"language"`
	Components []TemplateComponent `json:"components,omitempty"`
}

type LanguageObject struct {
	Code string `json:"code"`
}

type TemplateComponent struct {
	Type       string              `json:"type"`
	SubType    string              `json:"subtype,omitempty"`
	Index      string              `json:"index,omitempty"`
	Parameters []TemplateParameter `json:"parameters,omitempty"`
}

type TemplateParameter struct {
	Type     string `json:"type"`
	Text     string `json:"text,omitempty"`
	Image    string `json:"image,omitempty"`
	Video    string `json:"video,omitempty"`
	Document string `json:"document,omitempty"`
}

type SendInteractiveMessageRequest struct {
	PhoneNumber string            `json:"phone_number"`
	Type        string            `json:"type"` // Possible values: button, list, product, product_list
	Interactive InteractiveObject `json:"interactive"`
}

type InteractiveObject struct {
	Header *InteractiveHeader `json:"header,omitempty"`
	Body   InteractiveBody    `json:"body"`
	Footer *InteractiveFooter `json:"footer,omitempty"`
	Action InteractiveAction  `json:"action"`
}

type InteractiveHeader struct {
	Type  string           `json:"type"` // Possible values: text, image, video, document
	Text  string           `json:"text,omitempty"`
	Media InteractiveMedia `json:"media"`
}

type InteractiveMedia struct {
	Link     string `json:"link,omitempty"`
	Provider string `json:"provider,omitempty"`
}

type InteractiveBody struct {
	Text string `json:"text"`
}

type InteractiveFooter struct {
	Text string `json:"text"`
}

type InteractiveAction struct {
	Buttons      []InteractiveButton  `json:"buttons,omitempty"`       // For button type
	Sections     []InteractiveSection `json:"sections,omitempty"`      // For list type
	CatalogID    string               `json:"catalog_id,omitempty"`    // For product_list type
	ProductItems []ProductItem        `json:"product_items,omitempty"` // For product_list type
}

type InteractiveButton struct {
	Type  string       `json:"type"` // Possible values: reply, url
	Reply *ButtonReply `json:"reply,omitempty"`
	URL   string       `json:"url,omitempty"`
}

type ButtonReply struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

type InteractiveSection struct {
	Title string           `json:"title,omitempty"`
	Rows  []InteractiveRow `json:"rows"`
}

type InteractiveRow struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
}

type ProductItem struct {
	ProductID string `json:"product_id"`
}

type SendListMessageRequest struct {
	PhoneNumber string      `json:"phone_number"`
	Header      *ListHeader `json:"header,omitempty"`
	Body        ListBody    `json:"body"`
	Footer      *ListFooter `json:"footer,omitempty"`
	Action      ListAction  `json:"action"`
}

type ListHeader struct {
	Type string `json:"type"` // Currently only "text" is supported
	Text string `json:"text"`
}

type ListBody struct {
	Text string `json:"text"`
}

type ListFooter struct {
	Text string `json:"text"`
}

type ListAction struct {
	Button   string        `json:"button"`
	Sections []ListSection `json:"sections"`
}

type ListSection struct {
	Title string    `json:"title,omitempty"`
	Rows  []ListRow `json:"rows"`
}

type ListRow struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
}

type SendCarouselMessageRequest struct {
	PhoneNumber        string   `json:"phone_number"`
	Body               string   `json:"body"`
	CatalogID          string   `json:"catalog_id"`
	ProductRetailerIDs []string `json:"product_retailer_ids"`
}

type SendButtonMessageRequest struct {
	PhoneNumber string        `json:"phone_number"`
	Header      *ButtonHeader `json:"header,omitempty"`
	Body        ButtonBody    `json:"body"`
	Footer      *ButtonFooter `json:"footer,omitempty"`
	Action      ButtonAction  `json:"action"`
}

type ButtonHeader struct {
	Type  string           `json:"type"` // Possible values: text, image, video, document
	Text  string           `json:"text,omitempty"`
	Media InteractiveMedia `json:"media"`
}

type ButtonBody struct {
	Text string `json:"text"`
}

type ButtonFooter struct {
	Text string `json:"text"`
}

type ButtonAction struct {
	Buttons []ButtonDetail `json:"buttons"`
}

type ButtonDetail struct {
	Type        string       `json:"type"` // Possible values: reply, url, call
	Reply       *ButtonReply `json:"reply,omitempty"`
	URL         string       `json:"url,omitempty"`
	PhoneNumber string       `json:"phone_number,omitempty"`
}

type SendQuickReplyMessageRequest struct {
	PhoneNumber string           `json:"phone_number"`
	Body        QuickReplyBody   `json:"body"`
	Action      QuickReplyAction `json:"action"`
}

type QuickReplyBody struct {
	Text string `json:"text"`
}

type QuickReplyAction struct {
	Buttons []QuickReplyButton `json:"buttons"`
}

type QuickReplyButton struct {
	Type  string            `json:"type"` // Always "reply"
	Reply QuickReplyPayload `json:"reply"`
}

type QuickReplyPayload struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

type SendStickerMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	StickerId   string `json:"sticker_id,omitempty"` // Either sticker_id or link is required
	StickerLink string `json:"link,omitempty"`
}

type SendPollMessageRequest struct {
	PhoneNumber string   `json:"phone_number"`
	Name        string   `json:"name"`
	Options     []string `json:"options"`
}

type SendSurveyMessageRequest struct {
	PhoneNumber string `json:"phone_number"`
	// Survey messages are typically handled through interactive messages or templates
	// Consider using SendInteractiveMessage or SendTemplateMessage for survey functionality
}

const messageAPIEndpoint = "https://graph.facebook.com/%s/%s/messages"

func (wb *WhatsappBusiness) sendMessage(ctx context.Context, payload any) error {
	apiURL := fmt.Sprintf(messageAPIEndpoint, wb.ApiVersion, wb.PhoneNumberId)

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, "POST", apiURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", wb.AccessToken))
	req.Header.Set("Content-Type", "application/json")

	resp, err := wb.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer func(Body io.ReadCloser) {
		err := Body.Close()
		if err != nil {
			fmt.Println("Error closing response body:", err)
		}
	}(resp.Body)

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		buf := new(bytes.Buffer)
		_, _ = buf.ReadFrom(resp.Body)
		errStr := buf.String()
		return fmt.Errorf("API request failed with status code: %d, response: %s", resp.StatusCode, errStr)
	}

	return nil
}

func (wb *WhatsappBusiness) SendTextMessage(ctx context.Context, req SendTextMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "text",
		"text": map[string]string{
			"body": req.Message,
		},
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendImageMessage(ctx context.Context, req SendImageMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "image",
		"image": map[string]string{
			"link": req.ImageUrl,
		},
	}
	if req.Caption != "" {
		payload["image"].(map[string]string)["caption"] = req.Caption
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendVideoMessage(ctx context.Context, req SendVideoMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "video",
		"video": map[string]string{
			"link": req.VideoUrl,
		},
	}
	if req.Caption != "" {
		payload["video"].(map[string]string)["caption"] = req.Caption
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendAudioMessage(ctx context.Context, req SendAudioMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "audio",
		"audio": map[string]string{
			"link": req.AudioUrl,
		},
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendDocumentMessage(ctx context.Context, req SendDocumentMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "document",
		"document": map[string]string{
			"link": req.DocumentUrl,
		},
	}
	if req.Caption != "" {
		payload["document"].(map[string]string)["caption"] = req.Caption
	}
	if req.Filename != "" {
		payload["document"].(map[string]string)["filename"] = req.Filename
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendLocationMessage(ctx context.Context, req SendLocationMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "location",
		"location": map[string]any{
			"latitude":  req.Latitude,
			"longitude": req.Longitude,
		},
	}
	if req.Name != "" {
		payload["location"].(map[string]any)["name"] = req.Name
	}
	if req.Address != "" {
		payload["location"].(map[string]any)["address"] = req.Address
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendContactMessage(ctx context.Context, req SendContactMessageRequest) error {
	if len(req.Contacts) == 0 {
		return fmt.Errorf("at least one contact is required")
	}
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "contacts",
		"contacts":          req.Contacts,
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendTemplateMessage(ctx context.Context, req SendTemplateMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "template",
		"template": map[string]any{
			"name":     req.Template.Name,
			"language": req.Template.Language,
		},
	}
	if len(req.Template.Components) > 0 {
		payload["template"].(map[string]any)["components"] = req.Template.Components
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendInteractiveMessage(ctx context.Context, req SendInteractiveMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "interactive",
		"interactive":       req.Interactive,
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendListMessage(ctx context.Context, req SendListMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "list",
		"list": map[string]any{
			"body":   req.Body,
			"action": req.Action,
		},
	}
	if req.Header != nil {
		payload["list"].(map[string]any)["header"] = req.Header
	}
	if req.Footer != nil {
		payload["list"].(map[string]any)["footer"] = req.Footer
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendCarouselMessage(ctx context.Context, req SendCarouselMessageRequest) error {
	if len(req.ProductRetailerIDs) < 2 || len(req.ProductRetailerIDs) > 10 {
		return fmt.Errorf("must provide between 2 and 10 product retailer IDs")
	}
	if req.Body == "" {
		return fmt.Errorf("body text is required")
	}
	if req.CatalogID == "" {
		return fmt.Errorf("catalog ID is required")
	}

	cards := []map[string]any{}
	for i, productID := range req.ProductRetailerIDs {
		cards = append(cards, map[string]any{
			"card_index": i,
			"type":       "product",
			"action": map[string]string{
				"product_retailer_id": productID,
				"catalog_id":          req.CatalogID,
			},
		})
	}

	interactive := map[string]any{
		"type": "carousel",
		"body": map[string]string{
			"text": req.Body,
		},
		"action": map[string]any{
			"cards": cards,
		},
	}

	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "interactive",
		"interactive":       interactive,
	}

	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendButtonMessage(ctx context.Context, req SendButtonMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "button",
		"button": map[string]any{
			"body":   req.Body,
			"action": req.Action,
		},
	}
	if req.Header != nil {
		payload["button"].(map[string]any)["header"] = req.Header
	}
	if req.Footer != nil {
		payload["button"].(map[string]any)["footer"] = req.Footer
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendQuickReplyMessage(ctx context.Context, req SendQuickReplyMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "interactive",
		"interactive": map[string]any{
			"type": "button",
			"body": req.Body,
			"action": map[string]any{
				"buttons": req.Action.Buttons,
			},
		},
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendStickerMessage(ctx context.Context, req SendStickerMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "sticker",
	}
	if req.StickerId != "" {
		payload["sticker"] = map[string]string{"id": req.StickerId}
	} else if req.StickerLink != "" {
		payload["sticker"] = map[string]string{"link": req.StickerLink}
	} else {
		return fmt.Errorf("either sticker_id or sticker link is required")
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendPollMessage(ctx context.Context, req SendPollMessageRequest) error {
	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                req.PhoneNumber,
		"type":              "poll",
		"poll": map[string]any{
			"name":    req.Name,
			"options": req.Options,
		},
	}
	return wb.sendMessage(ctx, payload)
}

func (wb *WhatsappBusiness) SendSurveyMessage(ctx context.Context, req SendSurveyMessageRequest) error {
	// Survey messages can be implemented using interactive messages or templates.
	// This is a placeholder and suggests using other message types.
	return fmt.Errorf("survey message functionality should be implemented using interactive messages or templates")
}

// WhatsappWebhookEntry represents an entry in the webhook payload.
type WhatsappWebhookEntry struct {
	ID      string                  `json:"id"`
	Changes []WhatsappWebhookChange `json:"changes"`
}

// WhatsappWebhookChange represents a change in the webhook payload.
type WhatsappWebhookChange struct {
	Value WhatsappWebhookValue `json:"value"`
	Field string               `json:"field"`
}

// WhatsappWebhookValue represents the value of a change.
type WhatsappWebhookValue struct {
	MessagingProduct string                         `json:"messaging_product"`
	Metadata         WhatsappWebhookMetadata        `json:"metadata"`
	Contacts         []WhatsappWebhookContact       `json:"contacts,omitempty"`
	Messages         []WhatsappWebhookMessage       `json:"messages,omitempty"`
	Statuses         []WhatsappWebhookMessageStatus `json:"statuses,omitempty"`
}

// WhatsappWebhookMetadata represents metadata about the webhook event.
type WhatsappWebhookMetadata struct {
	DisplayPhoneNumber string `json:"display_phone_number"`
	PhoneNumberID      string `json:"phone_number_id"`
}

// WhatsappWebhookContact represents a contact in the webhook payload.
type WhatsappWebhookContact struct {
	Profile WhatsappWebhookProfile `json:"profile"`
	WaID    string                 `json:"wa_id"`
}

// WhatsappWebhookProfile represents the profile of a contact.
type WhatsappWebhookProfile struct {
	Name string `json:"name"`
}

// WhatsappWebhookMessage represents a message in the webhook payload.
type WhatsappWebhookMessage struct {
	From        string                         `json:"from"`
	ID          string                         `json:"id"`
	Timestamp   string                         `json:"timestamp"`
	Type        string                         `json:"type"`
	Text        *WhatsappWebhookTextMessage    `json:"text,omitempty"`
	Image       *WhatsappWebhookMediaObject    `json:"image,omitempty"`
	Video       *WhatsappWebhookMediaObject    `json:"video,omitempty"`
	Audio       *WhatsappWebhookMediaObject    `json:"audio,omitempty"`
	Document    *WhatsappWebhookMediaObject    `json:"document,omitempty"`
	Location    *WhatsappWebhookLocationObject `json:"location,omitempty"`
	Contacts    []WhatsappWebhookContactObject `json:"contacts,omitempty"`
	Interactive *WhatsappWebhookInteractive    `json:"interactive,omitempty"`
	Sticker     *WhatsappWebhookMediaObject    `json:"sticker,omitempty"`
	Button      *WhatsappWebhookButtonReply    `json:"button,omitempty"`
	Context     *WhatsappWebhookContext        `json:"context,omitempty"`
}

// WhatsappWebhookContext represents the context of a message (e.g., for replies).
type WhatsappWebhookContext struct {
	From     string                   `json:"from"`
	ID       string                   `json:"id"`
	Referral *WhatsappWebhookReferral `json:"referral,omitempty"`
}

// WhatsappWebhookReferral represents referral information.
type WhatsappWebhookReferral struct {
	SourceID   string `json:"source_id"`
	SourceType string `json:"source_type"`
	SourceName string `json:"source_name"`
}

// WhatsappWebhookButtonReply represents a button reply in an interactive message.
type WhatsappWebhookButtonReply struct {
	Payload string `json:"payload"`
	Text    string `json:"text"`
}

// WhatsappWebhookInteractive represents an interactive message.
type WhatsappWebhookInteractive struct {
	Type        string                                 `json:"type"`
	ButtonReply *WhatsappWebhookInteractiveButtonReply `json:"button_reply,omitempty"`
	ListReply   *WhatsappWebhookInteractiveListReply   `json:"list_reply,omitempty"`
}

// WhatsappWebhookInteractiveButtonReply represents a button reply in an interactive message.
type WhatsappWebhookInteractiveButtonReply struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

// WhatsappWebhookInteractiveListReply represents a list reply in an interactive message.
type WhatsappWebhookInteractiveListReply struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
}

// WhatsappWebhookTextMessage represents a text message.
type WhatsappWebhookTextMessage struct {
	Body string `json:"body"`
}

// WhatsappWebhookMediaObject represents a media object (image, video, audio, document, sticker).
type WhatsappWebhookMediaObject struct {
	MimeType string `json:"mime_type"`
	Sha256   string `json:"sha256"`
	ID       string `json:"id"`
	Link     string `json:"link,omitempty"` // Present for outbound media
}

// WhatsappWebhookLocationObject represents a location message.
type WhatsappWebhookLocationObject struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Name      string  `json:"name,omitempty"`
	Address   string  `json:"address,omitempty"`
}

// WhatsappWebhookContactObject represents a contact object within a message.
type WhatsappWebhookContactObject struct {
	Addresses []WhatsappWebhookPostalAddress    `json:"addresses,omitempty"`
	Birthday  string                            `json:"birthday,omitempty"`
	Emails    []WhatsappWebhookEmailAddress     `json:"emails,omitempty"`
	Imps      []WhatsappWebhookIm               `json:"imps,omitempty"`
	Name      WhatsappWebhookNameObject         `json:"name"`
	Org       WhatsappWebhookOrganizationObject `json:"org"`
	Phones    []WhatsappWebhookPhoneObject      `json:"phones,omitempty"`
	Urls      []WhatsappWebhookUrlObject        `json:"urls,omitempty"`
}

// WhatsappWebhookPostalAddress represents a postal address.
type WhatsappWebhookPostalAddress struct {
	Street      string `json:"street,omitempty"`
	City        string `json:"city,omitempty"`
	State       string `json:"state,omitempty"`
	Zip         string `json:"zip,omitempty"`
	Country     string `json:"country,omitempty"`
	CountryCode string `json:"country_code,omitempty"`
	Type        string `json:"type,omitempty"`
}

// WhatsappWebhookEmailAddress represents an email address.
type WhatsappWebhookEmailAddress struct {
	Email string `json:"email"`
	Type  string `json:"type,omitempty"`
}

// WhatsappWebhookIm represents an instant messaging account.
type WhatsappWebhookIm struct {
	Service string `json:"service"`
	UserID  string `json:"user_id"`
}

// WhatsappWebhookNameObject represents the name of a contact.
type WhatsappWebhookNameObject struct {
	FormattedName string `json:"formatted_name"`
	FirstName     string `json:"first_name,omitempty"`
	LastName      string `json:"last_name,omitempty"`
	MiddleName    string `json:"middle_name,omitempty"`
	Suffix        string `json:"suffix,omitempty"`
	Prefix        string `json:"prefix,omitempty"`
}

// WhatsappWebhookOrganizationObject represents the organization of a contact.
type WhatsappWebhookOrganizationObject struct {
	Company    string `json:"company"`
	Department string `json:"department,omitempty"`
	Title      string `json:"title,omitempty"`
}

// WhatsappWebhookPhoneObject represents a phone number of a contact.
type WhatsappWebhookPhoneObject struct {
	PhoneNumber string `json:"phone"`
	Type        string `json:"type,omitempty"`
	WaID        string `json:"wa_id,omitempty"`
}

// WhatsappWebhookUrlObject represents a URL of a contact.
type WhatsappWebhookUrlObject struct {
	URL  string `json:"url"`
	Type string `json:"type,omitempty"`
}

// WhatsappWebhookMessageStatus represents the status of a sent message.
type WhatsappWebhookMessageStatus struct {
	ID          string `json:"id"`
	Status      string `json:"status"`
	Timestamp   string `json:"timestamp"`
	RecipientID string `json:"recipient_id"`
}

// WhatsappWebhookPayload represents the top-level webhook payload.
type WhatsappWebhookPayload struct {
	Object string                 `json:"object"`
	Entry  []WhatsappWebhookEntry `json:"entry"`
}

// WebhookCallback handles incoming webhook callbacks from WhatsApp Business API
func (wb *WhatsappBusiness) WebhookCallback(wr http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodPost {
		wr.WriteHeader(http.StatusMethodNotAllowed)
		_, _ = wr.Write([]byte("Method not allowed"))
		return
	}

	// Read the request body to avoid issues with subsequent reads if signature validation is done later
	bodyBytes, err := io.ReadAll(req.Body)
	if err != nil {
		fmt.Println("Error reading request body:", err)
		http.Error(wr, "Bad Request", http.StatusBadRequest)
		return
	}

	// Restore the request body for subsequent decoding
	req.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))

	// Verify the request signature if enabled
	if wb.verifySignature && !wb.isRequestSignatureValid(bodyBytes, req) {
		fmt.Println("Request signature is invalid")
		http.Error(wr, "Forbidden", http.StatusForbidden)
		return
	}

	var payload WhatsappWebhookPayload
	if err := json.Unmarshal(bodyBytes, &payload); err != nil {
		fmt.Println("Error unmarshalling webhook payload:", err)
		http.Error(wr, "Bad Request", http.StatusBadRequest)
		return
	}

	if len(payload.Entry[0].Changes[0].Value.Messages) == 0 {
		fmt.Println("No messages found in the webhook payload")
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte("No messages found in the webhook payload"))
		return
	}

	fmt.Println("Received webhook payload")

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		fmt.Println("Failed to marshal payload:", err)
		http.Error(wr, "Internal Server Error", http.StatusInternalServerError)
		return
	}

	//Publish Message to Queue
	fmt.Printf("Payload %s\n", payloadBytes)
	fmt.Println("Message published to the queue")

	wr.WriteHeader(http.StatusOK)
	_, _ = wr.Write([]byte("Message received successfully"))
}

// WebhookVerify verifies the webhook middleware
func (wb *WhatsappBusiness) WebhookVerify(wr http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodGet {
		wr.WriteHeader(http.StatusMethodNotAllowed)
		_, _ = wr.Write([]byte("Method not allowed"))
		return
	}

	hubChallenge := req.URL.Query().Get("hub.challenge")
	hubMode := req.URL.Query().Get("hub.mode")
	hubVerifyToken := req.URL.Query().Get("hub.verify_token")

	if hubMode == "subscribe" && hubVerifyToken == wb.SecretKey {
		wr.WriteHeader(http.StatusOK)
		_, _ = wr.Write([]byte(hubChallenge))
		return
	}

	wr.WriteHeader(http.StatusForbidden)
	_, _ = wr.Write([]byte("Failed validation. Make sure the validation tokens match."))
}

func (wb *WhatsappBusiness) isRequestSignatureValid(body []byte, req *http.Request) bool {
	signature := req.Header.Get("X-Hub-Signature")
	if signature == "" {
		return false
	}

	const prefix = "sha256="
	if !strings.HasPrefix(signature, prefix) {
		return false
	}
	signature = signature[len(prefix):]

	mac := hmac.New(sha256.New, []byte(wb.SecretKey))
	mac.Write(body)
	expectedMAC := mac.Sum(nil)
	providedMAC, err := hex.DecodeString(signature)
	if err != nil {
		return false
	}

	return hmac.Equal(expectedMAC, providedMAC)
}
