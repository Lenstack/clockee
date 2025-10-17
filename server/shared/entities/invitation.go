package entities

import "time"

type Invitation struct {
	Id             string
	OrganizationId string
	InviterId      string
	Email          string
	Role           string
	Status         string
	Token          string
	ExpiresAt      *time.Time
	AcceptedAt     *time.Time
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	DeletedAt      *time.Time
}
