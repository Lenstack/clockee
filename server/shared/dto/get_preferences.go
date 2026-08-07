package dto

import "encore.app/server/shared"

type GetPreferencesRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	EntityType     string `json:"entity_type" query:"entity_type"`
	EntityId       string `json:"entity_id" query:"entity_id"`
	EventType      string `json:"event_type" query:"event_type"`
	Channel        string `json:"channel" query:"channel"`
	Page           int    `json:"page" query:"page" validate:"min=1"`
	Limit          int    `json:"limit" query:"limit" validate:"min=1,max=100"`
}

type GetPreferencesResponse struct {
	Code        int                 `json:"code"`
	Message     string              `json:"message"`
	Preferences []*PreferenceResponse `json:"preferences"`
	Pagination  shared.PageResponse  `json:"pagination"`
}
