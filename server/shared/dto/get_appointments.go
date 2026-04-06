package dto

import (
	"encoding/json"
	"time"

	"encore.app/server/shared"
)

// ============================================================================
// APPOINTMENTS
// ============================================================================

type GetAppointmentsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Status         string `query:"status"`
	CustomerId     string `query:"customer_id"`
	StaffId        string `query:"staff_id"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type AppointmentResponse struct {
	Id               string  `json:"id"`
	OrganizationId   string  `json:"organization_id"`
	BookingPageId    *string `json:"booking_page_id,omitempty"`
	ServiceId        string  `json:"service_id"`
	StaffId          *string `json:"staff_id,omitempty"`
	LocationId       *string `json:"location_id,omitempty"`
	CustomerId       string  `json:"customer_id"`
	StartTime        string  `json:"start_time"`
	EndTime          string  `json:"end_time"`
	Timezone         string  `json:"timezone"`
	DurationMinutes  int     `json:"duration_minutes"`
	LocationType     *string `json:"location_type,omitempty"`
	Status           string  `json:"status"`
	Source           string  `json:"source"`
	ConfirmationCode *string `json:"confirmation_code,omitempty"`
	Price            float64 `json:"price"`
	DepositPaid      float64 `json:"deposit_paid"`
	Currency         string  `json:"currency"`
	Notes            *string `json:"notes,omitempty"`
	ConfirmedAt      *string `json:"confirmed_at,omitempty"`
	CheckedInAt      *string `json:"checked_in_at,omitempty"`
	CompletedAt      *string `json:"completed_at,omitempty"`
	CancelledAt      *string `json:"cancelled_at,omitempty"`
}

type GetAppointmentsResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Appointments []*AppointmentResponse `json:"appointments"`
	Pagination   shared.PageResponse    `json:"pagination"`
}

type CreateAppointmentRequest struct {
	OrganizationId  string          `json:"organization_id" validate:"required,uuid"`
	BookingPageId   *string         `json:"booking_page_id,omitempty"`
	ServiceId       string          `json:"service_id" validate:"required,uuid"`
	StaffId         *string         `json:"staff_id,omitempty"`
	LocationId      *string         `json:"location_id,omitempty"`
	CustomerId      string          `json:"customer_id" validate:"required,uuid"`
	StartTime       time.Time       `json:"start_time" validate:"required"`
	EndTime         time.Time       `json:"end_time" validate:"required"`
	Timezone        string          `json:"timezone" validate:"required"`
	DurationMinutes int             `json:"duration_minutes" validate:"required,gt=0"`
	LocationType    *string         `json:"location_type,omitempty"`
	Source          string          `json:"source" validate:"required,oneof=whatsapp instagram facebook_messenger telegram webchat booking_page api staff_manual import pos phone walk_in referral"`
	Price           float64         `json:"price"`
	DepositPaid     float64         `json:"deposit_paid"`
	Currency        string          `json:"currency" validate:"required"`
	Notes           *string         `json:"notes,omitempty"`
	CustomFields    json.RawMessage `json:"custom_fields,omitempty"`
	Metadata        json.RawMessage `json:"metadata,omitempty"`
}

type CreateAppointmentResponse struct {
	Code          int    `json:"code"`
	Message       string `json:"message"`
	AppointmentId string `json:"appointment_id"`
}

type GetAppointmentRequest struct {
	AppointmentId string `query:"appointment_id" validate:"required,uuid"`
}

type GetAppointmentResponse struct {
	Code        int                  `json:"code"`
	Message     string               `json:"message"`
	Appointment *AppointmentResponse `json:"appointment"`
}

type UpdateAppointmentStatusRequest struct {
	OrganizationId     string `json:"organization_id" validate:"required,uuid"`
	Status             string `json:"status" validate:"required,oneof=confirmed completed cancelled no_show"`
	CancellationReason string `json:"cancellation_reason,omitempty"`
	RefundEligible     bool   `json:"refund_eligible"`
}

type UpdateAppointmentStatusResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type UpdateAppointmentRequest struct {
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	StartTime      *time.Time      `json:"start_time,omitempty"`
	EndTime        *time.Time      `json:"end_time,omitempty"`
	StaffId        *string         `json:"staff_id,omitempty"`
	LocationId     *string         `json:"location_id,omitempty"`
	Notes          *string         `json:"notes,omitempty"`
	CustomFields   json.RawMessage `json:"custom_fields,omitempty"`
	Metadata       json.RawMessage `json:"metadata,omitempty"`
}

type UpdateAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type DeleteAppointmentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
