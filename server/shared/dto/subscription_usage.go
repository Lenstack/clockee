package dto

import (
	"encore.app/server/shared"
)

type GetUsageRequest struct {
	PeriodStart *string `json:"period_start"` // ISO date
	PeriodEnd   *string `json:"period_end"`   // ISO date
}

type UsageMetric struct {
	MetricKey   string `json:"metric_key"`
	Value       int    `json:"value"`
	LimitValue  *int   `json:"limit_value"`
	IsUnlimited bool   `json:"is_unlimited"`
	PeriodStart string `json:"period_start"`
	PeriodEnd   string `json:"period_end"`
}

type GetUsageResponse struct {
	Code        int           `json:"code"`
	Message     string        `json:"message"`
	Usage       []UsageMetric `json:"usage"`
	Seats       int           `json:"seats"`
	PlanName    string        `json:"plan_name"`
	PeriodStart string        `json:"period_start"`
	PeriodEnd   string        `json:"period_end"`
	shared.PageResponse
}

type FeatureLimit struct {
	FeatureKey   string `json:"feature_key"`
	LimitValue   *int   `json:"limit_value"`
	CurrentUsage int    `json:"current_usage"`
	IsUnlimited  bool   `json:"is_unlimited"`
	IsHardLimit  bool   `json:"is_hard_limit"`
	ValueType    string `json:"value_type"`
}

type GetFeatureRequest struct {
	FeatureKey string `json:"feature_key" validate:"required"`
}

type GetFeatureResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	Feature *FeatureLimit `json:"feature"`
}

type GetSubscriptionHistoryRequest struct {
	shared.PageRequest
}

type SubscriptionChange struct {
	ID           string `json:"id"`
	ChangeType   string `json:"change_type"`
	FieldChanged string `json:"field_changed"`
	OldValue     string `json:"old_value"`
	NewValue     string `json:"new_value"`
	Reason       string `json:"reason"`
	ChangedBy    string `json:"changed_by"`
	CreatedAt    string `json:"created_at"`
}

type GetSubscriptionHistoryResponse struct {
	Code    int                  `json:"code"`
	Message string               `json:"message"`
	Changes []SubscriptionChange `json:"changes"`
	shared.PageResponse
}

// Internal type for storing feature data
type PlanFeatureInfo struct {
	FeatureKey  string `json:"feature_key"`
	ValueType   string `json:"value_type"`
	IntValue    *int   `json:"int_value"`
	BoolValue   *bool  `json:"bool_value"`
	IsHardLimit bool   `json:"is_hard_limit"`
}
