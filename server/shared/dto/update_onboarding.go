package dto

type UpdateOnboardingRequest struct {
	OnboardingCompleted bool `json:"onboarding_completed"`
	OnboardingStep      int  `json:"onboarding_step"`
}

type UpdateOnboardingResponse struct {
	Code                int    `json:"code"`
	Message             string `json:"message"`
	OnboardingCompleted bool   `json:"onboarding_completed"`
	OnboardingStep      int    `json:"onboarding_step"`
}
