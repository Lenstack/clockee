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

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	if req.OrganizationId != "" {
		orgID = req.OrganizationId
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

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify organization membership
	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userID, req.OrganizationId).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("unauthorized access to organization")
	} else if err != nil {
		return nil, errors.New("failed to verify organization: " + err.Error())
	}

	// Verify service exists
	var serviceID string
	err = databaseManager.QueryRow(ctx, `
		SELECT id FROM services WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, req.ServiceId, orgID).Scan(&serviceID)
	if err == sql.ErrNoRows {
		return nil, errors.New("service not found")
	} else if err != nil {
		return nil, errors.New("failed to verify service: " + err.Error())
	}

	appointmentID := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO appointments (
			id, organization_id, customer_id, staff_id, service_id, resource_id,
			title, description, start_time, end_time, timezone, location, location_type,
			status, notes, custom_fields, metadata, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
	`, appointmentID, orgID, req.CustomerId, req.StaffId, req.ServiceId, req.ResourceId,
		req.Title, req.Description, req.StartTime, req.EndTime, req.Timezone, req.Location, req.LocationType,
		"scheduled", req.Notes, req.CustomFields, req.Metadata, now, now)
	if err != nil {
		return nil, errors.New("failed to create appointment: " + err.Error())
	}

	// Publish notification event
	_, err = shared.IncomingNotificationEventManager.Publish(ctx, &entities.IncomingNotificationEvent{
		Id: uuid.New().String(),
	})
	if err != nil {
		rlog.Error("failed to publish appointment notification", "error", err)
	}

	// Invalidate cache
	UserAppointmentsCache.Delete(ctx, auth.UID(userID))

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

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify appointment exists and user has access
	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT a.organization_id FROM appointments a
		INNER JOIN members m ON a.organization_id = m.organization_id
		WHERE a.id = $1 AND m.user_id = $2 AND a.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("appointment not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify appointment: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET
			staff_id = COALESCE($1, staff_id),
			start_time = COALESCE($2, start_time),
			end_time = COALESCE($3, end_time),
			location = COALESCE($4, location),
			location_type = COALESCE($5, location_type),
			notes = COALESCE($6, notes),
			internal_notes = COALESCE($7, internal_notes),
			custom_fields = COALESCE($8, custom_fields),
			updated_at = $9
		WHERE id = $10 AND deleted_at IS NULL
	`, req.StaffId, req.StartTime, req.EndTime, req.Location, req.LocationType,
		req.Notes, req.InternalNotes, req.CustomFields, now, id)
	if err != nil {
		return nil, errors.New("failed to update appointment: " + err.Error())
	}

	UserAppointmentsCache.Delete(ctx, auth.UID(userID))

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

	// Verify appointment exists and user has access
	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT a.organization_id FROM appointments a
		INNER JOIN members m ON a.organization_id = m.organization_id
		WHERE a.id = $1 AND m.user_id = $2 AND a.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("appointment not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify appointment: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET deleted_at = $1, updated_at = $1 WHERE id = $2
	`, now, id)
	if err != nil {
		return nil, errors.New("failed to delete appointment: " + err.Error())
	}

	UserAppointmentsCache.Delete(ctx, auth.UID(userID))

	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/cancel
func CancelAppointment(ctx context.Context, id string, req *dto.CancelAppointmentRequest) (*dto.CancelAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT a.organization_id FROM appointments a
		INNER JOIN members m ON a.organization_id = m.organization_id
		WHERE a.id = $1 AND m.user_id = $2 AND a.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("appointment not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify appointment: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET
			status = 'cancelled',
			cancellation_reason = $1,
			cancelled_by = $2,
			cancelled_at = $3,
			updated_at = $3
		WHERE id = $4 AND deleted_at IS NULL
	`, req.Reason, userID, now, id)
	if err != nil {
		return nil, errors.New("failed to cancel appointment: " + err.Error())
	}

	UserAppointmentsCache.Delete(ctx, auth.UID(userID))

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

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT a.organization_id FROM appointments a
		INNER JOIN members m ON a.organization_id = m.organization_id
		WHERE a.id = $1 AND m.user_id = $2 AND a.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("appointment not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify appointment: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET
			status = 'confirmed',
			confirmed_at = $1,
			updated_at = $1
		WHERE id = $2 AND deleted_at IS NULL
	`, now, id)
	if err != nil {
		return nil, errors.New("failed to confirm appointment: " + err.Error())
	}

	UserAppointmentsCache.Delete(ctx, auth.UID(userID))

	return &dto.ConfirmAppointmentResponse{
		Code:    200,
		Message: "appointment confirmed successfully",
	}, nil
}

