package dto

import "encore.app/server/shared"

type GetPushTokensRequest struct {
	OrganizationId string `json:"organization_id" validate:"omitempty,uuid"`
	Page           int    `json:"page" query:"page" validate:"min=1"`
	Limit          int    `json:"limit" query:"limit" validate:"min=1,max=100"`
}

type GetPushTokensResponse struct {
	Code       int                `json:"code"`
	Message    string             `json:"message"`
	Tokens     []*PushTokenResponse `json:"tokens"`
	Pagination shared.PageResponse  `json:"pagination"`
}
