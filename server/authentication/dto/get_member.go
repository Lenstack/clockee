package dto

import "encore.app/server/authentication/entities"

type GetMemberResponse struct {
	Member *entities.Member `json:"member"`
}
