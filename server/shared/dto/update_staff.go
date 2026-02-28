package dto

type UpdateStaffRequest struct {
	Name     *string `json:"name"`
	Email    *string `json:"email"`
	Phone    *string `json:"phone"`
	Bio      *string `json:"bio"`
	Title    *string `json:"title"`
	Role     *string `json:"role"`
	IsActive *bool   `json:"is_active"`
	Timezone *string `json:"timezone"`
}

type UpdateStaffResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
