package server

import (
	"context"
	"errors"

	"encore.app/server/dto"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
)

//encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	rlog.Info("UserId: ", string(userID))
	return &dto.GetAppointmentsResponse{}, nil
}
