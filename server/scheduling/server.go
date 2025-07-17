package scheduling

import (
	"context"
	"errors"
	"net/http"

	"encore.app/server/scheduling/dto"
	"encore.app/server/scheduling/utils"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
)

var clockeeDB = sqldb.Named("clockee")

var hub = utils.NewHub(utils.DefaultConfig)

// encore:api auth raw method=GET path=/appointments/stream
func GetAppointmentsStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}

// encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateAppointmentResponse{
		Code:    200,
		Message: "appointment created successfully",
	}, nil
}
