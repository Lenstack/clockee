package dto

import "encore.app/server/shared"

type GetFeatureUsageRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
	FeatureKey     string `query:"feature_key"`
	Page           int    `query:"page"`
	Limit          int    `query:"limit"`
}

type FeatureUsageResponse struct {
	Id             string `json:"id"`
	OrganizationId string `json:"organization_id"`
	FeatureKey     string `json:"feature_key"`
	FirstUsedAt    string `json:"first_used_at"`
	LastUsedAt     string `json:"last_used_at"`
	UseCount       int64  `json:"use_count"`
	CreatedAt      string `json:"created_at"`
	UpdatedAt      string `json:"updated_at"`
}

type GetFeatureUsageResponse struct {
	Code       int                     `json:"code"`
	Message    string                  `json:"message"`
	Features   []*FeatureUsageResponse `json:"features"`
	Pagination shared.PageResponse     `json:"pagination"`
}
