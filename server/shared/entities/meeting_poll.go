package entities

import (
	"time"
)

type MeetingPoll struct {
	Id                string     `json:"id"`
	OrganizationId    string     `json:"organization_id"`
	Title             string     `json:"title"`
	Description       *string    `json:"description"`
	Status            string     `json:"status"` // open | finalized
	CreatedBy         string     `json:"created_by"`
	Deadline          *time.Time `json:"deadline"`
	DurationMinutes   *int       `json:"duration_minutes"`
	Location          *string    `json:"location"`
	MeetingLink       *string    `json:"meeting_link"`
	FinalizedOptionId *string    `json:"finalized_option_id"`
	Metadata          *string    `json:"metadata"`
	DeletedAt         *time.Time `json:"deleted_at,omitempty"`
	CreatedAt         *time.Time `json:"created_at"`
	UpdatedAt         *time.Time `json:"updated_at"`
}

type MeetingPollOption struct {
	Id         string     `json:"id"`
	PollId     string     `json:"poll_id"`
	StartTime  time.Time  `json:"start_time"`
	EndTime    time.Time  `json:"end_time"`
	VotesCount int        `json:"votes_count"`
	CreatedAt  *time.Time `json:"created_at"`
	UpdatedAt  *time.Time `json:"updated_at"`
}

type MeetingPollParticipant struct {
	Id        string     `json:"id"`
	PollId    string     `json:"poll_id"`
	Name      string     `json:"name"`
	Email     string     `json:"email"`
	CreatedAt *time.Time `json:"created_at"`
}

type PollVote struct {
	Id               string     `json:"id"`
	PollId           string     `json:"poll_id"`
	OptionId         string     `json:"option_id"`
	ParticipantEmail string     `json:"participant_email"`
	CreatedAt        *time.Time `json:"created_at"`
}
