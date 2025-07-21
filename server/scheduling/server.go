package scheduling

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"encore.app/server/scheduling/dto"
	"encore.app/server/scheduling/entities"
	"encore.app/server/shared"
	"github.com/google/uuid"

	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB               = sqldb.Named("clockee")
	hub                     = shared.NewHub(shared.DefaultConfig)
	appointmentCreatedTopic = pubsub.NewTopic[*entities.AppointmentEvent]("appointment-created", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
	appointmentUpdatedTopic = pubsub.NewTopic[*entities.AppointmentEvent]("appointment-updated", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
	appointmentDeletedTopic = pubsub.NewTopic[*entities.AppointmentEvent]("appointment-deleted", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

// encore:api auth raw method=GET path=/appointments_stream
func AppointmentsStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}

// encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, params *dto.GetAppointmentsParams) (*dto.GetAppointmentsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var appointments []*entities.Appointment
	rows, err := clockeeDB.Query(ctx, "SELECT id, user_id, title, description, start_time, end_time, location, organization_id, created_at, updated_at FROM appointments WHERE user_id = $1 ORDER BY start_time ASC LIMIT $2 OFFSET $3", userID, params.Limit, params.Offset)
	if err != nil {
		return nil, fmt.Errorf("could not query appointments: %v", err)
	}
	defer rows.Close()

	for rows.Next() {
		var appt entities.Appointment
		if err := rows.Scan(&appt.Id, &appt.UserId, &appt.Title, &appt.Description, &appt.StartTime, &appt.EndTime, &appt.Location, &appt.OrganizationId, &appt.CreatedAt, &appt.UpdatedAt); err != nil {
			return nil, fmt.Errorf("could not scan appointment: %v", err)
		}
		appointments = append(appointments, &appt)
	}

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: appointments,
	}, nil
}

// encore:api auth method=GET path=/appointments/:appointmentId
func GetAppointment(ctx context.Context, appointmentId string) (*dto.GetAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var appt entities.Appointment
	err := clockeeDB.QueryRow(ctx, "SELECT id, user_id, title, description, start_time, end_time, location, organization_id, created_at, updated_at FROM appointments WHERE id = $1 AND user_id = $2", appointmentId, userID).Scan(&appt.Id, &appt.UserId, &appt.Title, &appt.Description, &appt.StartTime, &appt.EndTime, &appt.Location, &appt.OrganizationId, &appt.CreatedAt, &appt.UpdatedAt)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, errors.New("appointment not found")
		}
		return nil, fmt.Errorf("could not get appointment: %v", err)
	}

	return &dto.GetAppointmentResponse{
		Code:        200,
		Message:     "appointment retrieved successfully",
		Appointment: &appt,
	}, nil
}

// encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	// Validate the request body
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Get an authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	id := uuid.New().String()
	createdAt := time.Now()

	_, err := clockeeDB.Exec(ctx, "INSERT INTO appointments (id, user_id, title, description, start_time, end_time, location, organization_id, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
		id, userID, req.Title, req.Description, req.StartTime, req.EndTime, req.Location, req.OrganizationID, createdAt)
	if err != nil {
		return nil, fmt.Errorf("could not create appointment: %v", err)
	}

	appt := &entities.Appointment{
		Id:             id,
		UserId:         string(userID),
		OrganizationId: &req.OrganizationID,
		Title:          req.Title,
		Description:    req.Description,
		StartTime:      req.StartTime,
		EndTime:        req.EndTime,
		Location:       req.Location,
		CreatedAt:      &createdAt,
	}

	_, err = appointmentCreatedTopic.Publish(ctx, &entities.AppointmentEvent{Appointment: *appt})
	if err != nil {
		return nil, fmt.Errorf("failed to publish event: %v", err)
	}

	return &dto.CreateAppointmentResponse{
		Code:    200,
		Message: "appointment created successfully",
	}, nil
}

// encore:api auth method=PUT path=/appointments/:appointmentId
func UpdateAppointment(ctx context.Context, appointmentId string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	updatedAt := time.Now()

	_, err := clockeeDB.Exec(ctx, "UPDATE appointments SET title = $1, description = $2, start_time = $3, end_time = $4, location = $5, organization_id = $6, updated_at = $7 WHERE id = $8 AND user_id = $9",
		req.Title, req.Description, req.StartTime, req.EndTime, req.Location, req.OrganizationId, updatedAt, appointmentId, userID)
	if err != nil {
		return nil, fmt.Errorf("could not update appointment: %v", err)
	}

	appt := &entities.Appointment{
		Id:             appointmentId,
		UserId:         string(userID),
		Title:          req.Title,
		Description:    req.Description,
		StartTime:      req.StartTime,
		EndTime:        req.EndTime,
		Location:       req.Location,
		OrganizationId: req.OrganizationId,
		UpdatedAt:      &updatedAt,
	}

	_, err = appointmentUpdatedTopic.Publish(ctx, &entities.AppointmentEvent{Appointment: *appt})
	if err != nil {
		return nil, fmt.Errorf("failed to publish update event: %v", err)
	}

	return &dto.UpdateAppointmentResponse{
		Code:    200,
		Message: "appointment updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/appointments/:appointmentId
func DeleteAppointment(ctx context.Context, appointmentId string) (*dto.DeleteAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	_, err := clockeeDB.Exec(ctx, "DELETE FROM appointments WHERE id = $1 AND user_id = $2", appointmentId, userID)
	if err != nil {
		return nil, fmt.Errorf("could not delete appointment: %v", err)
	}

	appt := &entities.Appointment{Id: appointmentId}
	_, err = appointmentDeletedTopic.Publish(ctx, &entities.AppointmentEvent{Appointment: *appt})
	if err != nil {
		return nil, fmt.Errorf("failed to publish delete event: %v", err)
	}

	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

// Subscriptions for realtime broadcast
var _ = pubsub.NewSubscription(
	appointmentCreatedTopic, "realtime-broadcast-created",
	pubsub.SubscriptionConfig[*entities.AppointmentEvent]{
		Handler: func(ctx context.Context, event *entities.AppointmentEvent) error {
			data, err := json.Marshal(event.Appointment)
			if err != nil {
				return fmt.Errorf("failed to marshal appointment: %v", err)
			}
			msg := shared.Message{
				Topic: "appointment-created",
				Data:  data,
			}
			return hub.Broadcast(msg)
		},
	},
)

var _ = pubsub.NewSubscription(
	appointmentUpdatedTopic, "realtime-broadcast-updated",
	pubsub.SubscriptionConfig[*entities.AppointmentEvent]{
		Handler: func(ctx context.Context, event *entities.AppointmentEvent) error {
			data, err := json.Marshal(event.Appointment)
			if err != nil {
				return fmt.Errorf("failed to marshal appointment: %v", err)
			}
			msg := shared.Message{
				Topic: "appointment-updated",
				Data:  data,
			}
			return hub.Broadcast(msg)
		},
	},
)

var _ = pubsub.NewSubscription(
	appointmentDeletedTopic, "realtime-broadcast-deleted",
	pubsub.SubscriptionConfig[*entities.AppointmentEvent]{
		Handler: func(ctx context.Context, event *entities.AppointmentEvent) error {
			data, err := json.Marshal(event.Appointment)
			if err != nil {
				return fmt.Errorf("failed to marshal appointment: %v", err)
			}
			msg := shared.Message{
				Topic: "appointment-deleted",
				Data:  data,
			}
			return hub.Broadcast(msg)
		},
	},
)
