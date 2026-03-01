package dto

type AddStaffPoolMemberRequest struct {
	StaffId string `json:"staff_id"`
}

type AddStaffPoolMemberResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
