package dto

type DeleteScheduleRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeleteScheduleResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
