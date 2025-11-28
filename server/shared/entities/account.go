package entities

import "time"

type Account struct {
	Id                    string
	Provider              string
	ProviderId            string
	UserId                string
	IdToken               *string
	AccessToken           *string
	RefreshToken          *string
	AccessTokenExpiresAt  *time.Time
	RefreshTokenExpiresAt *time.Time
	Scope                 *string
	Password              *string
	CreatedAt             *time.Time
	UpdatedAt             *time.Time
	DeletedAt             *time.Time
}
