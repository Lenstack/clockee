package reviews

import (
	"context"
	"errors"

	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
)

//encore:api auth method=GET path=/reviews
func GetReviews(ctx context.Context, req *dto.GetReviewsRequest) (*dto.GetReviewsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return nil, errors.New("not implemented")
}
