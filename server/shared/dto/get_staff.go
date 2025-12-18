package dto

import "encore.app/server/shared/entities"

type GetStaffRequest struct {
	OrganizationId string `json:"organization_id"`
}

type GetStaffResponse struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Staff   *entities.Staff `json:"staff"`
}
