package dto

import "encore.app/server/shared/entities"

type CreateWaitlistRequest struct {
}

type CreateWaitlistResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Waitlist *entities.Waitlist `json:"waitlist"`
}
