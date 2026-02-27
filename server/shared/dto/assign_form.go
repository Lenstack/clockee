package dto

type AssignFormRequest struct {
	ServiceId string `json:"service_id"`
}

type AssignFormResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
