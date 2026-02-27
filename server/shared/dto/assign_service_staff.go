package dto

type AssignServiceStaffRequest struct {
	StaffId string `json:"staff_id"`
}

type AssignServiceStaffResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
