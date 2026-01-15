package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetFormSubmissionsRequest struct {
	shared.PageRequest
}

type GetFormSubmissionsResponse struct {
	Code            int                        `json:"code"`
	Message         string                     `json:"message"`
	FormSubmissions []*entities.FormSubmission `json:"form_submissions"`
	shared.PageResponse
}
