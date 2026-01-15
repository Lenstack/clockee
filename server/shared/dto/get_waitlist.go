package dto

import "encore.app/server/shared/entities"

type GetWaitlistRequest struct{}

type GetWaitlistResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Waitlist *entities.Waitlist `json:"waitlist"`
}
