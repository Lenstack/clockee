package dto

type DeleteFormRequest struct {
}

type DeleteFormResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
