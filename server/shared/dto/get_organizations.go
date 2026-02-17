package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetOrganizationsRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

type GetOrganizationsResponse struct {
	Code          int                      `json:"code"`
	Message       string                   `json:"message"`
	Organizations []*entities.Organization `json:"organizations"`
	Pagination    shared.PageResponse      `json:"pagination"`
}
