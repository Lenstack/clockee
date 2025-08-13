package dto

type VerifyTwoFactorRequest struct {
	Code string `json:"code" validate:"required"`
}

type VerifyTwoFactorResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
