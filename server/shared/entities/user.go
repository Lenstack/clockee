package entities

import "time"

type User struct {
	ID                string     `db:"id"`
	Email             string     `db:"email"`
	EmailVerified     bool       `db:"email_verified"`
	EmailVerifiedAt   *time.Time `db:"email_verified_at"`
	Name              string     `db:"name"`
	AvatarURL         *string    `db:"avatar_url"`
	Role              string     `db:"role"`
	IsActive          bool       `db:"is_active"`
	Banned            bool       `db:"banned"`
	BanReason         *string    `db:"ban_reason"`
	BanExpiresAt      *time.Time `db:"ban_expires_at"`
	TwoFactorEnabled  bool       `db:"two_factor_enabled"`
	LockedUntil       *time.Time `db:"locked_until"`
	FailedLoginCount  int        `db:"failed_login_count"`
	LastFailedLoginAt *time.Time `db:"last_failed_login_at"`
	LastLoginAt       *time.Time `db:"last_login_at"`
	LoginCount        int        `db:"login_count"`
	Timezone          string     `db:"timezone"`
	Locale            string     `db:"locale"`
	Preferences       []byte     `db:"preferences"`
	Metadata          []byte     `db:"metadata"`
	CreatedAt         *time.Time `db:"created_at"`
	UpdatedAt         *time.Time `db:"updated_at"`
	DeletedAt         *time.Time `db:"deleted_at"`
}
