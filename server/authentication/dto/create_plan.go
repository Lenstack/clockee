package dto

import "encore.app/server/authentication/entities"

type CreatePlanRequest struct {
	PriceId       string            `json:"price_id"`
	Name          string            `json:"name"`
	Description   *string           `json:"description"`
	Limits        []*entities.Limit `json:"limits"`
	FreeTrialDays *int              `json:"free_trial_days"`
}

type CreatePlanResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Plan    *entities.Plan `json:"plan"`
}
