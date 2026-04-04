package entities

import "time"

type Member struct {
	ID             string     `db:"id"`
	OrganizationID string     `db:"organization_id"`
	UserID         string     `db:"user_id"`
	Role           string     `db:"role"`
	Permissions    []byte     `db:"permissions"`
	InvitedBy      *string    `db:"invited_by"`
	JoinedAt       *time.Time `db:"joined_at"`
	CreatedAt      *time.Time `db:"created_at"`
	UpdatedAt      *time.Time `db:"updated_at"`
	DeletedAt      *time.Time `db:"deleted_at"`
}
