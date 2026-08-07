package entities

import "time"

type Account struct {
	ID                    string     `db:"id"`
	UserID                string     `db:"user_id"`
	Provider              string     `db:"provider"`
	ProviderAccountID     string     `db:"provider_account_id"`
	IDToken               *string    `db:"id_token"`
	AccessToken           *string    `db:"access_token"`
	RefreshToken          *string    `db:"refresh_token"`
	AccessTokenExpiresAt  *time.Time `db:"access_token_expires_at"`
	RefreshTokenExpiresAt *time.Time `db:"refresh_token_expires_at"`
	Scope                 *string    `db:"scope"`
	PasswordHash          *string    `db:"password_hash"`
	CreatedAt             *time.Time `db:"created_at"`
	UpdatedAt             *time.Time `db:"updated_at"`
	DeletedAt             *time.Time `db:"deleted_at"`
}
