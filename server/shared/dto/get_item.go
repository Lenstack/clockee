package dto

// GetItemRequest fetches a single item scoped to the organization.
type GetItemRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
}

type GetItemResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	Item    *ItemResponse `json:"item"`
}
