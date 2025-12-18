package dto

type CreateStaffRequest struct {
	OrganizationId string `json:"organization_id"`
}
type CreateStaffResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
