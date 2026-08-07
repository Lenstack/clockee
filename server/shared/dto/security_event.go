package dto

import "time"

// GetSecurityEventsRequest request for getting security events
type GetSecurityEventsRequest struct {
	Cursor string `json:"cursor"`
	Limit  int    `json:"limit"`
}

// GetSecurityEventsResponse response with security events
type GetSecurityEventsResponse struct {
	Code       int                  `json:"code"`
	Message    string               `json:"message"`
	Events     []*SecurityEventItem `json:"events"`
	NextCursor string               `json:"next_cursor,omitempty"`
	HasMore    bool                 `json:"has_more"`
}

// SecurityEventItem represents a security event
type SecurityEventItem struct {
	ID                string     `json:"id"`
	Type              string     `json:"type"`
	IPAddress         *string    `json:"ip_address,omitempty"`
	DeviceFingerprint *string    `json:"device_fingerprint,omitempty"`
	CreatedAt         *time.Time `json:"created_at,omitempty"`
}
