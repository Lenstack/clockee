package events

import (
	"time"
)

type UsageRecordedPayload struct {
	MetricKey   string    `json:"metric_key"` // matches plan_features.feature_key
	Delta       int       `json:"delta"`      // amount to add, almost always 1
	PeriodStart time.Time `json:"period_start"`
}

type PlanLimitApproachingPayload struct {
	MetricKey    string  `json:"metric_key"`
	CurrentUsage int     `json:"current_usage"`
	Limit        int     `json:"limit"`
	Percentage   float64 `json:"percentage"` // e.g. 0.80
}

type PlanLimitExceededPayload struct {
	MetricKey    string `json:"metric_key"`
	CurrentUsage int    `json:"current_usage"`
	Limit        int    `json:"limit"`
}

type UsageEvent struct {
	BaseEvent

	UsageRecorded        *UsageRecordedPayload        `json:"usage_recorded,omitempty"`
	PlanLimitApproaching *PlanLimitApproachingPayload `json:"plan_limit_approaching,omitempty"`
	PlanLimitExceeded    *PlanLimitExceededPayload    `json:"plan_limit_exceeded,omitempty"`
}
