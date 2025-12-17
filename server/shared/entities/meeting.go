package entities

import (
	"time"
)

type MeetingPoll struct {
	Id                   string     `json:"id"`
	OrganizationId       string     `json:"organization_id"`
	CreatedBy            string     `json:"created_by"`
	Title                string     `json:"title"`
	Description          string     `json:"description,omitempty"`
	ServiceId            string     `json:"service_id,omitempty"`
	Duration             int        `json:"duration"`
	LocationType         string     `json:"location_type,omitempty"`
	Deadline             *time.Time `json:"deadline"`
	Status               string     `json:"status"` // active, finalized, cancelled, expired
	CreatedAppointmentId string     `json:"created_appointment_id,omitempty"`
	FinalizedAt          *time.Time `json:"finalized_at,omitempty"`
	FinalizedOptionId    string     `json:"finalized_option_id,omitempty"`
	CreatedAt            *time.Time `json:"created_at"`
	UpdatedAt            *time.Time `json:"updated_at"`
}

type MeetingPollOption struct {
	Id        string     `json:"id"`
	PollId    string     `json:"poll_id"`
	StartTime *time.Time `json:"start_time"`
	EndTime   *time.Time `json:"end_time"`
	CreatedAt *time.Time `json:"created_at"`
	UpdatedAt *time.Time `json:"updated_at"`
}

type MeetingPollParticipant struct {
	Id             string     `json:"id"`
	PollId         string     `json:"poll_id"`
	Email          string     `json:"email"`
	Name           string     `json:"name"`
	IsRequired     bool       `json:"is_required"`
	InvitedAt      *time.Time `json:"invited_at"`
	ReminderSentAt *time.Time `json:"reminder_sent_at,omitempty"`
	CreatedAt      *time.Time `json:"created_at"`
	UpdatedAt      *time.Time `json:"updated_at"`
}

type MeetingPollVote struct {
	Id               string     `json:"id"`
	PollId           string     `json:"poll_id"`
	OptionId         string     `json:"option_id"`
	ParticipantEmail string     `json:"participant_email"`
	ParticipantName  string     `json:"participant_name"`
	VotedAt          *time.Time `json:"voted_at"`
	CreatedAt        *time.Time `json:"created_at"`
	UpdatedAt        *time.Time `json:"updated_at"`
}
