package dto

import "encore.app/server/authentication/entities"

type GetSessionsResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Sessions []*entities.Session `json:"sessions"`
}
