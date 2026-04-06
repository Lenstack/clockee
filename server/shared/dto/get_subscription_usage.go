package dto

type GetSubscriptionUsageRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	MetricKey      string `query:"metric_key"`
}

type UsageMetricResponse struct {
	MetricKey      string  `json:"metric_key"`
	CurrentValue   int     `json:"current_value"`
	PlanLimit      *int    `json:"plan_limit,omitempty"`
	IsHardLimit    bool    `json:"is_hard_limit"`
	UtilizationPct float64 `json:"utilization_pct"`
	PeriodStart    string  `json:"period_start"`
	PeriodEnd      string  `json:"period_end"`
}

type GetSubscriptionUsageResponse struct {
	Code    int                   `json:"code"`
	Message string                `json:"message"`
	Usage   []UsageMetricResponse `json:"usage"`
}
