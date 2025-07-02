package dto

import "encore.app/authentication/entities"

type GetOrganizationResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Organization *entities.Organization `json:"organization"`
}
