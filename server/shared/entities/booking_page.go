package entities

import (
	"encoding/json"
	"time"
)

type BookingPage struct {
	Id              string          `json:"id"`
	OrganizationId  string          `json:"organization_id"`
	StaffId         string          `json:"staff_id,omitempty"`
	StaffPoolId     string          `json:"staff_pool_id,omitempty"`
	Name            string          `json:"name"`
	Slug            string          `json:"slug"`
	Description     string          `json:"description,omitempty"`
	WelcomeMessage  string          `json:"welcome_message,omitempty"`
	ThankYouMessage string          `json:"thank_you_message,omitempty"`
	IsActive        bool            `json:"is_active"`
	IsPublic        bool            `json:"is_public"`
	RequiresLogin   bool            `json:"requires_login"`
	CustomBranding  json.RawMessage `json:"custom_branding,omitempty"`
	SeoSettings     json.RawMessage `json:"seo_settings,omitempty"`
	RedirectUrl     string          `json:"redirect_url,omitempty"`
	CreatedAt       *time.Time      `json:"created_at"`
	UpdatedAt       *time.Time      `json:"updated_at"`
}

type BookingPageService struct {
	Id            string     `json:"id"`
	BookingPageId string     `json:"booking_page_id"`
	ServiceId     string     `json:"service_id"`
	SortOrder     int        `json:"sort_order"`
	CreatedAt     *time.Time `json:"created_at"`
	UpdatedAt     *time.Time `json:"updated_at"`
}
