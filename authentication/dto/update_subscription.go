package dto

type UpdateSubscriptionRequest struct {
	PlanId string `json:"plan_id" validate:"required,uuid"`
	Seats  int    `json:"seats" validate:"gte=1"`
}

type UpdateSubscriptionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
