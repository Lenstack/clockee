package dto

type CreateFormSubmissionRequest struct {
	FormId     string  `json:"form_id"`
	CustomerId *string `json:"customer_id"`
	Responses  *string `json:"responses"`
}

type CreateFormSubmissionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
