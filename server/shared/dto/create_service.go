package dto

type CreateServiceRequest struct {
	OrganizationID string  `json:"organization_id"`
	Name           string  `json:"name"`
	Description    string  `json:"description"`
	Duration       int     `json:"duration"`
	Price          float64 `json:"price"`
}

type CreateServiceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
