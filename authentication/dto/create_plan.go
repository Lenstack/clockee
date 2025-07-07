package dto

import (
	"time"

	"encore.app/authentication/entities"
)

type CreatePlanRequest struct {
	Id            string            `json:"id"`
	PriceId       string            `json:"price_id"`
	Name          string            `json:"name"`
	Description   *string           `json:"description"`
	Limits        []*entities.Limit `json:"limits"`
	FreeTrialDays *int              `json:"free_trial_days"`
	CreatedAt     *time.Time        `json:"created_at"`
	UpdatedAt     *time.Time        `json:"updated_at"`
}

type CreatePlanResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Plan    *entities.Plan `json:"plan"`
}
