package dto

// ChangePhoneRequest - Request to change phone number
type ChangePhoneRequest struct {
	NewPhone string `json:"new_phone" validate:"required,e164"`
	Code     string `json:"code" validate:"required"`
}

// ChangePhoneResponse - Response after phone change request
type ChangePhoneResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// VerifyPhoneChangeRequest - Request to verify phone change with token
type VerifyPhoneChangeRequest struct {
	Token string `json:"token" validate:"required"`
	Code  string `json:"code" validate:"required"`
}

// VerifyPhoneChangeResponse - Response after phone change verification
type VerifyPhoneChangeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
