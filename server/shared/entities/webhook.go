package entities

import "time"

type Webhook struct {
	ID              string     `db:"id"`
	OrganizationID  string     `db:"organization_id"`
	URL             string     `db:"url"`
	EventTypes      []string   `db:"event_types"`
	SecretHash      string     `db:"secret_hash"`
	Description     *string    `db:"description"`
	IsActive        bool       `db:"is_active"`
	RetryCount      int        `db:"retry_count"`
	LastTriggeredAt *time.Time `db:"last_triggered_at"`
	SuccessCount    int        `db:"success_count"`
	FailureCount    int        `db:"failure_count"`
	Metadata        []byte     `db:"metadata"`
	CreatedAt       *time.Time `db:"created_at"`
	UpdatedAt       *time.Time `db:"updated_at"`
	DeletedAt       *time.Time `db:"deleted_at"`
}
