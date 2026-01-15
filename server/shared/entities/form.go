package entities

import (
	"encoding/json"
	"time"
)

type Form struct {
	Id             string          `json:"id"`
	OrganizationId string          `json:"organization_id"`
	Name           string          `json:"name"`
	Description    string          `json:"description,omitempty"`
	Fields         json.RawMessage `json:"fields"`
	IsActive       bool            `json:"is_active"`
	CreatedAt      *time.Time      `json:"created_at"`
	UpdatedAt      *time.Time      `json:"updated_at"`
}

type FormSubmission struct {
	Id            string          `json:"id"`
	FormId        string          `json:"form_id"`
	AppointmentId string          `json:"appointment_id,omitempty"`
	CustomerId    string          `json:"customer_id"`
	Responses     json.RawMessage `json:"responses"`
	SubmittedAt   *time.Time      `json:"submitted_at"`
	UpdatedAt     *time.Time      `json:"updated_at"`
}
