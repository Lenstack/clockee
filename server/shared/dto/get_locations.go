package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// LOCATIONS
// ============================================================================

type GetLocationsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type LocationResponse struct {
	Id                    string          `json:"id"`
	OrganizationId        string          `json:"organization_id"`
	Name                  string          `json:"name"`
	Slug                  string          `json:"slug"`
	Type                  string          `json:"type"`
	Address               json.RawMessage `json:"address,omitempty"`
	City                  *string         `json:"city,omitempty"`
	State                 *string         `json:"state,omitempty"`
	Country               *string         `json:"country,omitempty"`
	PostalCode            *string         `json:"postal_code,omitempty"`
	Lat                   *float64        `json:"lat,omitempty"`
	Lng                   *float64        `json:"lng,omitempty"`
	Timezone              string          `json:"timezone"`
	Phone                 *string         `json:"phone,omitempty"`
	Email                 *string         `json:"email,omitempty"`
	IsActive              bool            `json:"is_active"`
	IsPrimary             bool            `json:"is_primary"`
	MaxConcurrentBookings *int            `json:"max_concurrent_bookings,omitempty"`
}

type GetLocationsResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Locations  []*LocationResponse `json:"locations"`
	Pagination shared.PageResponse `json:"pagination"`
}
