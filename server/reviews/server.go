package reviews

import (
	"context"
	"errors"

	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/reviews
func GetReviews(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}
