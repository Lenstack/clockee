package dto

import "encore.app/server/shared/entities"

type CreateStaffPoolRequest struct {
	OrganizationId string  `json:"organization_id"`
	Name           string  `json:"name"`
	Description    *string `json:"description"`
	Algorithm      *string `json:"algorithm"`
	IsActive       bool    `json:"is_active"`
}

type CreateStaffPoolResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	StaffPool *entities.StaffPool `json:"staff_pool"`
}
