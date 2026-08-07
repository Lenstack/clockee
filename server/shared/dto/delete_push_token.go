package dto

type DeletePushTokenRequest struct{}

type DeletePushTokenResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
