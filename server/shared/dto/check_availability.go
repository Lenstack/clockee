package dto

import "encore.app/server/shared/entities"

type CheckAvailabilityRequest struct{}

type CheckAvailabilityResponse struct {
	Code           int                               `json:"code"`
	Message        string                            `json:"message"`
	Availabilities []*entities.Availability          `json:"availabilities"`
	Exceptions     []*entities.AvailabilityException `json:"exceptions"`
}
