package dto

type SyncIntegrationRequest struct {
}

type SyncIntegrationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
