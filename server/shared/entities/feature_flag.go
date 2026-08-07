package entities

import "time"

type FeatureFlag struct {
	ID                string     `db:"id"`
	FlagKey           string     `db:"flag_key"`
	Name              string     `db:"name"`
	Description       *string    `db:"description"`
	IsEnabled         bool       `db:"is_enabled"`
	RolloutPercentage int        `db:"rollout_percentage"`
	Rules             []byte     `db:"rules"`
	Config            []byte     `db:"config"`
	CreatedAt         *time.Time `db:"created_at"`
	UpdatedAt         *time.Time `db:"updated_at"`
	DeletedAt         *time.Time `db:"deleted_at"`
}

type OrganizationFeatureFlag struct {
	ID             string     `db:"id"`
	OrganizationID string     `db:"organization_id"`
	FeatureFlagID  string     `db:"feature_flag_id"`
	IsEnabled      bool       `db:"is_enabled"`
	ConfigOverride []byte     `db:"config_override"`
	CreatedAt      *time.Time `db:"created_at"`
	UpdatedAt      *time.Time `db:"updated_at"`
	DeletedAt      *time.Time `db:"deleted_at"`
}
