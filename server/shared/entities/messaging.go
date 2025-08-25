package entities

import "time"

type Messaging struct {
	Id             string `json:"id"`
	UserId         string `json:"user_id"`
	OrganizationId string `json:"organization_id"`
	Provider       string `json:"provider"`
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}

type MessagingEvent struct {
	Id string `json:"id"`
}
