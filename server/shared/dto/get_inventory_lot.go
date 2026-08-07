package dto

// GetInventoryLotRequest fetches a single lot scoped to the organization.
type GetInventoryLotRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
}

type GetInventoryLotResponse struct {
	Code    int                   `json:"code"`
	Message string                `json:"message"`
	Lot     *InventoryLotResponse `json:"lot"`
}
