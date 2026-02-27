package entities

import (
	"encoding/json"
	"time"
)

type Appointment struct {
	Id                 string
	OrganizationId     string
	ServiceId          string
	StaffId            string
	CustomerId         string
	LocationId         string
	ResourceId         string
	Title              string
	Description        string
	Status             string
	Type               string
	StartTime          time.Time
	EndTime            time.Time
	DurationMinutes    int
	BufferBefore       int
	BufferAfter        int
	Price              float64
	Currency           string
	PromoCodeId        string
	DiscountAmount     float64
	Notes              string
	InternalNotes      string
	Metadata           json.RawMessage
	RecurringPatternId string
	MeetingLink        string
	MeetingProvider    string
	CancelledAt        *time.Time
	CancellationReason string
	NoShowAt           *time.Time
	RescheduledFrom    string
	Timezone           string
	CreatedAt          *time.Time
	UpdatedAt          *time.Time
}
