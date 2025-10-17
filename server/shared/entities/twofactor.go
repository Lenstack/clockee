package entities

import "time"

type TwoFactor struct {
	Id          string
	UserId      string
	Secret      string
	BackupCodes []string
	CreatedAt   *time.Time
	UpdatedAt   *time.Time
	DeletedAt   *time.Time
}
