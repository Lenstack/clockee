package entities

import (
	"encoding/json"
	"time"
)

type Service struct {
	Id                    string          `json:"id"`
	OrganizationId        string          `json:"organization_id"`
	Name                  string          `json:"name"`
	Slug                  string          `json:"slug"`
	Description           string          `json:"description,omitempty"`
	Duration              int             `json:"duration"` // minutes
	BufferBefore          int             `json:"buffer_before"`
	BufferAfter           int             `json:"buffer_after"`
	Price                 float64         `json:"price"`
	Currency              string          `json:"currency"`
	DepositAmount         float64         `json:"deposit_amount"`
	DepositType           string          `json:"deposit_type,omitempty"` // fixed, percentage
	Color                 string          `json:"color"`
	Image                 string          `json:"image,omitempty"`
	Category              string          `json:"category,omitempty"`
	IsActive              bool            `json:"is_active"`
	IsPublic              bool            `json:"is_public"`
	RequiresConfirmation  bool            `json:"requires_confirmation"`
	MaxAdvanceBookingDays int             `json:"max_advance_booking_days"`
	MinBookingNoticeHours int             `json:"min_booking_notice_hours"`
	MaxBookingsPerDay     int32           `json:"max_bookings_per_day,omitempty"`
	MaxAttendees          int             `json:"max_attendees"`
	LocationType          string          `json:"location_type,omitempty"` // physical, phone, video, custom
	LocationDetails       string          `json:"location_details,omitempty"`
	StaffPoolId           string          `json:"staff_pool_id,omitempty"`
	Metadata              json.RawMessage `json:"metadata,omitempty"`
	CreatedAt             *time.Time      `json:"created_at"`
	UpdatedAt             *time.Time      `json:"updated_at"`
}

type ServiceStaff struct {
	Id        string     `json:"id"`
	ServiceId string     `json:"service_id"`
	StaffId   string     `json:"staff_id"`
	Priority  int        `json:"priority"`
	CreatedAt *time.Time `json:"created_at"`
	UpdatedAt *time.Time `json:"updated_at"`
}
