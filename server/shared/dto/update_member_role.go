package dto

type UpdateMemberRoleRequest struct {
	Role string `json:"role" validate:"required,oneof=owner admin member"`
}

type UpdateMemberRoleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
