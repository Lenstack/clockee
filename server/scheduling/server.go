package scheduling

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.Named("clockee")
	wsHub           = shared.NewWSHub(shared.WSDefaultConfig)
	cacheManager    = cache.NewCluster("cache-scheduling", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

type CachedAvailability struct {
	Availabilities []*entities.Availability
	Exceptions     []*entities.AvailabilityException
}

var StaffAvailabilityCache = cache.NewStructKeyspace[string, CachedAvailability](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "availabilities/staff/:key",
	DefaultExpiry: cache.ExpireIn(15 * time.Minute),
})

type CachedServices struct {
	Services []*entities.Service
}

var OrganizationServicesCache = cache.NewStructKeyspace[string, CachedServices](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "services/org/:key",
	DefaultExpiry: cache.ExpireIn(30 * time.Minute),
})

type CachedResources struct {
	Resources []*entities.Resource
}

var OrganizationResourcesCache = cache.NewStructKeyspace[string, CachedResources](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "resources/org/:key",
	DefaultExpiry: cache.ExpireIn(30 * time.Minute),
})

type CachedAppointments struct {
	Appointments []*entities.Appointment
}

var UserAppointmentsCache = cache.NewStructKeyspace[auth.UID, CachedAppointments](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "appointments/user/:key",
	DefaultExpiry: cache.ExpireIn(10 * time.Minute),
})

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
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Validate request
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	if req.OrganizationId != "" {
		orgID = req.OrganizationId
		// Verify membership
		var count int
		err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`, userID, orgID).Scan(&count)
		if err != nil || count == 0 {
			return nil, errors.New("unauthorized access to organization")
		}
	} else {
		err := databaseManager.QueryRow(ctx, `SELECT organization_id FROM members WHERE user_id = $1 LIMIT 1`, userID).Scan(&orgID)
		if err == sql.ErrNoRows {
			return nil, errors.New("user not member of any organization")
		} else if err != nil {
			return nil, errors.New("failed to get organization: " + err.Error())
		}
	}

	var startDate, endDate *time.Time
	if req.StartDate != "" {
		t, err := time.Parse("2006-01-02", req.StartDate)
		if err != nil {
			return nil, errors.New("invalid start_date format")
		}
		startDate = &t
	}
	if req.EndDate != "" {
		t, err := time.Parse("2006-01-02", req.EndDate)
		if err != nil {
			return nil, errors.New("invalid end_date format")
		}
		endDate = &t
	}

	// Total count for pagination
	var total int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM appointments
		WHERE organization_id = $1 AND deleted_at IS NULL
		  AND ($2 = '' OR staff_id = $2)
		  AND ($3 = '' OR customer_id = $3)
		  AND ($4 = '' OR service_id = $4)
		  AND ($5 = '' OR status = $5)
		  AND ($6 IS NULL OR start_time >= $6)
		  AND ($7 IS NULL OR end_time <= $7)
	`, orgID, req.StaffId, req.CustomerId, req.ServiceId, req.Status, startDate, endDate).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count appointments: " + err.Error())
	}

	// Query appointments
	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, customer_id, staff_id, service_id, resource_id, booking_page_id,
		       title, description, start_time, end_time, timezone, location, location_type, status,
		       cancellation_reason, cancelled_by, cancelled_at, confirmed_at, checked_in_at, completed_at,
		       meeting_url, calendar_event_id, notes, internal_notes, custom_fields, metadata, created_at, updated_at
		FROM appointments
		WHERE organization_id = $1 AND deleted_at IS NULL
		  AND ($2 = '' OR staff_id = $2)
		  AND ($3 = '' OR customer_id = $3)
		  AND ($4 = '' OR service_id = $4)
		  AND ($5 = '' OR status = $5)
		  AND ($6 IS NULL OR start_time >= $6)
		  AND ($7 IS NULL OR end_time <= $7)
		ORDER BY start_time DESC
		LIMIT $8 OFFSET $9
	`, orgID, req.StaffId, req.CustomerId, req.ServiceId, req.Status, req.StartDate, req.EndDate, req.Limit, (req.Page-1)*req.Limit)
	if err != nil {
		return nil, errors.New("failed to query appointments: " + err.Error())
	}
	defer rows.Close()

	var appointments []*entities.Appointment
	for rows.Next() {
		var app entities.Appointment
		err = rows.Scan(
			&app.Id, &app.OrganizationId, &app.CustomerId, &app.StaffId, &app.ServiceId, &app.ResourceId, &app.BookingPageId,
			&app.Title, &app.Description, &app.StartTime, &app.EndTime, &app.Timezone, &app.Location, &app.LocationType, &app.Status,
			&app.CancellationReason, &app.CancelledBy, &app.CancelledAt, &app.ConfirmedAt, &app.CheckedInAt, &app.CompletedAt,
			&app.MeetingUrl, &app.CalendarEventId, &app.Notes, &app.InternalNotes, &app.CustomFields, &app.Metadata, &app.CreatedAt, &app.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan appointment: " + err.Error())
		}
		appointments = append(appointments, &app)
	}

	pagination := shared.PageResponse{
		Page:       req.Page,
		Limit:      req.Limit,
		TotalRows:  total,
		TotalPages: int(math.Ceil(float64(total) / float64(req.Limit))),
	}

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: appointments,
		Pagination:   pagination,
	}, nil
}

//encore:api auth method=GET path=/appointments/:id
func GetAppointment(ctx context.Context, id string) (*dto.GetAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var app entities.Appointment
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, staff_id, service_id, resource_id, booking_page_id,
		       title, description, start_time, end_time, timezone, location, location_type, status,
		       cancellation_reason, cancelled_by, cancelled_at, confirmed_at, checked_in_at, completed_at,
		       meeting_url, calendar_event_id, notes, internal_notes, custom_fields, metadata, created_at, updated_at
		FROM appointments
		WHERE id = $1 AND deleted_at IS NULL
		  AND organization_id IN (SELECT organization_id FROM members WHERE user_id = $2 AND deleted_at IS NULL)
	`, id, userID).Scan(
		&app.Id, &app.OrganizationId, &app.CustomerId, &app.StaffId, &app.ServiceId, &app.ResourceId, &app.BookingPageId,
		&app.Title, &app.Description, &app.StartTime, &app.EndTime, &app.Timezone, &app.Location, &app.LocationType, &app.Status,
		&app.CancellationReason, &app.CancelledBy, &app.CancelledAt, &app.ConfirmedAt, &app.CheckedInAt, &app.CompletedAt,
		&app.MeetingUrl, &app.CalendarEventId, &app.Notes, &app.InternalNotes, &app.CustomFields, &app.Metadata, &app.CreatedAt, &app.UpdatedAt,
	)
	if err == sql.ErrNoRows {
		return nil, errors.New("appointment not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to get appointment: " + err.Error())
	}

	return &dto.GetAppointmentResponse{
		Code:        200,
		Message:     "appointment retrieved successfully",
		Appointment: &app,
	}, nil
}

//encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	_, err := shared.IncomingNotificationEventManager.Publish(ctx, &entities.IncomingNotificationEvent{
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
