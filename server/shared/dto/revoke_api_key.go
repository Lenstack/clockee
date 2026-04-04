package dto

// RevokeAPIKeyRequest - request to revoke an API key (ID comes from path)
type RevokeAPIKeyRequest struct {
}

// RevokeAPIKeyResponse - response for revoking an API key
type RevokeAPIKeyResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
