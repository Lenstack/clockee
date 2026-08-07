package dto

// DeleteInventoryItemRequest soft-deletes an item (deleted_at) for the organization.
type DeleteInventoryItemRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeleteInventoryItemResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
