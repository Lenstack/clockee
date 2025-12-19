package dto

type CreateIntegrationRequest struct {
}

type CreateIntegrationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
