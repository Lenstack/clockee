package dto

type CreatePlanFeatureRequest struct {
	PlanId       string  `json:"plan_id" validate:"required,uuid"`
	FeatureKey   string  `json:"feature_key" validate:"required,max=100"`
	ValueType    string  `json:"value_type" validate:"required,oneof=int boolean"`
	IntValue     *int    `json:"int_value,omitempty"`
	BoolValue    *bool   `json:"bool_value,omitempty"`
	IsHardLimit  *bool   `json:"is_hard_limit"`
}

type CreatePlanFeatureResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
