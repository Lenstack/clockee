package entities

import "time"

type APIKey struct {
	ID             string     `db:"id"`
	OrganizationID string     `db:"organization_id"`
	Name           string     `db:"name"`
	KeyHash        string     `db:"key_hash"`
	Prefix         string     `db:"prefix"`
	Permissions    []string   `db:"permissions"`
	LastUsedAt     *time.Time `db:"last_used_at"`
	LastUsedIP     *string    `db:"last_used_ip"`
	ExpiresAt      *time.Time `db:"expires_at"`
	IsActive       bool       `db:"is_active"`
	CreatedBy      *string    `db:"created_by"`
	CreatedAt      *time.Time `db:"created_at"`
	UpdatedAt      *time.Time `db:"updated_at"`
	DeletedAt      *time.Time `db:"deleted_at"`
}
