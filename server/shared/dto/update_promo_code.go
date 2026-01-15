package dto

type UpdatePromoCodeRequest struct {
}

type UpdatePromoCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
