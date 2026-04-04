package entities

import "time"

type RefreshTokenFamily struct {
	ID                string     `db:"id"`
	FamilyID          string     `db:"family_id"`
	UserID            string     `db:"user_id"`
	DeviceFingerprint *string    `db:"device_fingerprint"`
	IsCompromised     bool       `db:"is_compromised"`
	CompromisedAt     *time.Time `db:"compromised_at"`
	LastRotationAt    *time.Time `db:"last_rotation_at"`
	RotationCount     int        `db:"rotation_count"`
	Metadata          []byte     `db:"metadata"`
	CreatedAt         *time.Time `db:"created_at"`
	UpdatedAt         *time.Time `db:"updated_at"`
}
