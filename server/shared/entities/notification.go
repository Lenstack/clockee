package entities

import (
	"encoding/json"
	"time"
)

type Notification struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id,omitempty"`
	Type           string          `json:"type"`
	Category       string          `json:"category"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Data           json.RawMessage `json:"data,omitempty"`
	Priority       int             `json:"priority"`
	ReadAt         *time.Time      `json:"read_at,omitempty"`
	SentAt         *time.Time      `json:"sent_at,omitempty"`
	CreatedAt      *time.Time      `json:"created_at,omitempty"`
	UpdatedAt      *time.Time      `json:"updated_at,omitempty"`
	DeletedAt      *time.Time      `json:"deleted_at,omitempty"`
}

type NotificationSchedule struct {
	Id            string     `json:"id"`
	AppointmentId string     `json:"appointment_id"`
	Channel       string     `json:"channel"` // email, sms, whatsapp, push
	TimingMinutes int        `json:"timing_minutes"`
	Subject       string     `json:"subject,omitempty"`
	Message       string     `json:"message"`
	ScheduledFor  time.Time  `json:"scheduled_for"`
	SentAt        *time.Time `json:"sent_at,omitempty"`
	Status        string     `json:"status"` // pending, sent, failed, cancelled
	ErrorMessage  string     `json:"error_message,omitempty"`
	Attempts      int        `json:"attempts"`
	CreatedAt     *time.Time `json:"created_at"`
	UpdatedAt     *time.Time `json:"updated_at"`
}

type IncomingNotificationEvent struct {
	Id             string          `json:"id"`
	UserId         string          `json:"user_id"`
	OrganizationId string          `json:"organization_id,omitempty"`
	Type           string          `json:"type"`
	Category       string          `json:"category"`
	Title          string          `json:"title"`
	Message        string          `json:"message"`
	Data           json.RawMessage `json:"data,omitempty"`
	Priority       int             `json:"priority"`
	CreatedAt      *time.Time      `json:"created_at,omitempty"`
	UpdatedAt      *time.Time      `json:"updated_at,omitempty"`
}
