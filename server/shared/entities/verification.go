package entities

import "time"

type Verification struct {
	ID         string     `db:"id"`
	Identifier string     `db:"identifier"`
	Value      string     `db:"value"`
	Type       string     `db:"type"`
	Attempts   int        `db:"attempts"`
	VerifiedAt *time.Time `db:"verified_at"`
	ExpiresAt  *time.Time `db:"expires_at"`
	CreatedAt  *time.Time `db:"created_at"`
	UpdatedAt  *time.Time `db:"updated_at"`
}
