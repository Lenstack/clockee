package events

import (
	"errors"
	"time"
)

type UsageMetric string

const (
	UsageMetricAPICall         UsageMetric = "api_call"
	UsageMetricAIToken         UsageMetric = "ai_token"
	UsageMetricMessageSent     UsageMetric = "message_sent"
	UsageMetricMessageReceived UsageMetric = "message_received"
	UsageMetricStorageBytes    UsageMetric = "storage_bytes"
)

type UsageEvent struct {
	BaseEvent
	ServiceName    string      `json:"service_name"`
	CustomerId     string      `json:"customer_id"`
	SubscriptionId string      `json:"subscription_id"`
	Metric         UsageMetric `json:"metric"`
	Quantity       int64       `json:"quantity"`
	Unit           string      `json:"unit"`
	RecordedAt     time.Time   `json:"recorded_at"`
}

func (e UsageEvent) Validate() error {
	if e.ServiceName == "" {
		return errors.New("service_name is required")
	}
	if e.CustomerId == "" {
		return errors.New("customer_id is required")
	}
	if e.SubscriptionId == "" {
		return errors.New("subscription_id is required")
	}
	if e.Metric == "" {
		return errors.New("metric is required")
	}
	if e.Quantity <= 0 {
		return errors.New("quantity must be positive")
	}
	return nil
}
