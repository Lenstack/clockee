package dto

type UpdateStaffPoolRequest struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
	Algorithm   *string `json:"algorithm"`
	IsActive    bool    `json:"is_active"`
}

type UpdateStaffPoolResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
