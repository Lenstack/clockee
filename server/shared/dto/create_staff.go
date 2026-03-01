package dto

import "encore.app/server/shared/entities"

type CreateStaffRequest struct {
	OrganizationId string `json:"organization_id"`
	UserId         string `json:"user_id"`
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	Bio            string `json:"bio"`
	Title          string `json:"title"`
	Role           string `json:"role"`
	IsActive       bool   `json:"is_active"`
	Timezone       string `json:"timezone"`
}
type CreateStaffResponse struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Staff   *entities.Staff `json:"staff"`
}
