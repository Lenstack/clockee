package dto

import "encore.app/server/shared/entities"

type CreateWaitlistRequest struct {
	ServiceId            *string `json:"service_id"`
	Name                 string  `json:"name"`
	Description          *string `json:"description"`
	MaxSize              *int    `json:"max_size"`
	IsActive             bool    `json:"is_active"`
	AutoPromote          bool    `json:"auto_promote"`
	NotifyOnAvailability bool    `json:"notify_on_availability"`
}

type CreateWaitlistResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Waitlist *entities.Waitlist `json:"waitlist"`
}
