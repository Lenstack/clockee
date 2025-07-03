package entities

import "time"

type Session struct {
	Id                    string
	UserId                string
	AccessToken           string
	RefreshToken          string
	IpAddress             *string
	UserAgent             *string
	ImpersonatedBy        *string
	ActiveOrganizationId  *string
	AccessTokenExpiresAt  *time.Time
	RefreshTokenExpiresAt *time.Time
	CreatedAt             *time.Time
	UpdatedAt             *time.Time
}
