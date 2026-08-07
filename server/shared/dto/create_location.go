package dto

import "encoding/json"

type CreateLocationRequest struct {
	OrganizationId        string          `json:"organization_id" validate:"required,uuid"`
	Name                  string          `json:"name" validate:"required,max=200"`
	Slug                  string          `json:"slug" validate:"required,max=100"`
	Type                  string          `json:"type" validate:"required,oneof=physical virtual hybrid mobile phone video custom"`
	Address               json.RawMessage `json:"address,omitempty"`
	City                  *string         `json:"city,omitempty"`
	State                 *string         `json:"state,omitempty"`
	Country               *string         `json:"country,omitempty"`
	PostalCode            *string         `json:"postal_code,omitempty"`
	Lat                   *float64        `json:"lat,omitempty"`
	Lng                   *float64        `json:"lng,omitempty"`
	Timezone              string          `json:"timezone" validate:"required"`
	Phone                 *string         `json:"phone,omitempty"`
	Email                 *string         `json:"email,omitempty"`
	IsActive              bool            `json:"is_active"`
	IsPrimary             bool            `json:"is_primary"`
	MaxConcurrentBookings *int            `json:"max_concurrent_bookings,omitempty"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
}

type CreateLocationResponse struct {
	Code       int    `json:"code"`
	Message    string `json:"message"`
	LocationId string `json:"location_id"`
}

type GetLocationRequest struct {
	LocationId string `query:"location_id" validate:"required,uuid"`
}

type GetLocationResponse struct {
	Code     int               `json:"code"`
	Message  string            `json:"message"`
	Location *LocationResponse `json:"location"`
}

type UpdateLocationRequest struct {
	Name                  string          `json:"name" validate:"required,max=200"`
	Slug                  string          `json:"slug" validate:"required,max=100"`
	Type                  string          `json:"type" validate:"required,oneof=physical virtual hybrid mobile phone video custom"`
	Address               json.RawMessage `json:"address,omitempty"`
	City                  *string         `json:"city,omitempty"`
	State                 *string         `json:"state,omitempty"`
	PostalCode            *string         `json:"postal_code,omitempty"`
	Lat                   *float64        `json:"lat,omitempty"`
	Lng                   *float64        `json:"lng,omitempty"`
	Timezone              string          `json:"timezone" validate:"required"`
	Phone                 *string         `json:"phone,omitempty"`
	Email                 *string         `json:"email,omitempty"`
	IsActive              bool            `json:"is_active"`
	IsPrimary             bool            `json:"is_primary"`
	MaxConcurrentBookings *int            `json:"max_concurrent_bookings,omitempty"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
}

type UpdateLocationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteLocationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
