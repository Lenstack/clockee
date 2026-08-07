package dto

type DeclineInvitationRequest struct {
	Token string `json:"token" validate:"required"`
}

type DeclineInvitationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
