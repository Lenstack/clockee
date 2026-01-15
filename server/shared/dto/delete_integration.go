package dto

type DeleteIntegrationRequest struct {
}

type DeleteIntegrationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
