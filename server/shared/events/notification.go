package events

import (
	"encoding/json"
	"time"
)

type NotificationChannel string

const (
	ChannelEmail    NotificationChannel = "email"
	ChannelSMS      NotificationChannel = "sms"
	ChannelWhatsApp NotificationChannel = "whatsapp"
	ChannelPush     NotificationChannel = "push"
	ChannelInApp    NotificationChannel = "in_app"
)

type NotificationRequestedPayload struct {
	NotificationID string              `json:"notification_id"`
	UserID         *string             `json:"user_id,omitempty"`
	CustomerID     *string             `json:"customer_id,omitempty"`
	Channel        NotificationChannel `json:"channel"`
	Category       string              `json:"category"` // "booking"|"payment"|"reminder"|"system"|"ai"
	TemplateKey    string              `json:"template_key"`
	TemplateData   json.RawMessage     `json:"template_data"`
	Priority       int                 `json:"priority"`                // 1=critical … 5=low
	ScheduledFor   *time.Time          `json:"scheduled_for,omitempty"` // nil = immediate
}

type NotificationSentPayload struct {
	NotificationID string              `json:"notification_id"`
	Channel        NotificationChannel `json:"channel"`
	ExternalID     string              `json:"external_id,omitempty"` // provider message ID
}

type NotificationFailedPayload struct {
	NotificationID string              `json:"notification_id"`
	Channel        NotificationChannel `json:"channel"`
	ErrorMessage   string              `json:"error_message"`
	RetryCount     int                 `json:"retry_count"`
}

type ReminderScheduledPayload struct {
	AppointmentID string    `json:"appointment_id"`
	CustomerID    string    `json:"customer_id"`
	ReminderType  string    `json:"reminder_type"` // "24h"|"1h"|"custom"
	ScheduledFor  time.Time `json:"scheduled_for"`
}

type NotificationEvent struct {
	BaseEvent

	NotificationRequested *NotificationRequestedPayload `json:"notification_requested,omitempty"`
	NotificationSent      *NotificationSentPayload      `json:"notification_sent,omitempty"`
	NotificationFailed    *NotificationFailedPayload    `json:"notification_failed,omitempty"`
	ReminderScheduled     *ReminderScheduledPayload     `json:"reminder_scheduled,omitempty"`
}
