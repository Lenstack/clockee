package dto

import "encore.app/server/shared/entities"

type CreateCustomerRequest struct {
	OrganizationId    string  `json:"organization_id" validate:"required,uuid"`
	UserId            *string `json:"user_id,omitempty" validate:"omitempty,uuid"`
	Name              string  `json:"name" validate:"required,max=255"`
	Email             string  `json:"email" validate:"required,email"`
	Phone             *string `json:"phone,omitempty"`
	Gender            *string `json:"gender,omitempty" validate:"omitempty,oneof=male female non_binary prefer_not_to_say other"`
	DateOfBirth       *string `json:"date_of_birth,omitempty"`
	AvatarUrl         *string `json:"avatar_url,omitempty"`
	Segment           *string `json:"segment,omitempty" validate:"omitempty,oneof=new returning vip at_risk churned prospect"`
	Tags              *string `json:"tags,omitempty"`
	PreferredLocale   *string `json:"preferred_locale,omitempty"`
	PreferredTimezone *string `json:"preferred_timezone,omitempty"`
	Source            *string `json:"source,omitempty"`
	ReferralCode      *string `json:"referral_code,omitempty"`
	ReferredById      *string `json:"referred_by_id,omitempty" validate:"omitempty,uuid"`
	StripeCustomerId  *string `json:"stripe_customer_id,omitempty"`
	CustomFields      *string `json:"custom_fields,omitempty"`
	Address           *string `json:"address,omitempty"`
}

type CreateCustomerResponse struct {
	Code     int                `json:"code"`
	Message  string             `json:"message"`
	Customer *entities.Customer `json:"customer"`
}
