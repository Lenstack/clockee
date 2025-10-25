package scheduling

import (
	"context"
	"errors"
	"net/http"

	"encore.app/server/notifications"
	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager         = sqldb.Named("clockee")
	wsHub                   = shared.NewWSHub(shared.WSDefaultConfig)
	cacheManager            = cache.NewCluster("cache-availabilities", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	AppointmentEventManager = pubsub.NewTopic[*entities.AppointmentEvent]("appointment-events", pubsub.TopicConfig{DeliveryGuarantee: pubsub.AtLeastOnce})
)

//encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	wsHub.ServeWS(w, r)
}

//encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context) error {
	userID, _ := auth.UserID()
	if userID == "" {
		return errors.New("unauthorized")
	}
	return nil
}

//encore:api auth method=GET path=/appointments/:id
func GetAppointment(ctx context.Context, id string) (*dto.GetAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetAppointmentResponse{
		Code:    200,
		Message: "appointment retrieved successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	_, err := notifications.NotificationEventManager.Publish(ctx, &entities.NotificationEvent{
		Id: uuid.New().String(),
	})
	if err != nil {
		rlog.Error("failed to publish sign-in notification", "error", err)
		return nil, err
	}

	return &dto.CreateAppointmentResponse{
		Code:    200,
		Message: "appointment created successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:id
func UpdateAppointment(ctx context.Context, id string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateAppointmentResponse{
		Code:    200,
		Message: "appointment updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:id
func DeleteAppointment(ctx context.Context, id string) (*dto.DeleteAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/cancel
func CancelAppointment(ctx context.Context, id string) (*dto.CancelAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CancelAppointmentResponse{
		Code:    200,
		Message: "appointment cancelled successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/confirm
func ConfirmAppointment(ctx context.Context, id string) (*dto.ConfirmAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.ConfirmAppointmentResponse{
		Code:    200,
		Message: "appointment confirmed successfully",
	}, nil
}

//encore:api auth method=GET path=/availabilities/:staffId
func CheckAvailability(ctx context.Context, staffId string) (*dto.CheckAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CheckAvailabilityResponse{
		Code:    200,
		Message: "availability checked successfully",
	}, nil
}

//encore:api auth method=POST path=/availabilities
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateAvailabilityResponse{
		Code:    200,
		Message: "availability create successfully",
	}, nil
}

//encore:api auth method=POST path=/availabilities/exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception create successfully",
	}, nil
}

//encore:api auth method=GET path=/services
func GetServices(ctx context.Context) (*dto.GetServicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetServicesResponse{
		Code:    200,
		Message: "services retrieved successfully",
	}, nil
}

//encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateServiceResponse{
		Code:    200,
		Message: "service created successfully",
	}, nil
}

//encore:api auth method=GET path=/services/:id
func GetService(ctx context.Context, id string) (*dto.GetServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetServiceResponse{
		Code:    200,
		Message: "service retrieved successfully",
	}, nil

}

//encore:api auth method=PUT path=/services/:id
func UpdateService(ctx context.Context, id string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateServiceResponse{
		Code:    200,
		Message: "service updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/services/:id
func DeleteService(ctx context.Context, id string) (*dto.DeleteServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteServiceResponse{
		Code:    200,
		Message: "service deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/resources/:id
func GetResource(ctx context.Context, id string) (*dto.GetResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetResourceResponse{
		Code:    200,
		Message: "resource retrieved successfully",
	}, nil
}

//encore:api auth method=GET path=/resources
func GetResources(ctx context.Context) (*dto.GetResourcesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetResourcesResponse{
		Code:    200,
		Message: "resources retrieved successfully",
	}, nil
}

//encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateResourceResponse{
		Code:    200,
		Message: "resource created successfully",
	}, nil
}

//encore:api auth method=PUT path=/resources/:id
func UpdateResource(ctx context.Context, id string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateResourceResponse{
		Code:    200,
		Message: "resource updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/resources/:id
func DeleteResource(ctx context.Context, id string) (*dto.DeleteResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteResourceResponse{
		Code:    200,
		Message: "resource deleted successfully",
	}, nil
}
