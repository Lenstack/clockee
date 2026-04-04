package dto

import "encoding/json"

type UpdateCustomerRequest struct {
	Name              *string          `json:"name,omitempty" validate:"omitempty,max=255"`
	Email             *string          `json:"email,omitempty" validate:"omitempty,email"`
	Phone             *string          `json:"phone,omitempty"`
	Gender            *string          `json:"gender,omitempty" validate:"omitempty,oneof=male female non_binary prefer_not_to_say other"`
	DateOfBirth       *string          `json:"date_of_birth,omitempty"`
	AvatarUrl         *string          `json:"avatar_url,omitempty"`
	Segment           *string          `json:"segment,omitempty" validate:"omitempty,oneof=new returning vip at_risk churned prospect"`
	Tags              *[]string        `json:"tags,omitempty"`
	IsBlocked         *bool            `json:"is_blocked,omitempty"`
	BlockReason       *string          `json:"block_reason,omitempty"`
	PreferredLocale   *string          `json:"preferred_locale,omitempty"`
	PreferredTimezone *string          `json:"preferred_timezone,omitempty"`
	Source            *string          `json:"source,omitempty"`
	ReferralCode      *string          `json:"referral_code,omitempty"`
	ReferredById      *string          `json:"referred_by_id,omitempty" validate:"omitempty,uuid"`
	StripeCustomerId  *string          `json:"stripe_customer_id,omitempty"`
	CustomFields      *json.RawMessage `json:"custom_fields,omitempty"`
	Address           *json.RawMessage `json:"address,omitempty"`
	Metadata          *json.RawMessage `json:"metadata,omitempty"`
}

type UpdateCustomerResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
