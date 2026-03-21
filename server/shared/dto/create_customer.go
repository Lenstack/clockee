package dto

import "encore.app/server/shared/entities"

type CreateCustomerRequest struct {
	OrganizationId string `json:"organizationId"`
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	Address        string `json:"address"`
	Notes          string `json:"notes,omitempty"` // optional
}

type CreateCustomerResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Customer *entities.Customer `json:"customer"`
}
