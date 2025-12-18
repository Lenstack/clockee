package dto

import "encore.app/server/shared/entities"

type GetAvailabilitiesRequest struct {
}

type GetAvailabilitiesResponse struct {
	Code           int32                    `json:"code"`
	Message        string                   `json:"message"`
	Availabilities []*entities.Availability `json:"availabilities"`
}
