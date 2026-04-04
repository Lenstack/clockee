package dto

import "time"

type RegisterPushTokenRequest struct {
	OrganizationId string  `json:"organization_id" validate:"omitempty,uuid"`
	Platform       string  `json:"platform" validate:"required,oneof=ios android web"`
	Provider       string  `json:"provider" validate:"required,oneof=fcm apns web_push"`
	Token          string  `json:"token" validate:"required"`
	DeviceName     *string `json:"device_name,omitempty"`
}

type RegisterPushTokenResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Token   *PushTokenResponse `json:"token"`
}

type PushTokenResponse struct {
	Id             string     `json:"id"`
	UserId         string     `json:"user_id"`
	OrganizationId *string    `json:"organization_id,omitempty"`
	Platform       string     `json:"platform"`
	Provider       string     `json:"provider"`
	Token          string     `json:"token"`
	DeviceName     *string    `json:"device_name,omitempty"`
	IsActive       bool       `json:"is_active"`
	LastUsedAt     *time.Time `json:"last_used_at,omitempty"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}
