package dto

import "encoding/json"

type UpdateCustomerRequest struct {
	Name         *string          `json:"name"`
	Email        *string          `json:"email"`
	Phone        *string          `json:"phone"`
	Notes        *string          `json:"notes"`
	Tags         *[]string        `json:"tags"`
	CustomFields *json.RawMessage `json:"custom_fields"`
}

type UpdateCustomerResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
