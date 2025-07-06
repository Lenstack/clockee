package dto

type ForgetPasswordRequest struct {
	Email string `json:"email" validate:"required,email"`
}

type ForgetPasswordResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
