package dto

// GetInventoryItemRequest fetches a single item scoped to the organization.
type GetInventoryItemRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
}

type GetInventoryItemResponse struct {
	Code    int                    `json:"code"`
	Message string                 `json:"message"`
	Item    *InventoryItemResponse `json:"item"`
}
