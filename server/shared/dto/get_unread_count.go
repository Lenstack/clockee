package dto

type GetUnreadCountResponse struct {
	Code        int   `json:"code"`
	Message     string `json:"message"`
	UnreadCount int64 `json:"unread_count"`
}
