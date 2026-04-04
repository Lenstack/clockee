package dto

type UpdatePushTokenRequest struct {
	IsActive   *bool   `json:"is_active,omitempty"`
	DeviceName *string `json:"device_name,omitempty"`
}

type UpdatePushTokenResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Token   *PushTokenResponse `json:"token"`
}
