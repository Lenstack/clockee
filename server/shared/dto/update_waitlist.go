package dto

type UpdateWaitlistRequest struct {
	Name                 string  `json:"name"`
	Description          *string `json:"description"`
	MaxSize              *int    `json:"max_size"`
	IsActive             bool    `json:"is_active"`
	AutoPromote          bool    `json:"auto_promote"`
	NotifyOnAvailability bool    `json:"notify_on_availability"`
}

type UpdateWaitlistResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
