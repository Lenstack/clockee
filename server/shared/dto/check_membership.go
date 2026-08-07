package dto

type CheckMembershipRequest struct {
	UserId       string   `json:"user_id" validate:"required,uuid"`
	AllowedRoles []string `json:"allowed_roles"`
}
type CheckMembershipResponse struct {
	Code     int    `json:"code"`
	Message  string `json:"message"`
	IsMember bool   `json:"is_member"`
	Role     string `json:"role,omitempty"`
}
