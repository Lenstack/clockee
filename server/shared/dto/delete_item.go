package dto

// DeleteItemRequest soft-deletes an item (deleted_at) for the organization.
type DeleteItemRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeleteItemResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
