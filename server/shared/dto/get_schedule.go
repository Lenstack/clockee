package dto

type GetScheduleRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type GetScheduleResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Schedule *ScheduleResponse `json:"schedule"`
}
