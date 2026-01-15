package entities

import "time"

type DailyMetrics struct {
	Id                    string     `json:"id"`
	OrganizationId        string     `json:"organization_id"`
	MetricDate            *time.Time `json:"metric_date"`
	TotalBookings         int        `json:"total_bookings"`
	CompletedBookings     int        `json:"completed_bookings"`
	CancelledBookings     int        `json:"cancelled_bookings"`
	NoShowBookings        int        `json:"no_show_bookings"`
	TotalRevenue          float64    `json:"total_revenue"`
	RefundedAmount        float64    `json:"refunded_amount"`
	NetRevenue            float64    `json:"net_revenue"`
	AiConversations       int        `json:"ai_conversations"`
	AiBookings            int        `json:"ai_bookings"`
	AiEscalations         int        `json:"ai_escalations"`
	AiAvgConfidence       float64    `json:"ai_avg_confidence"`
	NewCustomers          int        `json:"new_customers"`
	ReturningCustomers    int        `json:"returning_customers"`
	PageViews             int        `json:"page_views"`
	BookingPageVisits     int        `json:"booking_page_visits"`
	BookingConversionRate float64    `json:"booking_conversion_rate"`
	CreatedAt             *time.Time `json:"created_at"`
	UpdatedAt             *time.Time `json:"updated_at"`
}
