package entities

import "time"

type User struct {
	Id               string
	Name             string
	Email            string
	EmailVerified    bool
	Image            *string
	Role             *string
	Banned           *bool
	BanReason        *string
	BanExpires       *time.Time
	TwoFactorEnabled *bool
	StripeCustomerId *string
	CreatedAt        *time.Time
	UpdatedAt        *time.Time
}
