package dto

import (
	"time"
)

type MeResponse struct {
	Code    int        `json:"code"`
	Message string     `json:"message"`
	User    *MeUser    `json:"user"`
	Session *MeSession `json:"session"`
}

type MeUser struct {
	Id               string     `json:"id"`
	Name             string     `json:"name"`
	Email            string     `json:"email"`
	EmailVerified    bool       `json:"email_verified"`
	Image            *string    `json:"image,omitempty"`
	Role             string     `json:"role"`
	TwoFactorEnabled bool       `json:"two_factor_enabled"`
	Timezone         string     `json:"timezone"`
	Locale           string     `json:"locale"`
	LastLoginAt      *time.Time `json:"last_login_at,omitempty"`
	CreatedAt        *time.Time `json:"created_at"`
}

type MeSession struct {
	Id                   string     `json:"id"`
	UserId               string     `json:"user_id"`
	UserAgent            string     `json:"user_agent"`
	IpAddress            string     `json:"ip_address"`
	ActiveOrganizationId string     `json:"active_organization_id"`
	ExpiresAt            *time.Time `json:"expires_at"`
	CreatedAt            *time.Time `json:"created_at"`
	UpdatedAt            *time.Time `json:"updated_at"`
}
