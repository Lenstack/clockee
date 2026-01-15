package dto

type UpdateIntegrationRequest struct {
}

type UpdateIntegrationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
