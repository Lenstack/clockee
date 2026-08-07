package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

type GetDailyMetricsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	DateFrom       string `query:"date_from"`
	DateTo         string `query:"date_to"`
	LocationId     string `query:"location_id"`
	StaffId        string `query:"staff_id"`
	ServiceId      string `query:"service_id"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type DailyMetricResponse struct {
	Id                     string   `json:"id"`
	OrganizationId         string   `json:"organization_id"`
	LocationId             *string  `json:"location_id,omitempty"`
	StaffId                *string  `json:"staff_id,omitempty"`
	ServiceId              *string  `json:"service_id,omitempty"`
	MetricDate             string   `json:"metric_date"`
	TotalBookings          int      `json:"total_bookings"`
	CompletedBookings      int      `json:"completed_bookings"`
	CancelledBookings      int      `json:"cancelled_bookings"`
	NoShowBookings         int      `json:"no_show_bookings"`
	RescheduledBookings    int      `json:"rescheduled_bookings"`
	GrossRevenue           float64  `json:"gross_revenue"`
	RefundedAmount         float64  `json:"refunded_amount"`
	NetRevenue             float64  `json:"net_revenue"`
	NewCustomers           int      `json:"new_customers"`
	ReturningCustomers     int      `json:"returning_customers"`
	BookingPageViews       int      `json:"booking_page_views"`
	BookingPageConversions int      `json:"booking_page_conversions"`
	BookingConversionRate  float64  `json:"booking_conversion_rate"`
	AiConversations        int      `json:"ai_conversations"`
	AiBookings             int      `json:"ai_bookings"`
	AiEscalations          int      `json:"ai_escalations"`
	AiAvgConfidence        *float64 `json:"ai_avg_confidence,omitempty"`
	WaitlistJoins          int      `json:"waitlist_joins"`
	WaitlistConversions    int      `json:"waitlist_conversions"`
	CreatedAt              string   `json:"created_at"`
	UpdatedAt              string   `json:"updated_at"`
}

type GetDailyMetricsResponse struct {
	Code       int                    `json:"code"`
	Message    string                 `json:"message"`
	Metrics    []*DailyMetricResponse `json:"metrics"`
	Pagination shared.PageResponse    `json:"pagination"`
}

type UpsertDailyMetricRequest struct {
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	MetricDate     string          `json:"metric_date" validate:"required"`
	LocationId     *string         `json:"location_id,omitempty"`
	StaffId        *string         `json:"staff_id,omitempty"`
	ServiceId      *string         `json:"service_id,omitempty"`
	Metrics        json.RawMessage `json:"metrics" validate:"required"`
}

type UpsertDailyMetricResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
