package dto

type TrackFeatureUsageRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
	FeatureKey     string `json:"feature_key" validate:"required,max=100"`
}

type TrackFeatureUsageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
