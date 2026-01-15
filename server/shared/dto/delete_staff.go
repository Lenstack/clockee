package dto

type DeleteStaffRequest struct {
}

type DeleteStaffResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
