package dto

// GetLotRequest fetches a single lot scoped to the organization.
type GetLotRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
}

type GetLotResponse struct {
	Code    int          `json:"code"`
	Message string       `json:"message"`
	Lot     *LotResponse `json:"lot"`
}
