package dto

import "encore.app/server/authentication/entities"

type MeResponse struct {
	Code         int                    `json:"code"`
	Message      string                 `json:"message"`
	User         *entities.User         `json:"user"`
	Session      *entities.Session      `json:"session,omitempty"`
	Subscription *entities.Subscription `json:"subscription,omitempty"`
}
