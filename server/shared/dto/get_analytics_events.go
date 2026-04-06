package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

type GetAnalyticsEventsRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	EventType      string `query:"event_type"`
	EventCategory  string `query:"event_category"`
	EntityType     string `query:"entity_type"`
	EntityId       string `query:"entity_id"`
	ActorType      string `query:"actor_type"`
	ActorId        string `query:"actor_id"`
	DateFrom       string `query:"date_from"`
	DateTo         string `query:"date_to"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type AnalyticsEventResponse struct {
	Id             string          `json:"id"`
	OrganizationId string          `json:"organization_id"`
	EventType      string          `json:"event_type"`
	EventCategory  string          `json:"event_category"`
	EntityType     *string         `json:"entity_type,omitempty"`
	EntityId       *string         `json:"entity_id,omitempty"`
	ActorType      *string         `json:"actor_type,omitempty"`
	ActorId        *string         `json:"actor_id,omitempty"`
	SessionId      *string         `json:"session_id,omitempty"`
	IpAddress      *string         `json:"ip_address,omitempty"`
	UserAgent      *string         `json:"user_agent,omitempty"`
	Properties     json.RawMessage `json:"properties,omitempty"`
	CreatedAt      string          `json:"created_at"`
}

type GetAnalyticsEventsResponse struct {
	Code       int                       `json:"code"`
	Message    string                    `json:"message"`
	Events     []*AnalyticsEventResponse `json:"events"`
	Pagination shared.PageResponse       `json:"pagination"`
}
