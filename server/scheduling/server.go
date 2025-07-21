package scheduling

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"encore.app/server/scheduling/dto"
	"encore.app/server/scheduling/entities"
	"encore.app/server/shared"

	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB        = sqldb.Named("clockee")
	hub              = shared.NewHub(shared.DefaultConfig)
	appointmentTopic = pubsub.NewTopic[*entities.AppointmentCreatedEvent]("appointment-created",
		pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

// encore:api auth raw method=GET path=/appointments/stream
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
func GetAppointments(ctx context.Context) (*dto.GetAppointmentsResponse, error) {
	// Get an authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetAppointmentsResponse{
		Code:    200,
		Message: "appointments retrived successfully",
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

	_, err := appointmentTopic.Publish(ctx, &entities.AppointmentCreatedEvent{})
	if err != nil {
		return nil, fmt.Errorf("failed to publish event: %v", err)
	}

	return &dto.CreateAppointmentResponse{
		Code:    200,
		Message: "appointment created successfully",
	}, nil
}

// Suscripción a AppointmentTopic para difundir eventos a clientes WebSocket.
var _ = pubsub.NewSubscription(
	appointmentTopic, "realtime-broadcast",
	pubsub.SubscriptionConfig[*entities.AppointmentCreatedEvent]{
		Handler: func(ctx context.Context, event *entities.AppointmentCreatedEvent) error {
			// Convertir el evento a un mensaje del hub
			data, err := json.Marshal(event.Appointment)
			if err != nil {
				return fmt.Errorf("failed to marshal appointment: %v", err)
			}
			msg := shared.Message{
				Topic: "appointment-created",
				Data:  data,
			}
			// Difundir a los clientes suscritos
			return hub.Broadcast(msg)
		},
	},
)
