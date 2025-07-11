package dto

import "encore.app/server/authentication/entities"

type GetMembersResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Members []*entities.Member `json:"members"`
}
