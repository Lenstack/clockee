package dto

type CreatePromoCodeRequest struct {
}

type CreatePromoCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
