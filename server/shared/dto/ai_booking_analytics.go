package dto

import "encore.app/server/shared"

type GetAiBookingAnalyticsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	Channel        string `query:"channel"`
	DateFrom       string `query:"date_from"`
	DateTo         string `query:"date_to"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type AiBookingAnalyticsResponse struct {
	Id                     string   `json:"id"`
	OrganizationId         string   `json:"organization_id"`
	Channel                string   `json:"channel"`
	MetricDate             string   `json:"metric_date"`
	ConversationsStarted   int      `json:"conversations_started"`
	BookingIntentsDetected int      `json:"booking_intents_detected"`
	SessionsStarted        int      `json:"sessions_started"`
	SessionsConfirmed      int      `json:"sessions_confirmed"`
	SessionsAbandoned      int      `json:"sessions_abandoned"`
	SessionsEscalated      int      `json:"sessions_escalated"`
	AvgStepsToBooking      *float64 `json:"avg_steps_to_booking,omitempty"`
	AvgSessionDurationSec  *int     `json:"avg_session_duration_sec,omitempty"`
	AvgAiConfidence        *float64 `json:"avg_ai_confidence,omitempty"`
	TotalToolCalls         int      `json:"total_tool_calls"`
	FailedToolCalls        int      `json:"failed_tool_calls"`
	CreatedAt              string   `json:"created_at"`
	UpdatedAt              string   `json:"updated_at"`
}

type GetAiBookingAnalyticsResponse struct {
	Code       int                           `json:"code"`
	Message    string                        `json:"message"`
	Analytics  []*AiBookingAnalyticsResponse `json:"analytics"`
	Pagination shared.PageResponse           `json:"pagination"`
}

type UpsertAiBookingAnalyticsRequest struct {
	OrganizationId         string   `json:"organization_id" validate:"required,uuid"`
	Channel                string   `json:"channel" validate:"required"`
	MetricDate             string   `json:"metric_date" validate:"required"`
	ConversationsStarted   *int     `json:"conversations_started"`
	BookingIntentsDetected *int     `json:"booking_intents_detected"`
	SessionsStarted        *int     `json:"sessions_started"`
	SessionsConfirmed      *int     `json:"sessions_confirmed"`
	SessionsAbandoned      *int     `json:"sessions_abandoned"`
	SessionsEscalated      *int     `json:"sessions_escalated"`
	AvgStepsToBooking      *float64 `json:"avg_steps_to_booking"`
	AvgSessionDurationSec  *int     `json:"avg_session_duration_sec"`
	AvgAiConfidence        *float64 `json:"avg_ai_confidence"`
	TotalToolCalls         *int     `json:"total_tool_calls"`
	FailedToolCalls        *int     `json:"failed_tool_calls"`
}

type UpsertAiBookingAnalyticsResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
