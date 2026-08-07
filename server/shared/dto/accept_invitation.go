package dto

type AcceptInvitationRequest struct {
	Token string `json:"token" validate:"required"`
}

type AcceptInvitationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
