package dto

// SendPhoneCodeRequest - Request to send phone verification SMS
type SendPhoneCodeRequest struct {
	Phone string `json:"phone" validate:"required,e164"`
}

// SendPhoneCodeResponse - Response after sending verification code
type SendPhoneCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// VerifyPhoneCodeRequest - Request to verify phone with code
type VerifyPhoneCodeRequest struct {
	Phone string `json:"phone" validate:"required,e164"`
	Code  string `json:"code" validate:"required"`
}

// VerifyPhoneCodeResponse - Response after phone verification
type VerifyPhoneCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Phone   string `json:"phone,omitempty"`
}
