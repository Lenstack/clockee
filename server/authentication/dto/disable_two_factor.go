package dto

type DisableTwoFactorResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
