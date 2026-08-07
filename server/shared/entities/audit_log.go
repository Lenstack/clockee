package entities

import "time"

type AuditLog struct {
	ID             string     `db:"id"`
	OrganizationID *string    `db:"organization_id"`
	UserID         *string    `db:"user_id"`
	Action         string     `db:"action"`
	EntityType     string     `db:"entity_type"`
	EntityID       string     `db:"entity_id"`
	OldData        []byte     `db:"old_data"`
	NewData        []byte     `db:"new_data"`
	Changes        []byte     `db:"changes"`
	IpAddress      *string    `db:"ip_address"`
	UserAgent      *string    `db:"user_agent"`
	CreatedAt      *time.Time `db:"created_at"`
}
