package dto

import "encoding/json"

type UpdateOrganizationRequest struct {
	Name                string          `json:"name,omitempty" validate:"omitempty,min=2,max=100"`
	Slug                string          `json:"slug,omitempty" validate:"omitempty,alphanum,min=3,max=50"`
	Image               string          `json:"image,omitempty"`
	Website             string          `json:"website,omitempty"`
	Phone               string          `json:"phone,omitempty"`
	Address             string          `json:"address,omitempty"`
	Timezone            string          `json:"timezone,omitempty"`
	Locale              string          `json:"locale,omitempty"`
	Metadata            json.RawMessage `json:"metadata,omitempty"`
	Settings            json.RawMessage `json:"settings,omitempty"`
	OnboardingCompleted *bool           `json:"onboarding_completed,omitempty"`
	OnboardingStep      *int            `json:"onboarding_step,omitempty"`
}

type UpdateOrganizationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
