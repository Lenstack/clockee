package dto

type IncrementUsageRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	MetricKey      string `json:"metric_key" validate:"required,max=100"`
	Increment      int    `json:"increment" validate:"gt=0"`
}

type IncrementUsageResponse struct {
	Code        int    `json:"code"`
	Message     string `json:"message"`
	NewValue    int    `json:"new_value"`
	PlanLimit   *int   `json:"plan_limit,omitempty"`
	IsHardLimit bool   `json:"is_hard_limit"`
	Allowed     bool   `json:"allowed"`
}
