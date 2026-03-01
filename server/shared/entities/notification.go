package entities

import (
	"encoding/json"
	"time"
)

type Notification struct {
	Id             string
	UserId         string
	OrganizationId string
	Type           string
	Category       string
	Title          string
	Message        string
	Data           json.RawMessage
	Priority       int
	ReadAt         *time.Time
	SentAt         *time.Time
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	DeletedAt      *time.Time
}

type NotificationSchedule struct {
	Id            string
	AppointmentId string
	Channel       string // email, sms, whatsapp, push
	TimingMinutes int
	Subject       string
	Message       string
	ScheduledFor  time.Time
	SentAt        *time.Time
	Status        string // pending, sent, failed, cancelled
	ErrorMessage  string
	Attempts      int
	CreatedAt     *time.Time
	UpdatedAt     *time.Time
}

type IncomingNotificationEvent struct {
	Id             string
	UserId         string
	OrganizationId string
	Type           string
	Category       string
	Title          string
	Message        string
	Data           json.RawMessage
	Priority       int
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}
