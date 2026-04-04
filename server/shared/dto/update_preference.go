package dto

type UpdatePreferenceRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	EventType      *string `json:"event_type,omitempty"`
	Channel        *string `json:"channel,omitempty"`
	TimingType     *string `json:"timing_type,omitempty"`
	TimingMinutes  *int    `json:"timing_minutes,omitempty"`
	TemplateId     *string `json:"template_id,omitempty"`
	IsActive       *bool   `json:"is_active,omitempty"`
}

type UpdatePreferenceResponse struct {
	Code       int                 `json:"code"`
	Message    string              `json:"message"`
	Preference *PreferenceResponse `json:"preference"`
}
