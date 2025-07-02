package dto

import "encore.app/authentication/entities"

type UpdateMemberRoleRequest struct {
	Role string `json:"role"`
}

type UpdateMemberRoleResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Member  *entities.Member `json:"member"`
}
