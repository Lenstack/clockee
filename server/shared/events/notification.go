package events

import "errors"

type NotificationType string

const (
	NotificationTypeAppointmentReminder NotificationType = "appointment_reminder"
	NotificationTypePaymentConfirmation NotificationType = "payment_confirmation"
	NotificationTypePaymentFailed       NotificationType = "payment_failed"
	NotificationTypeReviewRequest       NotificationType = "review_request"
	NotificationTypeGeneral             NotificationType = "general"
)

type NotificationContext struct {
	AppointmentId string `json:"appointment_id,omitempty"`
	PaymentId     string `json:"payment_id,omitempty"`
	ReviewId      string `json:"review_id,omitempty"`
	DeepLink      string `json:"deep_link,omitempty"`
}

type NotificationEvent struct {
	BaseEvent
	NotificationId string              `json:"notification_id"`
	CustomerId     string              `json:"customer_id"`
	Type           NotificationType    `json:"type"`
	Channels       []MessagingChannel  `json:"channels"`
	Title          string              `json:"title"`
	Body           string              `json:"body"`
	Context        NotificationContext `json:"context,omitempty"`
}

func (e NotificationEvent) Validate() error {
	if e.NotificationId == "" {
		return errors.New("notification_id is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if len(e.Channels) == 0 {
		return errors.New("at least one channel is required")
	}
	if e.Title == "" {
		return errors.New("title is required")
	}
	if e.Body == "" {
		return errors.New("body is required")
	}
	return nil
}
