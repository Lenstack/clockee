package dto

// UpdateLotStatusRequest transitions a lot to a new status
// (e.g. active → recalled to block future consumption).
type UpdateLotStatusRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	Status         string `json:"status" validate:"required,oneof=active expired recalled depleted"`
}

type UpdateLotStatusResponse struct {
	Code    int          `json:"code"`
	Message string       `json:"message"`
	Lot     *LotResponse `json:"lot"`
}
