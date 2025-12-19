package dto

type CreateFormSubmissionRequest struct {
}

type CreateFormSubmissionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
