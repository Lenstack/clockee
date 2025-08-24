package entities

import "time"

type Member struct {
	Id             string
	OrganizationId string
	UserId         string
	Role           string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}
