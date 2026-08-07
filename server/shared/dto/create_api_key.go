package dto

// CreateAPIKeyRequest - request to create an API key
type CreateAPIKeyRequest struct {
	Name        string   `json:"name" validate:"required"`
	Permissions []string `json:"permissions"`
	ExpiresAt   *string  `json:"expires_at,omitempty"`
}

// CreateAPIKeyResponse - response with the created API key (key shown only once)
type CreateAPIKeyResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Key     string `json:"key"` // Only shown once!
	Name    string `json:"name"`
	Prefix  string `json:"prefix"`
}
