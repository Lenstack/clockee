package dto

type UpdateOnboardingRequest struct {
	CurrentStep string `json:"current_step"`
	IsComplete  bool   `json:"is_complete"`
}

type UpdateOnboardingResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
