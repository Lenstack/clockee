package entities

import "time"

type Session struct {
	Id                   string
	UserId               string
	Token                string
	IpAddress            *string
	UserAgent            *string
	ImpersonatedBy       *string
	ActiveOrganizationId *string
	ExpiresAt            *time.Time
	CreatedAt            *time.Time
	UpdatedAt            *time.Time
}
