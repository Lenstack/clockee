package entities

import "time"

type Session struct {
	Id                    string
	UserId                string
	AccessTokenJti        string
	RefreshTokenHash      string
	IpAddress             *string
	UserAgent             *string
	ImpersonatedBy        *string
	ActiveOrganizationId  *string
	DeviceFingerprint     *string
	TokenFamily           string
	RotationCount         int
	AccessTokenExpiresAt  *time.Time
	RefreshTokenExpiresAt *time.Time
	LastActivityAt        *time.Time
	CreatedAt             *time.Time
	UpdatedAt             *time.Time
	DeletedAt             *time.Time
}
