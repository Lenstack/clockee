package dto

type GetStaffListRequest struct {
}

type GetStaffListResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
