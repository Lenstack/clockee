package entities

import "time"

type Invitation struct {
	ID             string     `db:"id"`
	OrganizationID string     `db:"organization_id"`
	InviterID      string     `db:"inviter_id"`
	Email          string     `db:"email"`
	Role           string     `db:"role"`
	Status         string     `db:"status"`
	TokenHash      string     `db:"token_hash"`
	ExpiresAt      *time.Time `db:"expires_at"`
	AcceptedAt     *time.Time `db:"accepted_at"`
	DeclinedAt     *time.Time `db:"declined_at"`
	Metadata       []byte     `db:"metadata"`
	CreatedAt      *time.Time `db:"created_at"`
	UpdatedAt      *time.Time `db:"updated_at"`
	DeletedAt      *time.Time `db:"deleted_at"`
}
