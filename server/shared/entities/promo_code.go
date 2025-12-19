package entities

import "time"

type PromoCode struct {
	Id                 string     `json:"id"`
	OrganizationId     string     `json:"organization_id"`
	Code               string     `json:"code"`
	DiscountType       string     `json:"discount_type"` // percentage, fixed, free
	DiscountValue      float64    `json:"discount_value"`
	MaxUses            int32      `json:"max_uses,omitempty"`
	UsedCount          int        `json:"used_count"`
	ValidFrom          *time.Time `json:"valid_from"`
	ValidUntil         *time.Time `json:"valid_until"`
	MinPurchaseAmount  float64    `json:"min_purchase_amount"`
	ApplicableServices []string   `json:"applicable_services,omitempty"`
	IsActive           bool       `json:"is_active"`
	IsPublic           bool       `json:"is_public"`
	Description        string     `json:"description,omitempty"`
	CreatedAt          *time.Time `json:"created_at"`
	UpdatedAt          *time.Time `json:"updated_at"`
}

type PromoCodeUsage struct {
	Id             string     `json:"id"`
	PromoCodeId    string     `json:"promo_code_id"`
	AppointmentId  string     `json:"appointment_id"`
	CustomerId     string     `json:"customer_id"`
	OriginalAmount float64    `json:"original_amount"`
	DiscountAmount float64    `json:"discount_amount"`
	FinalAmount    float64    `json:"final_amount"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
