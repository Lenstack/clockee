package entities

import (
	"encoding/json"
	"time"
)

type Member struct {
	Id             string
	OrganizationId string
	UserId         string
	Role           string
	Permissions    json.RawMessage
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
	DeletedAt      *time.Time
}
