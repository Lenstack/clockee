package entities

import "time"

type Session struct {
	ID                    string     `db:"id"`
	UserID                string     `db:"user_id"`
	AccessTokenJTI        string     `db:"access_token_jti"`
	RefreshTokenHash      string     `db:"refresh_token_hash"`
	IpAddress             *string    `db:"ip_address"`
	UserAgent             *string    `db:"user_agent"`
	DeviceFingerprint     *string    `db:"device_fingerprint"`
	TokenFamily           *string    `db:"token_family"`
	ActiveOrganizationID  *string    `db:"active_organization_id"`
	AccessTokenExpiresAt  *time.Time `db:"access_token_expires_at"`
	RefreshTokenExpiresAt *time.Time `db:"refresh_token_expires_at"`
	CreatedAt             *time.Time `db:"created_at"`
	UpdatedAt             *time.Time `db:"updated_at"`
	DeletedAt             *time.Time `db:"deleted_at"`
}
