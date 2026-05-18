package entities

import (
	"time"
)

type Form struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	Name           string     `json:"name"`
	Description    *string    `json:"description"`
	Fields         *string    `json:"fields"` // JSON array of field definitions
	IsActive       bool       `json:"is_active"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}

type FormAssignment struct {
	Id             string     `json:"id"`
	OrganizationId string     `json:"organization_id"`
	FormId         string     `json:"form_id"`
	ServiceId      string     `json:"service_id"`
	IsActive       bool       `json:"is_active"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
	DeletedAt      *time.Time `json:"deleted_at,omitempty"`
}

type FormSubmission struct {
	Id            string     `json:"id"`
	FormId        string     `json:"form_id"`
	AppointmentId string     `json:"appointment_id"`
	CustomerId    *string    `json:"customer_id"`
	Responses     *string    `json:"responses"` // JSON key-value map
	SubmittedAt   *time.Time `json:"submitted_at"`
	CreatedAt     *time.Time `json:"created_at"`
}
