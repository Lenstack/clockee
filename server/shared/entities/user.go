package entities

import "time"

type User struct {
	Id               string
	Name             string
	Email            string
	EmailVerified    bool
	Image            *string
	Roles            []string
	Permissions      []string
	Banned           *bool
	BanReason        *string
	BanExpires       *time.Time
	TwoFactorEnabled bool
	StripeCustomerId *string
	Timezone         string
	Locale           string
	LastLoginAt      *time.Time
	LoginCount       int
	CreatedAt        *time.Time
	UpdatedAt        *time.Time
	DeletedAt        *time.Time
}
