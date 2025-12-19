package dto

type CreateFormRequest struct {
}

type CreateFormResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
