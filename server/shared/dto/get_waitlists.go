package dto

import "encore.app/server/shared/entities"

type GetWaitlistsRequest struct{}

type GetWaitlistsResponse struct {
	Code      int                  `json:"code"`
	Message   string               `json:"message"`
	Waitlists []*entities.Waitlist `json:"waitlists"`
}
