package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// STAFF
// ============================================================================

type GetStaffRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type StaffResponse struct {
	Id                string  `json:"id"`
	OrganizationId    string  `json:"organization_id"`
	UserId            string  `json:"user_id"`
	PrimaryLocationId *string `json:"primary_location_id,omitempty"`
	DisplayName       string  `json:"display_name"`
	Title             *string `json:"title,omitempty"`
	Bio               *string `json:"bio,omitempty"`
	AvatarUrl         *string `json:"avatar_url,omitempty"`
	Email             *string `json:"email,omitempty"`
	Phone             *string `json:"phone,omitempty"`
	Color             string  `json:"color"`
	IsActive          bool    `json:"is_active"`
	IsBookable        bool    `json:"is_bookable"`
	BookingPriority   int     `json:"booking_priority"`
	SortOrder         int     `json:"sort_order"`
}

type GetStaffResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Staff      []*StaffResponse    `json:"staff"`
	Pagination shared.PageResponse `json:"pagination"`
}

type CreateStaffRequest struct {
	OrganizationId    string          `json:"organization_id" validate:"required,uuid"`
	UserId            string          `json:"user_id" validate:"required,uuid"`
	PrimaryLocationId *string         `json:"primary_location_id,omitempty"`
	DisplayName       string          `json:"display_name" validate:"required,max=200"`
	Title             *string         `json:"title,omitempty"`
	Bio               *string         `json:"bio,omitempty"`
	AvatarUrl         *string         `json:"avatar_url,omitempty"`
	Email             *string         `json:"email,omitempty"`
	Phone             *string         `json:"phone,omitempty"`
	Color             string          `json:"color"`
	IsActive          bool            `json:"is_active"`
	IsBookable        bool            `json:"is_bookable"`
	BookingPriority   int             `json:"booking_priority"`
	SortOrder         int             `json:"sort_order"`
	Metadata          json.RawMessage `json:"metadata,omitempty"`
}

type CreateStaffResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	StaffId string `json:"staff_id"`
}
