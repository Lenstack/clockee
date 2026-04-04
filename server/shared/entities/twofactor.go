package entities

import "time"

type TwoFactor struct {
	ID              string     `db:"id"`
	UserID          string     `db:"user_id"`
	Secret          string     `db:"secret"`
	BackupCodes     []string   `db:"backup_codes"`
	BackupCodesUsed []bool     `db:"backup_codes_used"`
	CreatedAt       *time.Time `db:"created_at"`
	UpdatedAt       *time.Time `db:"updated_at"`
	DeletedAt       *time.Time `db:"deleted_at"`
}
