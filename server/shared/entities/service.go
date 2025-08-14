package entities

import (
	"time"
)

type Service struct {
	Id             string
	OrganizationID string
	Name           string
	Description    string
	Duration       int
	Price          float64
	Active         bool
	CreatedAt      time.Time
	UpdatedAt      time.Time
}
