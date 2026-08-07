package dto

import "encoding/json"

type CreatePlanRequest struct {
	ProductId     string          `json:"product_id" validate:"required"`
	PriceId       string          `json:"price_id" validate:"required"`
	Name          string          `json:"name" validate:"required"`
	Description   *string         `json:"description"`
	Price         float64         `json:"price" validate:"required,gte=0"`
	Currency      string          `json:"currency" validate:"required,len=3"`
	Interval      string          `json:"interval" validate:"required,oneof=day week month year"`
	IntervalCount int             `json:"interval_count" validate:"gte=1"`
	Features      json.RawMessage `json:"features" validate:"required"`
	FreeTrialDays int             `json:"free_trial_days" validate:"gte=0"`
	IsActive      bool            `json:"is_active"`
	IsPopular     bool            `json:"is_popular"`
	SortOrder     int             `json:"sort_order" validate:"gte=0"`
	Metadata      json.RawMessage `json:"metadata"`
}

type CreatePlanResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
