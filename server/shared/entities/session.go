package entities

import "time"

type Session struct {
	ID                    string     `json:"id"`
	UserID                string     `json:"user_id"`
	AccessTokenJTI        string     `json:"access_token_jti"`
	RefreshTokenHash      string     `json:"refresh_token_hash"`
	IpAddress             *string    `json:"ip_address"`
	UserAgent             *string    `json:"user_agent"`
	DeviceFingerprint     *string    `json:"device_fingerprint"`
	TokenFamily           *string    `json:"token_family"`
	ActiveOrganizationID  *string    `json:"active_organization_id"`
	AccessTokenExpiresAt  *time.Time `json:"access_token_expires_at"`
	RefreshTokenExpiresAt *time.Time `json:"refresh_token_expires_at"`
	CreatedAt             *time.Time `json:"created_at"`
	UpdatedAt             *time.Time `json:"updated_at"`
	DeletedAt             *time.Time `json:"deleted_at"`
}
