package dto

type UpdateFormRequest struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
	Fields      *string `json:"fields"`
	IsActive    bool    `json:"is_active"`
}

type UpdateFormResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
