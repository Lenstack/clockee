package entities

import (
	"encoding/json"
	"time"
)

// ── In-App Notifications ────────────────────────────────────────────────────

type Notification struct {
	Id             string          `db:"id"`
	UserId         string          `db:"user_id"`
	OrganizationId *string         `db:"organization_id"`
	Type           string          `db:"type"`
	Category       string          `db:"category"`
	Title          string          `db:"title"`
	Message        string          `db:"message"`
	Data           json.RawMessage `db:"data"`
	Priority       int             `db:"priority"`
	ReadAt         *time.Time      `db:"read_at"`
	SentAt         *time.Time      `db:"sent_at"`
	CreatedAt      *time.Time      `db:"created_at"`
	UpdatedAt      *time.Time      `db:"updated_at"`
	DeletedAt      *time.Time      `db:"deleted_at"`
}

// ── Communication Templates ─────────────────────────────────────────────────

type CommunicationTemplate struct {
	Id             string          `db:"id"`
	OrganizationId string          `db:"organization_id"`
	Name           string          `db:"name"`
	TemplateType   string          `db:"template_type"`
	Channel        string          `db:"channel"`
	Subject        *string         `db:"subject"`
	BodyHTML       *string         `db:"body_html"`
	BodyText       string          `db:"body_text"`
	Variables      json.RawMessage `db:"variables"`
	Locale         string          `db:"locale"`
	IsActive       bool            `db:"is_active"`
	IsDefault      bool            `db:"is_default"`
	Metadata       json.RawMessage `db:"metadata"`
	CreatedAt      time.Time       `db:"created_at"`
	UpdatedAt      time.Time       `db:"updated_at"`
	DeletedAt      *time.Time      `db:"deleted_at"`
}

// ── Notification Preferences ────────────────────────────────────────────────

type NotificationPreference struct {
	Id             string     `db:"id"`
	OrganizationId string     `db:"organization_id"`
	EntityType     string     `db:"entity_type"`
	EntityId       string     `db:"entity_id"`
	EventType      string     `db:"event_type"`
	Channel        string     `db:"channel"`
	TimingType     string     `db:"timing_type"`
	TimingMinutes  int        `db:"timing_minutes"`
	TemplateId     *string    `db:"template_id"`
	IsActive       bool       `db:"is_active"`
	CreatedAt      time.Time  `db:"created_at"`
	UpdatedAt      time.Time  `db:"updated_at"`
}

// ── Notification Schedules ──────────────────────────────────────────────────

type NotificationSchedule struct {
	Id               string          `db:"id"`
	OrganizationId   string          `db:"organization_id"`
	EntityType       string          `db:"entity_type"`
	EntityId         string          `db:"entity_id"`
	RecipientType    string          `db:"recipient_type"`
	RecipientId      string          `db:"recipient_id"`
	RecipientContact string          `db:"recipient_contact"`
	Channel          string          `db:"channel"`
	TemplateId       *string         `db:"template_id"`
	TimingMinutes    int             `db:"timing_minutes"`
	Subject          *string         `db:"subject"`
	Body             string          `db:"body"`
	TemplateVars     json.RawMessage `db:"template_vars"`
	ScheduledFor     time.Time       `db:"scheduled_for"`
	Status           string          `db:"status"`
	SentAt           *time.Time      `db:"sent_at"`
	ErrorMessage     *string         `db:"error_message"`
	Attempts         int             `db:"attempts"`
	MaxAttempts      int             `db:"max_attempts"`
	CreatedAt        time.Time       `db:"created_at"`
	UpdatedAt        time.Time       `db:"updated_at"`
	DeletedAt        *time.Time      `db:"deleted_at"`
}

// ── Push Device Tokens ──────────────────────────────────────────────────────

type PushDeviceToken struct {
	Id             string     `db:"id"`
	UserId         string     `db:"user_id"`
	OrganizationId *string    `db:"organization_id"`
	Platform       string     `db:"platform"`
	Provider       string     `db:"provider"`
	Token          string     `db:"token"`
	DeviceName     *string    `db:"device_name"`
	IsActive       bool       `db:"is_active"`
	LastUsedAt     *time.Time `db:"last_used_at"`
	CreatedAt      time.Time  `db:"created_at"`
	UpdatedAt      time.Time  `db:"updated_at"`
}

// ── Incoming Notification Event (legacy, kept for backward compat) ──────────

type IncomingNotificationEvent struct {
	Id             string          `db:"id"`
	UserId         string          `db:"user_id"`
	OrganizationId string          `db:"organization_id"`
	Type           string          `db:"type"`
	Category       string          `db:"category"`
	Title          string          `db:"title"`
	Message        string          `db:"message"`
	Data           json.RawMessage `db:"data"`
	Priority       int             `db:"priority"`
	CreatedAt      *time.Time      `db:"created_at"`
	UpdatedAt      *time.Time      `db:"updated_at"`
}
