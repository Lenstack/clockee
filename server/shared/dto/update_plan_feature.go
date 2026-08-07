package dto

type UpdatePlanFeatureRequest struct {
	FeatureKey   string  `json:"feature_key" validate:"required,max=100"`
	ValueType    *string `json:"value_type,omitempty" validate:"omitempty,oneof=int boolean"`
	IntValue     *int    `json:"int_value,omitempty"`
	BoolValue    *bool   `json:"bool_value,omitempty"`
	IsHardLimit  *bool   `json:"is_hard_limit,omitempty"`
}

type UpdatePlanFeatureResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
