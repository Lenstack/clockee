package entities

import "time"

type Plan struct {
	Id            string                 `json:"id"`
	PriceId       string                 `json:"price_id"`
	Name          string                 `json:"name"`
	Description   *string                `json:"description"`
	Limits        map[string]interface{} `json:"limits"`
	FreeTrialDays *int                   `json:"free_trial_days"`
	CreatedAt     *time.Time             `json:"created_at"`
	UpdatedAt     *time.Time             `json:"updated_at"`
}
