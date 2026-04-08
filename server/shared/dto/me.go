package dto

import (
	"time"
)

type MeResponse struct {
	Code    int     `json:"code"`
	Message string  `json:"message"`
	User    *MeUser `json:"user"`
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
