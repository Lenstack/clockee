package entities

import (
	"time"
)

type Verification struct {
	Id         string
	Identifier string
	Value      string
	ExpiresAt  time.Time
	Attempts   int
	VerifiedAt *time.Time
	CreatedAt  *time.Time
	UpdatedAt  *time.Time
	DeletedAt  *time.Time
}
