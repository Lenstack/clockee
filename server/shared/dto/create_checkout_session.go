package dto

type CreateCheckoutSessionRequest struct {
	PlanId     string `json:"plan_id" validate:"required"`
	Seats      int    `json:"seats" validate:"required,gte=1"`
	SuccessURL string `json:"success_url" validate:"required"`
	CancelURL  string `json:"cancel_url" validate:"required"`
}

type CreateCheckoutSessionResponse struct {
	Code        int    `json:"code"`
	Message     string `json:"message"`
	RedirectURL string `json:"redirect_url"`
}
