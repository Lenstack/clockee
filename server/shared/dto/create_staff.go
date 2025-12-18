package dto

type CreateStaffRequest struct {
	OrganizationId string  `json:"organization_id"`
	DisplayName    string  `json:"display_name"`
	Title          *string `json:"title,omitempty"`
	Bio            *string `json:"bio,omitempty"`
	Email          *string `json:"email,omitempty"`
	Phone          *string `json:"phone,omitempty"`
	Color          string  `json:"color"`
	IsActive       bool    `json:"is_active"`
	AcceptsBooking bool    `json:"accepts_bookings"`
	Priority       int     `json:"booking_priority"`
}
type StaffResponse struct {
}
