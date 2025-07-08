package dto

import "encore.app/authentication/entities"

type GetSubscriptionResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	Subscription *entities.Subscription `json:"subscription,omitempty"`
	Plan         *entities.Plan         `json:"plan,omitempty"`
}
