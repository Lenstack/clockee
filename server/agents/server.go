package agents

import (
	"context"
	"errors"

	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/agents
func GetAgents(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}
