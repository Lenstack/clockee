package dto

import "encore.app/authentication/entities"

type GetMemberResponse struct {
	Member *entities.Member `json:"member"`
}