//encore:api auth method=GET path=/availabilities/:staffId
func CheckAvailability(ctx context.Context, staffId string, req *dto.CheckAvailabilityRequest) (*dto.CheckAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Try cache first
	cached, err := StaffAvailabilityCache.Get(ctx, staffId)
	if err == nil && cached != nil {
		return &dto.CheckAvailabilityResponse{
			Code:           200,
			Message:        "availability retrieved successfully",
			Availabilities: cached.Availabilities,
			Exceptions:     cached.Exceptions,
		}, nil
	}

	// Query availabilities
	rows, err := databaseManager.Query(ctx, `
		SELECT id, staff_id, day_of_week, start_time, end_time, is_available, created_at, updated_at
		FROM availabilities
		WHERE staff_id = $1 AND deleted_at IS NULL
		ORDER BY day_of_week, start_time
	`, staffId)
	if err != nil {
		return nil, errors.New("failed to query availabilities: " + err.Error())
	}
	defer rows.Close()

	var availabilities []*entities.Availability
	for rows.Next() {
		var a entities.Availability
		err = rows.Scan(&a.Id, &a.StaffId, &a.DayOfWeek, &a.StartTime, &a.EndTime, &a.IsAvailable, &a.CreatedAt, &a.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan availability: " + err.Error())
		}
		availabilities = append(availabilities, &a)
	}

	// Query exceptions
	exRows, err := databaseManager.Query(ctx, `
		SELECT id, staff_id, date, start_time, end_time, is_available, reason, created_at, updated_at
		FROM availability_exceptions
		WHERE staff_id = $1 AND deleted_at IS NULL
		ORDER BY date
	`, staffId)
	if err != nil {
		return nil, errors.New("failed to query exceptions: " + err.Error())
	}
	defer exRows.Close()

	var exceptions []*entities.AvailabilityException
	for exRows.Next() {
		var ex entities.AvailabilityException
		err = exRows.Scan(&ex.Id, &ex.StaffId, &ex.Date, &ex.StartTime, &ex.EndTime, &ex.IsAvailable, &ex.Reason, &ex.CreatedAt, &ex.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan exception: " + err.Error())
		}
		exceptions = append(exceptions, &ex)
	}

	// Cache the result
	StaffAvailabilityCache.Set(ctx, staffId, CachedAvailability{
		Availabilities: availabilities,
		Exceptions:     exceptions,
	})

	return &dto.CheckAvailabilityResponse{
		Code:           200,
		Message:        "availability retrieved successfully",
		Availabilities: availabilities,
		Exceptions:     exceptions,
	}, nil
}

//encore:api auth method=POST path=/availabilities
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify staff exists and user has access
	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT s.organization_id FROM staff s
		INNER JOIN members m ON s.organization_id = m.organization_id
		WHERE s.id = $1 AND m.user_id = $2 AND s.deleted_at IS NULL AND m.deleted_at IS NULL
	`, req.StaffId, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("staff not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify staff: " + err.Error())
	}

	availabilityID := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO availabilities (id, staff_id, day_of_week, start_time, end_time, is_available, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, availabilityID, req.StaffId, req.DayOfWeek, req.StartTime, req.EndTime, req.IsAvailable, now, now)
	if err != nil {
		return nil, errors.New("failed to create availability: " + err.Error())
	}

	// Invalidate cache
	StaffAvailabilityCache.Delete(ctx, req.StaffId)

	return &dto.CreateAvailabilityResponse{
		Code:    200,
		Message: "availability created successfully",
	}, nil
}

//encore:api auth method=POST path=/availabilities/exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT s.organization_id FROM staff s
		INNER JOIN members m ON s.organization_id = m.organization_id
		WHERE s.id = $1 AND m.user_id = $2 AND s.deleted_at IS NULL AND m.deleted_at IS NULL
	`, req.StaffId, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("staff not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify staff: " + err.Error())
	}

	exceptionID := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO availability_exceptions (id, staff_id, date, start_time, end_time, is_available, reason, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`, exceptionID, req.StaffId, req.Date, req.StartTime, req.EndTime, req.IsAvailable, req.Reason, now, now)
	if err != nil {
		return nil, errors.New("failed to create exception: " + err.Error())
	}

	StaffAvailabilityCache.Delete(ctx, req.StaffId)

	return &dto.CreateAvailabilityExceptionResponse{
		Code:        200,
		Message:     "availability exception created successfully",
		ExceptionId: exceptionID,
	}, nil
}

//encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var orgID string
	if req.OrganizationId != "" {
		orgID = req.OrganizationId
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

	// Try cache first
	cached, err := OrganizationServicesCache.Get(ctx, orgID)
	if err == nil && cached != nil {
		return &dto.GetServicesResponse{
			Code:     200,
			Message:  "services retrieved successfully",
			Services: cached.Services,
		}, nil
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, slug, description, duration, buffer_before, buffer_after,
		       price, currency, color, is_active, is_public, created_at, updated_at
		FROM services
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name
	`, orgID)
	if err != nil {
		return nil, errors.New("failed to query services: " + err.Error())
	}
	defer rows.Close()

	var services []*entities.Service
	for rows.Next() {
		var s entities.Service
		err = rows.Scan(&s.Id, &s.OrganizationId, &s.Name, &s.Slug, &s.Description, &s.Duration, &s.BufferBefore, &s.BufferAfter,
			&s.Price, &s.Currency, &s.Color, &s.IsActive, &s.IsPublic, &s.CreatedAt, &s.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan service: " + err.Error())
		}
		services = append(services, &s)
	}

	// Cache the result
	OrganizationServicesCache.Set(ctx, orgID, CachedServices{Services: services})

	return &dto.GetServicesResponse{
		Code:     200,
		Message:  "services retrieved successfully",
		Services: services,
	}, nil
}

//encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userID, req.OrganizationId).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("unauthorized access to organization")
	} else if err != nil {
		return nil, errors.New("failed to verify organization: " + err.Error())
	}

	serviceID := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO services (id, organization_id, name, slug, description, duration, buffer_before, buffer_after,
		                      price, currency, color, is_active, is_public, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
	`, serviceID, orgID, req.Name, req.Slug, req.Description, req.Duration, req.BufferBefore, req.BufferAfter,
		req.Price, req.Currency, req.Color, req.IsActive, req.IsPublic, now, now)
	if err != nil {
		return nil, errors.New("failed to create service: " + err.Error())
	}

	OrganizationServicesCache.Delete(ctx, orgID)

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

	var s entities.Service
	err := databaseManager.QueryRow(ctx, `
		SELECT s.id, s.organization_id, s.name, s.slug, s.description, s.duration, s.buffer_before, s.buffer_after,
		       s.price, s.currency, s.color, s.is_active, s.is_public, s.created_at, s.updated_at
		FROM services s
		INNER JOIN members m ON s.organization_id = m.organization_id
		WHERE s.id = $1 AND m.user_id = $2 AND s.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&s.Id, &s.OrganizationId, &s.Name, &s.Slug, &s.Description, &s.Duration, &s.BufferBefore, &s.BufferAfter,
		&s.Price, &s.Currency, &s.Color, &s.IsActive, &s.IsPublic, &s.CreatedAt, &s.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, errors.New("service not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to get service: " + err.Error())
	}

	return &dto.GetServiceResponse{
		Code:    200,
		Message: "service retrieved successfully",
		Service: &s,
	}, nil
}

