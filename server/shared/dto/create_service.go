package dto

import (
	"encoding/json"

	"encore.app/server/shared/entities"
)

type CreateServiceRequest struct {
	OrganizationId        string          `json:"organization_id"`
	Name                  string          `json:"name"`
	Slug                  string          `json:"slug"`
	Description           string          `json:"description,omitempty"`
	Duration              int             `json:"duration"`
	BufferBefore          int             `json:"buffer_before,omitempty"`
	BufferAfter           int             `json:"buffer_after,omitempty"`
	Price                 float64         `json:"price,omitempty"`
	Currency              string          `json:"currency,omitempty"`
	DepositAmount         float64         `json:"deposit_amount,omitempty"`
	DepositType           string          `json:"deposit_type,omitempty"`
	Color                 string          `json:"color,omitempty"`
	Image                 string          `json:"image,omitempty"`
	Category              string          `json:"category,omitempty"`
	IsActive              bool            `json:"is_active"`
	IsPublic              bool            `json:"is_public"`
	RequiresConfirmation  bool            `json:"requires_confirmation,omitempty"`
	MaxAdvanceBookingDays int             `json:"max_advance_booking_days,omitempty"`
	MinBookingNoticeHours int             `json:"min_booking_notice_hours,omitempty"`
	MaxBookingsPerDay     int             `json:"max_bookings_per_day,omitempty"`
	MaxAttendees          int             `json:"max_attendees,omitempty"`
	LocationType          string          `json:"location_type,omitempty"`
	LocationDetails       string          `json:"location_details,omitempty"`
	StaffPoolId           string          `json:"staff_pool_id,omitempty"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
}

type CreateServiceResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Service *entities.Service `json:"service"`
}
