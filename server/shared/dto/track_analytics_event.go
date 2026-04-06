package dto

import "encoding/json"

type TrackAnalyticsEventRequest struct {
	OrganizationId string          `json:"organization_id" validate:"required,uuid"`
	EventType      string          `json:"event_type" validate:"required,max=100"`
	EventCategory  string          `json:"event_category" validate:"required,oneof=booking payment engagement ai system social auth subscription notification integration"`
	EntityType     *string         `json:"entity_type,omitempty"`
	EntityId       *string         `json:"entity_id,omitempty"`
	ActorType      *string         `json:"actor_type,omitempty"`
	ActorId        *string         `json:"actor_id,omitempty"`
	SessionId      *string         `json:"session_id,omitempty"`
	IpAddress      *string         `json:"ip_address,omitempty"`
	UserAgent      *string         `json:"user_agent,omitempty"`
	Properties     json.RawMessage `json:"properties,omitempty"`
}

type TrackAnalyticsEventResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	EventId string `json:"event_id"`
}