//encore:api auth method=PUT path=/services/:id
func UpdateService(ctx context.Context, id string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT s.organization_id FROM services s
		INNER JOIN members m ON s.organization_id = m.organization_id
		WHERE s.id = $1 AND m.user_id = $2 AND s.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("service not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify service: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE services SET
			name = COALESCE($1, name),
			description = COALESCE($2, description),
			duration = COALESCE($3, duration),
			price = COALESCE($4, price),
			is_active = COALESCE($5, is_active),
			is_public = COALESCE($6, is_public),
			updated_at = $7
		WHERE id = $8 AND deleted_at IS NULL
	`, req.Name, req.Description, req.Duration, req.Price, req.IsActive, req.IsPublic, now, id)
	if err != nil {
		return nil, errors.New("failed to update service: " + err.Error())
	}

	OrganizationServicesCache.Delete(ctx, orgID)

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

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT s.organization_id FROM services s
		INNER JOIN members m ON s.organization_id = m.organization_id
		WHERE s.id = $1 AND m.user_id = $2 AND s.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("service not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify service: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE services SET deleted_at = $1, updated_at = $1 WHERE id = $2
	`, now, id)
	if err != nil {
		return nil, errors.New("failed to delete service: " + err.Error())
	}

	OrganizationServicesCache.Delete(ctx, orgID)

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

	var r entities.Resource
	err := databaseManager.QueryRow(ctx, `
		SELECT r.id, r.organization_id, r.name, r.type, r.description, r.capacity, r.location, r.is_active, r.created_at, r.updated_at
		FROM resources r
		INNER JOIN members m ON r.organization_id = m.organization_id
		WHERE r.id = $1 AND m.user_id = $2 AND r.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&r.Id, &r.OrganizationId, &r.Name, &r.Type, &r.Description, &r.Capacity, &r.Location, &r.IsActive, &r.CreatedAt, &r.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, errors.New("resource not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to get resource: " + err.Error())
	}

	return &dto.GetResourceResponse{
		Code:     200,
		Message:  "resource retrieved successfully",
		Resource: &r,
	}, nil
}

//encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var orgID string
	if req.OrganizationId != "" {
		orgID = req.OrganizationId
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

	cached, err := OrganizationResourcesCache.Get(ctx, orgID)
	if err == nil && cached != nil {
		return &dto.GetResourcesResponse{
			Code:      200,
			Message:   "resources retrieved successfully",
			Resources: cached.Resources,
		}, nil
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, type, description, capacity, location, is_active, created_at, updated_at
		FROM resources
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name
	`, orgID)
	if err != nil {
		return nil, errors.New("failed to query resources: " + err.Error())
	}
	defer rows.Close()

	var resources []*entities.Resource
	for rows.Next() {
		var r entities.Resource
		err = rows.Scan(&r.Id, &r.OrganizationId, &r.Name, &r.Type, &r.Description, &r.Capacity, &r.Location, &r.IsActive, &r.CreatedAt, &r.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan resource: " + err.Error())
		}
		resources = append(resources, &r)
	}

	OrganizationResourcesCache.Set(ctx, orgID, CachedResources{Resources: resources})

	return &dto.GetResourcesResponse{
		Code:      200,
		Message:   "resources retrieved successfully",
		Resources: resources,
	}, nil
}

//encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
	`, userID, req.OrganizationId).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("unauthorized access to organization")
	} else if err != nil {
		return nil, errors.New("failed to verify organization: " + err.Error())
	}

	resourceID := uuid.New().String()
	now := time.Now()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO resources (id, organization_id, name, type, description, capacity, location, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`, resourceID, orgID, req.Name, req.Type, req.Description, req.Capacity, req.Location, req.IsActive, now, now)
	if err != nil {
		return nil, errors.New("failed to create resource: " + err.Error())
	}

	OrganizationResourcesCache.Delete(ctx, orgID)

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

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT r.organization_id FROM resources r
		INNER JOIN members m ON r.organization_id = m.organization_id
		WHERE r.id = $1 AND m.user_id = $2 AND r.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("resource not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify resource: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE resources SET
			name = COALESCE($1, name),
			type = COALESCE($2, type),
			description = COALESCE($3, description),
			capacity = COALESCE($4, capacity),
			location = COALESCE($5, location),
			is_active = COALESCE($6, is_active),
			updated_at = $7
		WHERE id = $8 AND deleted_at IS NULL
	`, req.Name, req.Type, req.Description, req.Capacity, req.Location, req.IsActive, now, id)
	if err != nil {
		return nil, errors.New("failed to update resource: " + err.Error())
	}

	OrganizationResourcesCache.Delete(ctx, orgID)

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

	var orgID string
	err := databaseManager.QueryRow(ctx, `
		SELECT r.organization_id FROM resources r
		INNER JOIN members m ON r.organization_id = m.organization_id
		WHERE r.id = $1 AND m.user_id = $2 AND r.deleted_at IS NULL AND m.deleted_at IS NULL
	`, id, userID).Scan(&orgID)
	if err == sql.ErrNoRows {
		return nil, errors.New("resource not found or unauthorized")
	} else if err != nil {
		return nil, errors.New("failed to verify resource: " + err.Error())
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		UPDATE resources SET deleted_at = $1, updated_at = $1 WHERE id = $2
	`, now, id)
	if err != nil {
		return nil, errors.New("failed to delete resource: " + err.Error())
	}

	OrganizationResourcesCache.Delete(ctx, orgID)

	return &dto.DeleteResourceResponse{
		Code:    200,
		Message: "resource deleted successfully",
	}, nil
}
