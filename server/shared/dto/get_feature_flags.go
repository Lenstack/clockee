package dto

import "encoding/json"

type FeatureFlagItem struct {
	ID                string          `json:"id"`
	FlagKey           string          `json:"flag_key"`
	Name              string          `json:"name"`
	Description       *string         `json:"description,omitempty"`
	IsEnabled         bool            `json:"is_enabled"`
	RolloutPercentage int             `json:"rollout_percentage"`
	EffectiveEnabled  bool            `json:"effective_enabled"`
	EffectiveConfig   json.RawMessage `json:"effective_config"`
}

type GetFeatureFlagsResponse struct {
	Code         int                `json:"code"`
	Message      string             `json:"message"`
	FeatureFlags []*FeatureFlagItem `json:"feature_flags"`
}
