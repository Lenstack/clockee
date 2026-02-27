package dto

import "encore.app/server/shared/entities"

type CreateStaffRequest struct {
	OrganizationId string `json:"organization_id"`
}
type CreateStaffResponse struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Staff   *entities.Staff `json:"staff"`
}
