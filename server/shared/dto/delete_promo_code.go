package dto

type DeletePromoCodeRequest struct {
}

type DeletePromoCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
