package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

// ============================================================================
// SERVICES
// ============================================================================

type GetServicesRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type ServiceResponse struct {
	Id                    string   `json:"id"`
	OrganizationId        string   `json:"organization_id"`
	CategoryId            *string  `json:"category_id,omitempty"`
	Name                  string   `json:"name"`
	Slug                  string   `json:"slug"`
	Description           *string  `json:"description,omitempty"`
	Duration              int      `json:"duration"`
	BufferBefore          int      `json:"buffer_before"`
	BufferAfter           int      `json:"buffer_after"`
	Price                 float64  `json:"price"`
	Currency              string   `json:"currency"`
	IsFree                bool     `json:"is_free"`
	DepositRequired       bool     `json:"deposit_required"`
	DepositType           *string  `json:"deposit_type,omitempty"`
	DepositAmount         *float64 `json:"deposit_amount,omitempty"`
	MaxAttendees          int      `json:"max_attendees"`
	IsGroup               bool     `json:"is_group"`
	IsVirtual             bool     `json:"is_virtual"`
	IsActive              bool     `json:"is_active"`
	IsPublic              bool     `json:"is_public"`
	ConfirmationType      string   `json:"confirmation_type"`
	MaxAdvanceBookingDays int      `json:"max_advance_booking_days"`
	MinBookingNoticeHours int      `json:"min_booking_notice_hours"`
	LocationType          *string  `json:"location_type,omitempty"`
	Color                 string   `json:"color"`
	ImageUrl              *string  `json:"image_url,omitempty"`
	Tags                  []string `json:"tags"`
}

type GetServicesResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Services   []*ServiceResponse  `json:"services"`
	Pagination shared.PageResponse `json:"pagination"`
}

type CreateServiceRequest struct {
	OrganizationId        string          `json:"organization_id" validate:"required,uuid"`
	CategoryId            *string         `json:"category_id,omitempty"`
	Name                  string          `json:"name" validate:"required,max=200"`
	Slug                  string          `json:"slug" validate:"required,max=100"`
	Description           *string         `json:"description,omitempty"`
	Duration              int             `json:"duration" validate:"required,gt=0"`
	BufferBefore          int             `json:"buffer_before"`
	BufferAfter           int             `json:"buffer_after"`
	Price                 float64         `json:"price"`
	Currency              string          `json:"currency" validate:"required"`
	IsFree                bool            `json:"is_free"`
	DepositRequired       bool            `json:"deposit_required"`
	DepositType           *string         `json:"deposit_type,omitempty"`
	DepositAmount         *float64        `json:"deposit_amount,omitempty"`
	MaxAttendees          int             `json:"max_attendees"`
	IsGroup               bool            `json:"is_group"`
	IsVirtual             bool            `json:"is_virtual"`
	IsActive              bool            `json:"is_active"`
	IsPublic              bool            `json:"is_public"`
	ConfirmationType      string          `json:"confirmation_type" validate:"required,oneof=instant manual conditional"`
	MaxAdvanceBookingDays int             `json:"max_advance_booking_days"`
	MinBookingNoticeHours int             `json:"min_booking_notice_hours"`
	LocationType          *string         `json:"location_type,omitempty"`
	Color                 string          `json:"color"`
	ImageUrl              *string         `json:"image_url,omitempty"`
	Tags                  []string        `json:"tags"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
}

type CreateServiceResponse struct {
	Code      int    `json:"code"`
	Message   string `json:"message"`
	ServiceId string `json:"service_id"`
}
