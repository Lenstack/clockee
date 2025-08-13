package dto

import "encore.app/server/shared/entities"

type GetMemberResponse struct {
	Member *entities.Member `json:"member"`
}
