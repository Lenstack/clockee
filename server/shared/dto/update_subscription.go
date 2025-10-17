package dto

type UpdateSubscriptionRequest struct {
	PlanId string `json:"plan_id" validate:"omitempty"`
	Seats  int64  `json:"seats" validate:"required,gt=0"`
}

type UpdateSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
