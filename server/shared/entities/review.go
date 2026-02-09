package entities

import "time"

type Review struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	AppointmentId  string     `json:"appointment_id"`
	CustomerId     string     `json:"customer_id"`
	StaffId        string     `json:"staff_id"`
	ServiceId      string     `json:"service_id"`
	Rating         int        `json:"rating"`
	Title          string     `json:"title"`
	Comment        string     `json:"comment"`
	IsPublic       bool       `json:"is_public"`
	IsVerified     bool       `json:"is_verified"`
	Response       string     `json:"response"`
	RespondedAt    *time.Time `json:"responded_at"`
	RespondedBy    string     `json:"responded_by"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}
