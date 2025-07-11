package dto

import "encore.app/server/authentication/entities"

type GetOrganizationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Organizations []*entities.Organization `json:"organizations"`
}
