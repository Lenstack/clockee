package dto

// UpdateInventoryLotStatusRequest transitions a lot to a new status
// (e.g. active → recalled to block future consumption).
type UpdateInventoryLotStatusRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	Status         string `json:"status" validate:"required,oneof=active expired recalled depleted"`
}

type UpdateInventoryLotStatusResponse struct {
	Code    int                   `json:"code"`
	Message string                `json:"message"`
	Lot     *InventoryLotResponse `json:"lot"`
}
