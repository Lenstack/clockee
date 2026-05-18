package dto

type GetServiceCategoryResponse struct {
	Code     int                      `json:"code"`
	Message  string                   `json:"message"`
	Category *ServiceCategoryResponse `json:"category"`
}
