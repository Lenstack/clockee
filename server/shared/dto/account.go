package dto

import "time"

// GetAccountsResponse returns the list of linked OAuth accounts
type GetAccountsResponse struct {
	Code     int            `json:"code"`
	Message  string         `json:"message"`
	Accounts []*AccountItem `json:"accounts"`
}

// AccountItem represents an OAuth account without sensitive data
type AccountItem struct {
	ID                string     `json:"id"`
	Provider          string     `json:"provider"`
	ProviderAccountID string     `json:"provider_account_id,omitempty"`
	CreatedAt         *time.Time `json:"created_at,omitempty"`
}

// UnlinkAccountResponse response for unlinking an account
type UnlinkAccountResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
