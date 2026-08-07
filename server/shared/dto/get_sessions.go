package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetSessionsRequest struct {
	shared.PageRequest
}

type GetSessionsResponse struct {
	Code     int                 `json:"code"`
	Message  string              `json:"message"`
	Sessions []*entities.Session `json:"sessions"`
	shared.PageResponse
}

type GetSessionResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Session *entities.Session `json:"session"`
}

type RevokeSessionResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type RevokeAllSessionsResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
