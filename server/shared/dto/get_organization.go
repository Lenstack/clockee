package dto

import "encore.app/server/shared/entities"

type GetOrganizationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Organization *entities.Organization `json:"organization"`
}
