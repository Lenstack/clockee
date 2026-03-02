package dto

type ValidatePromoCodeRequest struct {
}

type ValidatePromoCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
