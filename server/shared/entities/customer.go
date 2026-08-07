package entities

import (
	"encoding/json"
	"time"
)

type Customer struct {
	Id                 string          `json:"id"`
	OrganizationId     string          `json:"organization_id"`
	UserId             *string         `json:"user_id,omitempty"`
	Name               string          `json:"name"`
	Email              string          `json:"email"`
	Phone              *string         `json:"phone,omitempty"`
	Gender             *string         `json:"gender,omitempty"`
	DateOfBirth        *time.Time      `json:"date_of_birth,omitempty"`
	AvatarUrl          *string         `json:"avatar_url,omitempty"`
	Segment            string          `json:"segment"`
	Tags               []string        `json:"tags"`
	IsBlocked          bool            `json:"is_blocked"`
	BlockReason        *string         `json:"block_reason,omitempty"`
	PreferredLocale    string          `json:"preferred_locale"`
	PreferredTimezone  *string         `json:"preferred_timezone,omitempty"`
	Source             *string         `json:"source,omitempty"`
	ReferralCode       *string         `json:"referral_code,omitempty"`
	ReferredById       *string         `json:"referred_by_id,omitempty"`
	StripeCustomerId   *string         `json:"stripe_customer_id,omitempty"`
	CustomFields       json.RawMessage `json:"custom_fields,omitempty"`
	Address            json.RawMessage `json:"address,omitempty"`
	TotalBookings      int             `json:"total_bookings"`
	TotalNoShows       int             `json:"total_no_shows"`
	TotalCancellations int             `json:"total_cancellations"`
	TotalSpent         float64         `json:"total_spent"`
	LoyaltyPoints      int             `json:"loyalty_points"`
	LastActivityAt     *time.Time      `json:"last_activity_at,omitempty"`
	Metadata           json.RawMessage `json:"metadata,omitempty"`
	DeletedAt          *time.Time      `json:"deleted_at,omitempty"`
	CreatedAt          time.Time       `json:"created_at"`
	UpdatedAt          time.Time       `json:"updated_at"`
}
