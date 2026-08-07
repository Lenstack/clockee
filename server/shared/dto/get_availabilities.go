package dto

// ============================================================================
// AVAILABILITIES
// ============================================================================

type GetAvailabilitiesRequest struct {
	StaffId string `query:"staff_id" validate:"required,uuid"`
}

type AvailabilityResponse struct {
	Id          string  `json:"id"`
	StaffId     string  `json:"staff_id"`
	LocationId  *string `json:"location_id,omitempty"`
	DayOfWeek   int     `json:"day_of_week"`
	StartTime   string  `json:"start_time"`
	EndTime     string  `json:"end_time"`
	IsAvailable bool    `json:"is_available"`
}

type GetAvailabilitiesResponse struct {
	Code           int                     `json:"code"`
	Message        string                  `json:"message"`
	Availabilities []*AvailabilityResponse `json:"availabilities"`
}

type CreateAvailabilityRequest struct {
	StaffId     string  `json:"staff_id" validate:"required,uuid"`
	LocationId  *string `json:"location_id,omitempty"`
	DayOfWeek   int     `json:"day_of_week" validate:"required,min=0,max=6"`
	StartTime   string  `json:"start_time" validate:"required"`
	EndTime     string  `json:"end_time" validate:"required"`
	IsAvailable bool    `json:"is_available"`
}

type CreateAvailabilityResponse struct {
	Code           int    `json:"code"`
	Message        string `json:"message"`
	AvailabilityId string `json:"availability_id"`
}

// ============================================================================
// WAITLIST
// ============================================================================

type AddToWaitlistRequest struct {
	OrganizationId     string  `json:"organization_id" validate:"required,uuid"`
	CustomerId         string  `json:"customer_id" validate:"required,uuid"`
	ServiceId          string  `json:"service_id" validate:"required,uuid"`
	LocationId         *string `json:"location_id,omitempty"`
	StaffId            *string `json:"staff_id,omitempty"`
	PreferredDate      *string `json:"preferred_date,omitempty"`
	PreferredTimeStart *string `json:"preferred_time_start,omitempty"`
	PreferredTimeEnd   *string `json:"preferred_time_end,omitempty"`
	Priority           int     `json:"priority"`
	Notes              *string `json:"notes,omitempty"`
}

type AddToWaitlistResponse struct {
	Code            int    `json:"code"`
	Message         string `json:"message"`
	WaitlistEntryId string `json:"waitlist_entry_id"`
}

type GetWaitlistRequest struct {
	OrganizationId string `query:"organization_id" validate:"required,uuid"`
}

type WaitlistEntryResponse struct {
	Id             string `json:"id"`
	OrganizationId string `json:"organization_id"`
	CustomerId     string `json:"customer_id"`
	ServiceId      string `json:"service_id"`
	Position       *int   `json:"position,omitempty"`
	Priority       int    `json:"priority"`
	IsActive       bool   `json:"is_active"`
	CreatedAt      string `json:"created_at"`
}

type GetWaitlistResponse struct {
	Code    int                      `json:"code"`
	Message string                   `json:"message"`
	Entries []*WaitlistEntryResponse `json:"entries"`
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

type HealthCheckResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Checks  []HealthCheckItem `json:"checks"`
}

type HealthCheckItem struct {
	CheckName string `json:"check_name"`
	Status    string `json:"status"`
	Details   string `json:"details"`
}
