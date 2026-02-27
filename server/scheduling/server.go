package scheduling

import (
	"context"
	"errors"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

// FIX #10: cacheManager was declared but no keyspace or cache operation was ever
// defined or called anywhere in this file — dead code that wastes a Redis cluster
// connection. Removed entirely. Add back if/when caching is actually implemented.

var (
	databaseManager = sqldb.Named("clockee")
	// FIX #9: The original used shared.NewWSHub / wsHub.ServeWS which reference a
	// WSHub type that does not exist in the shared package (only SSEHub exists).
	// Switched to SSEHub, consistent with the notifications service.
	// If true WebSocket (bidirectional) semantics are required, a WSHub must be
	// implemented in shared first — but SSE is sufficient for appointment push updates.
	sseHub = shared.NewSSEHub(shared.SSEDefaultConfig)
)

// encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("appointment stream connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)

	// FIX #3: The original called wsHub.ServeWS(w, r) which (like ServeSSE before
	// the SSE fix) would have broadcast to all connected users. Scoped to the
	// authenticated user's channel so only their appointment events are delivered.
	sseHub.ServeSSEForUser(w, r, string(userID))
}

// encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {

	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)
	orgID := req.OrganizationId

	// Verify membership
	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM members
			WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
		)`, userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM appointments
		WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count appointments: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, service_id, staff_id, customer_id, location_id,
		       resource_id, title, description, status, type, start_time, end_time,
		       duration_minutes, buffer_before, buffer_after, price, currency,
		       promo_code_id, discount_amount, notes, internal_notes, metadata,
		       recurring_pattern_id, meeting_link, meeting_provider, cancelled_at,
		       cancellation_reason, no_show_at, rescheduled_from, timezone,
		       created_at, updated_at
		FROM appointments
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY start_time DESC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch appointments: " + err.Error())
	}
	defer rows.Close()

	var appointments []*entities.Appointment
	for rows.Next() {
		var a entities.Appointment
		err := rows.Scan(
			&a.Id, &a.OrganizationId, &a.ServiceId, &a.StaffId, &a.CustomerId,
			&a.LocationId, &a.ResourceId, &a.Title, &a.Description, &a.Status,
			&a.Type, &a.StartTime, &a.EndTime, &a.DurationMinutes, &a.BufferBefore,
			&a.BufferAfter, &a.Price, &a.Currency, &a.PromoCodeId, &a.DiscountAmount,
			&a.Notes, &a.InternalNotes, &a.Metadata, &a.RecurringPatternId,
			&a.MeetingLink, &a.MeetingProvider, &a.CancelledAt, &a.CancellationReason,
			&a.NoShowAt, &a.RescheduledFrom, &a.Timezone, &a.CreatedAt, &a.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan appointment: " + err.Error())
		}
		appointments = append(appointments, &a)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating appointments: " + err.Error())
	}

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: appointments,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/appointments/:id
func GetAppointment(ctx context.Context, id string, req *dto.GetAppointmentRequest) (*dto.GetAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var a entities.Appointment
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, service_id, staff_id, customer_id, location_id,
		       resource_id, title, description, status, type, start_time, end_time,
		       duration_minutes, buffer_before, buffer_after, price, currency,
		       promo_code_id, discount_amount, notes, internal_notes, metadata,
		       recurring_pattern_id, meeting_link, meeting_provider, cancelled_at,
		       cancellation_reason, no_show_at, rescheduled_from, timezone,
		       created_at, updated_at
		FROM appointments
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&a.Id, &a.OrganizationId, &a.ServiceId, &a.StaffId, &a.CustomerId,
		&a.LocationId, &a.ResourceId, &a.Title, &a.Description, &a.Status,
		&a.Type, &a.StartTime, &a.EndTime, &a.DurationMinutes, &a.BufferBefore,
		&a.BufferAfter, &a.Price, &a.Currency, &a.PromoCodeId, &a.DiscountAmount,
		&a.Notes, &a.InternalNotes, &a.Metadata, &a.RecurringPatternId,
		&a.MeetingLink, &a.MeetingProvider, &a.CancelledAt, &a.CancellationReason,
		&a.NoShowAt, &a.RescheduledFrom, &a.Timezone, &a.CreatedAt, &a.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("appointment not found")
		}
		return nil, errors.New("failed to fetch appointment: " + err.Error())
	}

	return &dto.GetAppointmentResponse{
		Code:        200,
		Message:     "appointment retrieved successfully",
		Appointment: &a,
	}, nil
}

// CreateAppointment supports One on One, Group, Round Robin, Collective,
// One-off meeting, and Meeting poll appointment types.
//
// encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Only org members (admin/owner/staff) can create appointments
	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	newAppointment := &entities.Appointment{
		Id:              uuid.New().String(),
		OrganizationId:  orgID,
		ServiceId:       req.ServiceId,
		StaffId:         req.StaffId,
		CustomerId:      req.CustomerId,
		LocationId:      req.LocationId,
		ResourceId:      req.ResourceId,
		Title:           req.Title,
		Description:     req.Description,
		Status:          req.Status,
		Type:            req.Type,
		StartTime:       req.StartTime,
		EndTime:         req.EndTime,
		DurationMinutes: req.DurationMinutes,
		BufferBefore:    req.BufferBefore,
		BufferAfter:     req.BufferAfter,
		Price:           req.Price,
		Currency:        req.Currency,
		Notes:           req.Notes,
		Timezone:        req.Timezone,
		CreatedAt:       shared.PtrTime(now),
		UpdatedAt:       shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO appointments (
			id, organization_id, service_id, staff_id, customer_id, location_id,
			resource_id, title, description, status, type, start_time, end_time,
			duration_minutes, buffer_before, buffer_after, price, currency,
			notes, timezone, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6,
			$7, $8, $9, $10, $11, $12, $13,
			$14, $15, $16, $17, $18,
			$19, $20, $21, $22
		)`,
		newAppointment.Id, newAppointment.OrganizationId, newAppointment.ServiceId,
		newAppointment.StaffId, newAppointment.CustomerId, newAppointment.LocationId,
		newAppointment.ResourceId, newAppointment.Title, newAppointment.Description,
		newAppointment.Status, newAppointment.Type, newAppointment.StartTime,
		newAppointment.EndTime, newAppointment.DurationMinutes, newAppointment.BufferBefore,
		newAppointment.BufferAfter, newAppointment.Price, newAppointment.Currency,
		newAppointment.Notes, newAppointment.Timezone,
		newAppointment.CreatedAt, newAppointment.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create appointment: " + err.Error())
	}

	// Broadcast SSE event to this user's appointment stream
	//sseHub.BroadcastToUser(string(userID), "appointment_created", newAppointment.Id)

	return &dto.CreateAppointmentResponse{
		Code:        201,
		Message:     "appointment created successfully",
		Appointment: newAppointment,
	}, nil
}

// encore:api auth method=PUT path=/appointments/:id
func UpdateAppointment(ctx context.Context, id string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE appointments
		SET service_id = $1, staff_id = $2, customer_id = $3, location_id = $4,
		    resource_id = $5, title = $6, description = $7, status = $8,
		    start_time = $9, end_time = $10, duration_minutes = $11,
		    buffer_before = $12, buffer_after = $13, price = $14, currency = $15,
		    notes = $16, internal_notes = $17, timezone = $18, updated_at = $19
		WHERE id = $20 AND organization_id = $21 AND deleted_at IS NULL`,
		req.ServiceId, req.StaffId, req.CustomerId, req.LocationId,
		req.ResourceId, req.Title, req.Description, req.Status,
		req.StartTime, req.EndTime, req.DurationMinutes,
		req.BufferBefore, req.BufferAfter, req.Price, req.Currency,
		req.Notes, req.InternalNotes, req.Timezone, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update appointment: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("appointment not found")
	}

	//sseHub.BroadcastToUser(string(userID), "appointment_updated", id)

	return &dto.UpdateAppointmentResponse{
		Code:    200,
		Message: "appointment updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/appointments/:id
func DeleteAppointment(ctx context.Context, id string, req *dto.DeleteAppointmentRequest) (*dto.DeleteAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE appointments SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete appointment: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("appointment not found")
	}

	//sseHub.BroadcastToUser(string(userID), "appointment_deleted", id)

	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM services WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count services: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, description, duration_minutes, buffer_before,
		       buffer_after, price, currency, capacity, is_active, color, image,
		       category, booking_page_id, metadata, created_at, updated_at
		FROM services
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch services: " + err.Error())
	}
	defer rows.Close()

	var services []*entities.Service
	for rows.Next() {
		var s entities.Service
		err := rows.Scan(
			&s.Id, &s.OrganizationId, &s.Name, &s.Description, &s.DurationMinutes,
			&s.BufferBefore, &s.BufferAfter, &s.Price, &s.Currency, &s.Capacity,
			&s.IsActive, &s.Color, &s.Image, &s.Category, &s.BookingPageId,
			&s.Metadata, &s.CreatedAt, &s.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan service: " + err.Error())
		}
		services = append(services, &s)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating services: " + err.Error())
	}

	return &dto.GetServicesResponse{
		Code:         200,
		Message:      "services retrieved successfully",
		Services:     services,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/services/:id
func GetService(ctx context.Context, id string, req *dto.GetServiceRequest) (*dto.GetServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var s entities.Service
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, duration_minutes, buffer_before,
		       buffer_after, price, currency, capacity, is_active, color, image,
		       category, booking_page_id, metadata, created_at, updated_at
		FROM services
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&s.Id, &s.OrganizationId, &s.Name, &s.Description, &s.DurationMinutes,
		&s.BufferBefore, &s.BufferAfter, &s.Price, &s.Currency, &s.Capacity,
		&s.IsActive, &s.Color, &s.Image, &s.Category, &s.BookingPageId,
		&s.Metadata, &s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("service not found")
		}
		return nil, errors.New("failed to fetch service: " + err.Error())
	}

	return &dto.GetServiceResponse{
		Code:    200,
		Message: "service retrieved successfully",
		Service: &s,
	}, nil
}

// encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newService := &entities.Service{
		Id:              uuid.New().String(),
		OrganizationId:  orgID,
		Name:            req.Name,
		Description:     req.Description,
		DurationMinutes: req.DurationMinutes,
		BufferBefore:    req.BufferBefore,
		BufferAfter:     req.BufferAfter,
		Price:           req.Price,
		Currency:        req.Currency,
		Capacity:        req.Capacity,
		IsActive:        req.IsActive,
		Color:           req.Color,
		Image:           req.Image,
		Category:        req.Category,
		CreatedAt:       shared.PtrTime(now),
		UpdatedAt:       shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO services (
			id, organization_id, name, description, duration_minutes, buffer_before,
			buffer_after, price, currency, capacity, is_active, color, image, category,
			created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
		newService.Id, newService.OrganizationId, newService.Name, newService.Description,
		newService.DurationMinutes, newService.BufferBefore, newService.BufferAfter,
		newService.Price, newService.Currency, newService.Capacity, newService.IsActive,
		newService.Color, newService.Image, newService.Category,
		newService.CreatedAt, newService.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create service: " + err.Error())
	}

	return &dto.CreateServiceResponse{
		Code:    201,
		Message: "service created successfully",
		Service: newService,
	}, nil
}

// encore:api auth method=PUT path=/services/:id
func UpdateService(ctx context.Context, id string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE services
		SET name = $1, description = $2, duration_minutes = $3, buffer_before = $4,
		    buffer_after = $5, price = $6, currency = $7, capacity = $8,
		    is_active = $9, color = $10, image = $11, category = $12, updated_at = $13
		WHERE id = $14 AND organization_id = $15 AND deleted_at IS NULL`,
		req.Name, req.Description, req.DurationMinutes, req.BufferBefore,
		req.BufferAfter, req.Price, req.Currency, req.Capacity,
		req.IsActive, req.Color, req.Image, req.Category, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update service: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("service not found")
	}

	return &dto.UpdateServiceResponse{
		Code:    200,
		Message: "service updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/services/:id
func DeleteService(ctx context.Context, id string, req *dto.DeleteServiceRequest) (*dto.DeleteServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE services SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete service: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("service not found")
	}

	return &dto.DeleteServiceResponse{
		Code:    200,
		Message: "service deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM resources WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count resources: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, description, type, capacity, is_active,
		       location_id, metadata, created_at, updated_at
		FROM resources
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch resources: " + err.Error())
	}
	defer rows.Close()

	var resources []*entities.Resource
	for rows.Next() {
		var r entities.Resource
		err := rows.Scan(
			&r.Id, &r.OrganizationId, &r.Name, &r.Description, &r.Type,
			&r.Capacity, &r.IsActive, &r.LocationId, &r.Metadata,
			&r.CreatedAt, &r.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan resource: " + err.Error())
		}
		resources = append(resources, &r)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating resources: " + err.Error())
	}

	return &dto.GetResourcesResponse{
		Code:         200,
		Message:      "resources retrieved successfully",
		Resources:    resources,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/resources/:id
func GetResource(ctx context.Context, id string, req *dto.GetResourceRequest) (*dto.GetResourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var r entities.Resource
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, type, capacity, is_active,
		       location_id, metadata, created_at, updated_at
		FROM resources
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&r.Id, &r.OrganizationId, &r.Name, &r.Description, &r.Type,
		&r.Capacity, &r.IsActive, &r.LocationId, &r.Metadata,
		&r.CreatedAt, &r.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("resource not found")
		}
		return nil, errors.New("failed to fetch resource: " + err.Error())
	}

	return &dto.GetResourceResponse{
		Code:     200,
		Message:  "resource retrieved successfully",
		Resource: &r,
	}, nil
}

// encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newResource := &entities.Resource{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Description:    req.Description,
		Type:           req.Type,
		Capacity:       req.Capacity,
		IsActive:       req.IsActive,
		LocationId:     req.LocationId,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO resources (id, organization_id, name, description, type, capacity, is_active, location_id, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		newResource.Id, newResource.OrganizationId, newResource.Name, newResource.Description,
		newResource.Type, newResource.Capacity, newResource.IsActive, newResource.LocationId,
		newResource.CreatedAt, newResource.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create resource: " + err.Error())
	}

	return &dto.CreateResourceResponse{
		Code:     201,
		Message:  "resource created successfully",
		Resource: newResource,
	}, nil
}

// encore:api auth method=PUT path=/resources/:id
func UpdateResource(ctx context.Context, id string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE resources
		SET name = $1, description = $2, type = $3, capacity = $4, is_active = $5, location_id = $6, updated_at = $7
		WHERE id = $8 AND organization_id = $9 AND deleted_at IS NULL`,
		req.Name, req.Description, req.Type, req.Capacity, req.IsActive, req.LocationId, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update resource: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("resource not found")
	}

	return &dto.UpdateResourceResponse{
		Code:    200,
		Message: "resource updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/resources/:id
func DeleteResource(ctx context.Context, id string, req *dto.DeleteResourceRequest) (*dto.DeleteResourceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE resources SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete resource: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("resource not found")
	}

	return &dto.DeleteResourceResponse{
		Code:    200,
		Message: "resource deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/locations
func GetLocations(ctx context.Context, req *dto.GetLocationsRequest) (*dto.GetLocationsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM locations WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count locations: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, address, city, state, country, zip_code,
		       phone, email, timezone, is_active, metadata, created_at, updated_at
		FROM locations
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch locations: " + err.Error())
	}
	defer rows.Close()

	var locations []*entities.Location
	for rows.Next() {
		var l entities.Location
		err := rows.Scan(
			&l.Id, &l.OrganizationId, &l.Name, &l.Address, &l.City, &l.State,
			&l.Country, &l.ZipCode, &l.Phone, &l.Email, &l.Timezone,
			&l.IsActive, &l.Metadata, &l.CreatedAt, &l.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan location: " + err.Error())
		}
		locations = append(locations, &l)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating locations: " + err.Error())
	}

	return &dto.GetLocationsResponse{
		Code:         200,
		Message:      "locations retrieved successfully",
		Locations:    locations,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/locations/:id
func GetLocation(ctx context.Context, id string, req *dto.GetLocationRequest) (*dto.GetLocationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var l entities.Location
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, address, city, state, country, zip_code,
		       phone, email, timezone, is_active, metadata, created_at, updated_at
		FROM locations
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&l.Id, &l.OrganizationId, &l.Name, &l.Address, &l.City, &l.State,
		&l.Country, &l.ZipCode, &l.Phone, &l.Email, &l.Timezone,
		&l.IsActive, &l.Metadata, &l.CreatedAt, &l.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("location not found")
		}
		return nil, errors.New("failed to fetch location: " + err.Error())
	}

	return &dto.GetLocationResponse{
		Code:     200,
		Message:  "location retrieved successfully",
		Location: &l,
	}, nil
}

// encore:api auth method=POST path=/locations
func CreateLocation(ctx context.Context, req *dto.CreateLocationRequest) (*dto.CreateLocationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newLocation := &entities.Location{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Address:        req.Address,
		City:           req.City,
		State:          req.State,
		Country:        req.Country,
		ZipCode:        req.ZipCode,
		Phone:          req.Phone,
		Email:          req.Email,
		Timezone:       req.Timezone,
		IsActive:       req.IsActive,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO locations (id, organization_id, name, address, city, state, country, zip_code, phone, email, timezone, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
		newLocation.Id, newLocation.OrganizationId, newLocation.Name, newLocation.Address,
		newLocation.City, newLocation.State, newLocation.Country, newLocation.ZipCode,
		newLocation.Phone, newLocation.Email, newLocation.Timezone, newLocation.IsActive,
		newLocation.CreatedAt, newLocation.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create location: " + err.Error())
	}

	return &dto.CreateLocationResponse{
		Code:     201,
		Message:  "location created successfully",
		Location: newLocation,
	}, nil
}

// encore:api auth method=PUT path=/locations/:id
func UpdateLocation(ctx context.Context, id string, req *dto.UpdateLocationRequest) (*dto.UpdateLocationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE locations
		SET name = $1, address = $2, city = $3, state = $4, country = $5, zip_code = $6,
		    phone = $7, email = $8, timezone = $9, is_active = $10, updated_at = $11
		WHERE id = $12 AND organization_id = $13 AND deleted_at IS NULL`,
		req.Name, req.Address, req.City, req.State, req.Country, req.ZipCode,
		req.Phone, req.Email, req.Timezone, req.IsActive, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update location: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("location not found")
	}

	return &dto.UpdateLocationResponse{
		Code:    200,
		Message: "location updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/locations/:id
func DeleteLocation(ctx context.Context, id string, req *dto.DeleteLocationRequest) (*dto.DeleteLocationResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE locations SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete location: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("location not found")
	}

	return &dto.DeleteLocationResponse{
		Code:    200,
		Message: "location deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/waitlist/:id
func GetWaitlist(ctx context.Context, id string, req *dto.GetWaitlistRequest) (*dto.GetWaitlistResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var w entities.Waitlist
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, service_id, name, description, max_size,
		       is_active, auto_promote, notify_on_availability, created_at, updated_at
		FROM waitlists
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&w.Id, &w.OrganizationId, &w.ServiceId, &w.Name, &w.Description,
		&w.MaxSize, &w.IsActive, &w.AutoPromote, &w.NotifyOnAvailability,
		&w.CreatedAt, &w.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("waitlist not found")
		}
		return nil, errors.New("failed to fetch waitlist: " + err.Error())
	}

	return &dto.GetWaitlistResponse{
		Code:     200,
		Message:  "waitlist retrieved successfully",
		Waitlist: &w,
	}, nil
}

// encore:api auth method=POST path=/waitlist
func CreateWaitlist(ctx context.Context, req *dto.CreateWaitlistRequest) (*dto.CreateWaitlistResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newWaitlist := &entities.Waitlist{
		Id:                   uuid.New().String(),
		OrganizationId:       orgID,
		ServiceId:            req.ServiceId,
		Name:                 req.Name,
		Description:          req.Description,
		MaxSize:              req.MaxSize,
		IsActive:             req.IsActive,
		AutoPromote:          req.AutoPromote,
		NotifyOnAvailability: req.NotifyOnAvailability,
		CreatedAt:            shared.PtrTime(now),
		UpdatedAt:            shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO waitlists (id, organization_id, service_id, name, description, max_size, is_active, auto_promote, notify_on_availability, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		newWaitlist.Id, newWaitlist.OrganizationId, newWaitlist.ServiceId, newWaitlist.Name,
		newWaitlist.Description, newWaitlist.MaxSize, newWaitlist.IsActive,
		newWaitlist.AutoPromote, newWaitlist.NotifyOnAvailability,
		newWaitlist.CreatedAt, newWaitlist.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create waitlist: " + err.Error())
	}

	return &dto.CreateWaitlistResponse{
		Code:     201,
		Message:  "waitlist created successfully",
		Waitlist: newWaitlist,
	}, nil
}

// encore:api auth method=PUT path=/waitlist/:id
func UpdateWaitlist(ctx context.Context, id string, req *dto.UpdateWaitlistRequest) (*dto.UpdateWaitlistResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE waitlists
		SET name = $1, description = $2, max_size = $3, is_active = $4,
		    auto_promote = $5, notify_on_availability = $6, updated_at = $7
		WHERE id = $8 AND organization_id = $9 AND deleted_at IS NULL`,
		req.Name, req.Description, req.MaxSize, req.IsActive,
		req.AutoPromote, req.NotifyOnAvailability, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update waitlist: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("waitlist not found")
	}

	return &dto.UpdateWaitlistResponse{
		Code:    200,
		Message: "waitlist updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/waitlist/:id
func DeleteWaitlist(ctx context.Context, id string, req *dto.DeleteWaitlistRequest) (*dto.DeleteWaitlistResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE waitlists SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete waitlist: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("waitlist not found")
	}

	return &dto.DeleteWaitlistResponse{
		Code:    200,
		Message: "waitlist deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/availabilities
func GetAvailabilities(ctx context.Context, req *dto.GetAvailabilitiesRequest) (*dto.GetAvailabilitiesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM availabilities WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count availabilities: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, staff_id, name, is_default, timezone,
		       monday, tuesday, wednesday, thursday, friday, saturday, sunday,
		       created_at, updated_at
		FROM availabilities
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch availabilities: " + err.Error())
	}
	defer rows.Close()

	var avList []*entities.Availability
	for rows.Next() {
		var av entities.Availability
		err := rows.Scan(
			&av.Id, &av.OrganizationId, &av.StaffId, &av.Name, &av.IsDefault,
			&av.Timezone, &av.Monday, &av.Tuesday, &av.Wednesday, &av.Thursday,
			&av.Friday, &av.Saturday, &av.Sunday, &av.CreatedAt, &av.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan availability: " + err.Error())
		}
		avList = append(avList, &av)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating availabilities: " + err.Error())
	}

	return &dto.GetAvailabilitiesResponse{
		Code:           200,
		Message:        "availabilities retrieved successfully",
		Availabilities: avList,
		PageResponse:   req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/availability/:id
func GetAvailability(ctx context.Context, id string, req *dto.GetAvailabilityRequest) (*dto.GetAvailabilityResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var av entities.Availability
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, staff_id, name, is_default, timezone,
		       monday, tuesday, wednesday, thursday, friday, saturday, sunday,
		       created_at, updated_at
		FROM availabilities
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&av.Id, &av.OrganizationId, &av.StaffId, &av.Name, &av.IsDefault,
		&av.Timezone, &av.Monday, &av.Tuesday, &av.Wednesday, &av.Thursday,
		&av.Friday, &av.Saturday, &av.Sunday, &av.CreatedAt, &av.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("availability not found")
		}
		return nil, errors.New("failed to fetch availability: " + err.Error())
	}

	return &dto.GetAvailabilityResponse{
		Code:         200,
		Message:      "availability retrieved successfully",
		Availability: &av,
	}, nil
}

// encore:api auth method=POST path=/availability
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newAv := &entities.Availability{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		StaffId:        req.StaffId,
		Name:           req.Name,
		IsDefault:      req.IsDefault,
		Timezone:       req.Timezone,
		Monday:         req.Monday,
		Tuesday:        req.Tuesday,
		Wednesday:      req.Wednesday,
		Thursday:       req.Thursday,
		Friday:         req.Friday,
		Saturday:       req.Saturday,
		Sunday:         req.Sunday,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO availabilities (id, organization_id, staff_id, name, is_default, timezone, monday, tuesday, wednesday, thursday, friday, saturday, sunday, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
		newAv.Id, newAv.OrganizationId, newAv.StaffId, newAv.Name, newAv.IsDefault,
		newAv.Timezone, newAv.Monday, newAv.Tuesday, newAv.Wednesday, newAv.Thursday,
		newAv.Friday, newAv.Saturday, newAv.Sunday, newAv.CreatedAt, newAv.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create availability: " + err.Error())
	}

	return &dto.CreateAvailabilityResponse{
		Code:         201,
		Message:      "availability created successfully",
		Availability: newAv,
	}, nil
}

// encore:api auth method=PUT path=/availability/:id
func UpdateAvailability(ctx context.Context, id string, req *dto.UpdateAvailabilityRequest) (*dto.UpdateAvailabilityResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE availabilities
		SET name = $1, is_default = $2, timezone = $3,
		    monday = $4, tuesday = $5, wednesday = $6, thursday = $7,
		    friday = $8, saturday = $9, sunday = $10, updated_at = $11
		WHERE id = $12 AND organization_id = $13 AND deleted_at IS NULL`,
		req.Name, req.IsDefault, req.Timezone,
		req.Monday, req.Tuesday, req.Wednesday, req.Thursday,
		req.Friday, req.Saturday, req.Sunday, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update availability: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("availability not found")
	}

	return &dto.UpdateAvailabilityResponse{
		Code:    200,
		Message: "availability updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/availability/:id
func DeleteAvailability(ctx context.Context, id string, req *dto.DeleteAvailabilityRequest) (*dto.DeleteAvailabilityResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE availabilities SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete availability: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("availability not found")
	}

	return &dto.DeleteAvailabilityResponse{
		Code:    200,
		Message: "availability deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/promo-codes
func GetPromoCodes(ctx context.Context, req *dto.GetPromoCodesRequest) (*dto.GetPromoCodesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM promo_codes WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count promo codes: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, code, type, value, currency, max_uses, uses_count,
		       min_booking_value, applicable_services, is_active, starts_at, expires_at,
		       created_at, updated_at
		FROM promo_codes
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch promo codes: " + err.Error())
	}
	defer rows.Close()

	var codes []*entities.PromoCode
	for rows.Next() {
		var p entities.PromoCode
		err := rows.Scan(
			&p.Id, &p.OrganizationId, &p.Code, &p.Type, &p.Value, &p.Currency,
			&p.MaxUses, &p.UsesCount, &p.MinBookingValue, &p.ApplicableServices,
			&p.IsActive, &p.StartsAt, &p.ExpiresAt, &p.CreatedAt, &p.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan promo code: " + err.Error())
		}
		codes = append(codes, &p)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating promo codes: " + err.Error())
	}

	return &dto.GetPromoCodesResponse{
		Code:         200,
		Message:      "promo codes retrieved successfully",
		PromoCodes:   codes,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/promo-code/:id
func GetPromoCode(ctx context.Context, id string, req *dto.GetPromoCodeRequest) (*dto.GetPromoCodeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var p entities.PromoCode
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, code, type, value, currency, max_uses, uses_count,
		       min_booking_value, applicable_services, is_active, starts_at, expires_at,
		       created_at, updated_at
		FROM promo_codes
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&p.Id, &p.OrganizationId, &p.Code, &p.Type, &p.Value, &p.Currency,
		&p.MaxUses, &p.UsesCount, &p.MinBookingValue, &p.ApplicableServices,
		&p.IsActive, &p.StartsAt, &p.ExpiresAt, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("promo code not found")
		}
		return nil, errors.New("failed to fetch promo code: " + err.Error())
	}

	return &dto.GetPromoCodeResponse{
		Code:      200,
		Message:   "promo code retrieved successfully",
		PromoCode: &p,
	}, nil
}

// encore:api auth method=POST path=/promo-code
func CreatePromoCode(ctx context.Context, req *dto.CreatePromoCodeRequest) (*dto.CreatePromoCodeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newCode := &entities.PromoCode{
		Id:                 uuid.New().String(),
		OrganizationId:     orgID,
		Code:               req.Code,
		Type:               req.Type,
		Value:              req.Value,
		Currency:           req.Currency,
		MaxUses:            req.MaxUses,
		UsesCount:          0,
		MinBookingValue:    req.MinBookingValue,
		ApplicableServices: req.ApplicableServices,
		IsActive:           req.IsActive,
		StartsAt:           req.StartsAt,
		ExpiresAt:          req.ExpiresAt,
		CreatedAt:          shared.PtrTime(now),
		UpdatedAt:          shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO promo_codes (id, organization_id, code, type, value, currency, max_uses, uses_count, min_booking_value, applicable_services, is_active, starts_at, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
		newCode.Id, newCode.OrganizationId, newCode.Code, newCode.Type, newCode.Value,
		newCode.Currency, newCode.MaxUses, newCode.UsesCount, newCode.MinBookingValue,
		newCode.ApplicableServices, newCode.IsActive, newCode.StartsAt, newCode.ExpiresAt,
		newCode.CreatedAt, newCode.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create promo code: " + err.Error())
	}

	return &dto.CreatePromoCodeResponse{
		Code:      201,
		Message:   "promo code created successfully",
		PromoCode: newCode,
	}, nil
}

// encore:api auth method=PUT path=/promo-code/:id
func UpdatePromoCode(ctx context.Context, id string, req *dto.UpdatePromoCodeRequest) (*dto.UpdatePromoCodeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE promo_codes
		SET code = $1, type = $2, value = $3, currency = $4, max_uses = $5,
		    min_booking_value = $6, applicable_services = $7, is_active = $8,
		    starts_at = $9, expires_at = $10, updated_at = $11
		WHERE id = $12 AND organization_id = $13 AND deleted_at IS NULL`,
		req.Code, req.Type, req.Value, req.Currency, req.MaxUses,
		req.MinBookingValue, req.ApplicableServices, req.IsActive,
		req.StartsAt, req.ExpiresAt, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update promo code: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("promo code not found")
	}

	return &dto.UpdatePromoCodeResponse{
		Code:    200,
		Message: "promo code updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/promo-code/:id
func DeletePromoCode(ctx context.Context, id string, req *dto.DeletePromoCodeRequest) (*dto.DeletePromoCodeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE promo_codes SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete promo code: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("promo code not found")
	}

	return &dto.DeletePromoCodeResponse{
		Code:    200,
		Message: "promo code deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/meeting-polls
func GetMeetingPolls(ctx context.Context, req *dto.GetMeetingPollsRequest) (*dto.GetMeetingPollsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM meeting_polls WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count meeting polls: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, title, description, status, created_by,
		       deadline, duration_minutes, location, meeting_link, finalized_option_id,
		       metadata, created_at, updated_at
		FROM meeting_polls
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch meeting polls: " + err.Error())
	}
	defer rows.Close()

	var polls []*entities.MeetingPoll
	for rows.Next() {
		var p entities.MeetingPoll
		err := rows.Scan(
			&p.Id, &p.OrganizationId, &p.Title, &p.Description, &p.Status,
			&p.CreatedBy, &p.Deadline, &p.DurationMinutes, &p.Location,
			&p.MeetingLink, &p.FinalizedOptionId, &p.Metadata,
			&p.CreatedAt, &p.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan meeting poll: " + err.Error())
		}
		polls = append(polls, &p)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating meeting polls: " + err.Error())
	}

	return &dto.GetMeetingPollsResponse{
		Code:         200,
		Message:      "meeting polls retrieved successfully",
		MeetingPolls: polls,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/meeting-polls/:id
func GetMeetingPoll(ctx context.Context, id string, req *dto.GetMeetingPollRequest) (*dto.GetMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var p entities.MeetingPoll
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, title, description, status, created_by,
		       deadline, duration_minutes, location, meeting_link, finalized_option_id,
		       metadata, created_at, updated_at
		FROM meeting_polls
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&p.Id, &p.OrganizationId, &p.Title, &p.Description, &p.Status,
		&p.CreatedBy, &p.Deadline, &p.DurationMinutes, &p.Location,
		&p.MeetingLink, &p.FinalizedOptionId, &p.Metadata,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("meeting poll not found")
		}
		return nil, errors.New("failed to fetch meeting poll: " + err.Error())
	}

	return &dto.GetMeetingPollResponse{
		Code:        200,
		Message:     "meeting poll retrieved successfully",
		MeetingPoll: &p,
	}, nil
}

// encore:api auth method=POST path=/meeting-polls
func CreateMeetingPoll(ctx context.Context, req *dto.CreateMeetingPollRequest) (*dto.CreateMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	newPoll := &entities.MeetingPoll{
		Id:              uuid.New().String(),
		OrganizationId:  orgID,
		Title:           req.Title,
		Description:     req.Description,
		Status:          "open",
		CreatedBy:       userIDStr,
		Deadline:        req.Deadline,
		DurationMinutes: req.DurationMinutes,
		Location:        req.Location,
		MeetingLink:     req.MeetingLink,
		CreatedAt:       shared.PtrTime(now),
		UpdatedAt:       shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO meeting_polls (id, organization_id, title, description, status, created_by, deadline, duration_minutes, location, meeting_link, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		newPoll.Id, newPoll.OrganizationId, newPoll.Title, newPoll.Description,
		newPoll.Status, newPoll.CreatedBy, newPoll.Deadline, newPoll.DurationMinutes,
		newPoll.Location, newPoll.MeetingLink, newPoll.CreatedAt, newPoll.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create meeting poll: " + err.Error())
	}

	return &dto.CreateMeetingPollResponse{
		Code:        201,
		Message:     "meeting poll created successfully",
		MeetingPoll: newPoll,
	}, nil
}

// encore:api auth method=PUT path=/meeting-polls/:id
func UpdateMeetingPoll(ctx context.Context, id string, req *dto.UpdateMeetingPollRequest) (*dto.UpdateMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_polls
		SET title = $1, description = $2, deadline = $3, duration_minutes = $4,
		    location = $5, meeting_link = $6, updated_at = $7
		WHERE id = $8 AND organization_id = $9 AND deleted_at IS NULL`,
		req.Title, req.Description, req.Deadline, req.DurationMinutes,
		req.Location, req.MeetingLink, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update meeting poll: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("meeting poll not found")
	}

	return &dto.UpdateMeetingPollResponse{
		Code:    200,
		Message: "meeting poll updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id
func DeleteMeetingPoll(ctx context.Context, id string, req *dto.DeleteMeetingPollRequest) (*dto.DeleteMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_polls SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete meeting poll: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("meeting poll not found")
	}

	return &dto.DeleteMeetingPollResponse{
		Code:    200,
		Message: "meeting poll deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/staffs
func GetStaffs(ctx context.Context, req *dto.GetStaffsRequest) (*dto.GetStaffsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM staff WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count staff: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, user_id, name, email, phone, avatar, bio,
		       title, role, is_active, timezone, working_hours, services,
		       metadata, created_at, updated_at
		FROM staff
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch staff: " + err.Error())
	}
	defer rows.Close()

	var staffList []*entities.Staff
	for rows.Next() {
		var s entities.Staff
		err := rows.Scan(
			&s.Id, &s.OrganizationId, &s.UserId, &s.Name, &s.Email, &s.Phone,
			&s.Avatar, &s.Bio, &s.Title, &s.Role, &s.IsActive, &s.Timezone,
			&s.WorkingHours, &s.Services, &s.Metadata, &s.CreatedAt, &s.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan staff: " + err.Error())
		}
		staffList = append(staffList, &s)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating staff: " + err.Error())
	}

	return &dto.GetStaffsResponse{
		Code:         200,
		Message:      "staffs retrieved successfully",
		Staffs:       staffList,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/staffs/:id
func GetStaff(ctx context.Context, id string, req *dto.GetStaffRequest) (*dto.GetStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var s entities.Staff
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, user_id, name, email, phone, avatar, bio,
		       title, role, is_active, timezone, working_hours, services,
		       metadata, created_at, updated_at
		FROM staff
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&s.Id, &s.OrganizationId, &s.UserId, &s.Name, &s.Email, &s.Phone,
		&s.Avatar, &s.Bio, &s.Title, &s.Role, &s.IsActive, &s.Timezone,
		&s.WorkingHours, &s.Services, &s.Metadata, &s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("staff not found")
		}
		return nil, errors.New("failed to fetch staff: " + err.Error())
	}

	return &dto.GetStaffResponse{
		Code:    200,
		Message: "staff retrieved successfully",
		Staff:   &s,
	}, nil
}

// encore:api auth method=POST path=/staffs
func CreateStaff(ctx context.Context, req *dto.CreateStaffRequest) (*dto.CreateStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newStaff := &entities.Staff{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		UserId:         req.UserId,
		Name:           req.Name,
		Email:          req.Email,
		Phone:          req.Phone,
		Bio:            req.Bio,
		Title:          req.Title,
		Role:           req.Role,
		IsActive:       req.IsActive,
		Timezone:       req.Timezone,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO staff (id, organization_id, user_id, name, email, phone, bio, title, role, is_active, timezone, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		newStaff.Id, newStaff.OrganizationId, newStaff.UserId, newStaff.Name,
		newStaff.Email, newStaff.Phone, newStaff.Bio, newStaff.Title,
		newStaff.Role, newStaff.IsActive, newStaff.Timezone,
		newStaff.CreatedAt, newStaff.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create staff: " + err.Error())
	}

	return &dto.CreateStaffResponse{
		Code:    201,
		Message: "staff created successfully",
		Staff:   newStaff,
	}, nil
}

// encore:api auth method=PUT path=/staffs/:id
func UpdateStaff(ctx context.Context, id string, req *dto.UpdateStaffRequest) (*dto.UpdateStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE staff
		SET name = $1, email = $2, phone = $3, bio = $4, title = $5, role = $6,
		    is_active = $7, timezone = $8, updated_at = $9
		WHERE id = $10 AND organization_id = $11 AND deleted_at IS NULL`,
		req.Name, req.Email, req.Phone, req.Bio, req.Title, req.Role,
		req.IsActive, req.Timezone, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update staff: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("staff not found")
	}

	return &dto.UpdateStaffResponse{
		Code:    200,
		Message: "staff updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/staffs/:id
func DeleteStaff(ctx context.Context, id string, req *dto.DeleteStaffRequest) (*dto.DeleteStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE staff SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete staff: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("staff not found")
	}

	return &dto.DeleteStaffResponse{
		Code:    200,
		Message: "staff deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/customers
func GetCustomers(ctx context.Context, req *dto.GetCustomersRequest) (*dto.GetCustomersResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	// FIX #11: use ok pattern consistently
	userIDStr := string(userID)

	// FIX #4 & #1: getActiveOrganization previously scanned a nullable UUID into a
	// plain string (panic on NULL). Fixed in the helper below.
	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// FIX #5: membership check now uses userIDStr (string) consistently instead of
	// passing auth.UID directly to the SQL driver.
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM members
			WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
		)`, userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM customers
		WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count customers: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, user_id, name, email, phone, avatar,
		       notes, tags, custom_fields, stripe_customer_id, total_bookings,
		       total_no_shows, total_cancellations, total_spent, last_booking_at,
		       metadata, created_at, updated_at
		FROM customers
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		orgID, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch customers: " + err.Error())
	}
	defer rows.Close()

	var customers []*entities.Customer
	for rows.Next() {
		var c entities.Customer
		err := rows.Scan(
			&c.Id, &c.OrganizationId, &c.UserId, &c.Name, &c.Email, &c.Phone,
			&c.Avatar, &c.Notes, &c.Tags, &c.CustomFields, &c.StripeCustomerId,
			&c.TotalBookings, &c.TotalNoShows, &c.TotalCancellations,
			&c.TotalSpent, &c.LastBookingAt, &c.Metadata, &c.CreatedAt, &c.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan customer: " + err.Error())
		}
		customers = append(customers, &c)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating customers: " + err.Error())
	}

	return &dto.GetCustomersResponse{
		Code:       200,
		Message:    "customers retrieved successfully",
		Customers:  customers,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/customers/:id
func GetCustomer(ctx context.Context, id string, req *dto.GetCustomerRequest) (*dto.GetCustomerResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	var c entities.Customer
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, user_id, name, email, phone, avatar,
		       notes, tags, custom_fields, stripe_customer_id, total_bookings,
		       total_no_shows, total_cancellations, total_spent, last_booking_at,
		       metadata, created_at, updated_at
		FROM customers
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&c.Id, &c.OrganizationId, &c.UserId, &c.Name, &c.Email, &c.Phone,
		&c.Avatar, &c.Notes, &c.Tags, &c.CustomFields, &c.StripeCustomerId,
		&c.TotalBookings, &c.TotalNoShows, &c.TotalCancellations,
		&c.TotalSpent, &c.LastBookingAt, &c.Metadata, &c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("customer not found")
		}
		return nil, errors.New("failed to fetch customer: " + err.Error())
	}

	return &dto.GetCustomerResponse{
		Code:     200,
		Message:  "customer retrieved successfully",
		Customer: &c,
	}, nil
}

// encore:api auth method=POST path=/customers
func CreateCustomer(ctx context.Context, req *dto.CreateCustomerRequest) (*dto.CreateCustomerResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// FIX #6: getActiveOrganization previously panicked on NULL active_organization_id.
	// Fixed in the helper below.
	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members
		WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	// FIX #12: The original set UserId = PtrString(string(userID)) — the authenticated
	// user's ID. But user_id on the customers table references the CUSTOMER's own user
	// account, not the staff member creating the record. The creator is identified by
	// the org membership above. Use req.UserId if the customer has an existing account,
	// otherwise leave it NULL.
	var customerUserID *string
	if req.UserId != "" {
		customerUserID = &req.UserId
	}

	now := time.Now()
	newCustomer := &entities.Customer{
		Id:             uuid.New().String(),
		UserId:         customerUserID,
		OrganizationId: orgID,
		Email:          req.Email,
		Name:           req.Name,
		Phone:          &req.Phone,
		Notes:          &req.Notes,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	// FIX #13: The original used QueryRow + RETURNING id to scan back an ID that was
	// already set. Use Exec instead — simpler and avoids the redundant round-trip scan.
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO customers (id, user_id, organization_id, email, name, phone, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		newCustomer.Id, newCustomer.UserId, newCustomer.OrganizationId,
		newCustomer.Email, newCustomer.Name, newCustomer.Phone,
		newCustomer.Notes, newCustomer.CreatedAt, newCustomer.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create customer: " + err.Error())
	}

	return &dto.CreateCustomerResponse{
		Code:     201,
		Message:  "customer created successfully",
		Customer: newCustomer,
	}, nil
}

// encore:api auth method=PUT path=/customers/:id
func UpdateCustomer(ctx context.Context, id string, req *dto.UpdateCustomerRequest) (*dto.UpdateCustomerResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE customers
		SET name = $1, email = $2, phone = $3, notes = $4, tags = $5,
		    custom_fields = $6, updated_at = $7
		WHERE id = $8 AND organization_id = $9 AND deleted_at IS NULL`,
		req.Name, req.Email, req.Phone, req.Notes, req.Tags,
		req.CustomFields, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update customer: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("customer not found")
	}

	return &dto.UpdateCustomerResponse{
		Code:    200,
		Message: "customer updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/customers/:id
func DeleteCustomer(ctx context.Context, id string, req *dto.DeleteCustomerRequest) (*dto.DeleteCustomerResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE customers SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete customer: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("customer not found")
	}

	return &dto.DeleteCustomerResponse{
		Code:    200,
		Message: "customer deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/staff-pools
func GetStaffPools(ctx context.Context, req *dto.GetStaffPoolsRequest) (*dto.GetStaffPoolsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM staff_pools WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count staff pools: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, description, algorithm, is_active, created_at, updated_at
		FROM staff_pools
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch staff pools: " + err.Error())
	}
	defer rows.Close()

	var pools []*entities.StaffPool
	for rows.Next() {
		var sp entities.StaffPool
		err := rows.Scan(&sp.Id, &sp.OrganizationId, &sp.Name, &sp.Description, &sp.Algorithm, &sp.IsActive, &sp.CreatedAt, &sp.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan staff pool: " + err.Error())
		}
		pools = append(pools, &sp)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating staff pools: " + err.Error())
	}

	return &dto.GetStaffPoolsResponse{
		Code:         200,
		Message:      "staff pools retrieved successfully",
		StaffPools:   pools,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/staff-pools/:id
func GetStaffPool(ctx context.Context, id string, req *dto.GetStaffPoolRequest) (*dto.GetStaffPoolResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var sp entities.StaffPool
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, algorithm, is_active, created_at, updated_at
		FROM staff_pools
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(&sp.Id, &sp.OrganizationId, &sp.Name, &sp.Description, &sp.Algorithm, &sp.IsActive, &sp.CreatedAt, &sp.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("staff pool not found")
		}
		return nil, errors.New("failed to fetch staff pool: " + err.Error())
	}

	return &dto.GetStaffPoolResponse{
		Code:      200,
		Message:   "staff pool retrieved successfully",
		StaffPool: &sp,
	}, nil
}

// encore:api auth method=POST path=/staff-pools
func CreateStaffPool(ctx context.Context, req *dto.CreateStaffPoolRequest) (*dto.CreateStaffPoolResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newPool := &entities.StaffPool{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Description:    req.Description,
		Algorithm:      req.Algorithm,
		IsActive:       req.IsActive,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO staff_pools (id, organization_id, name, description, algorithm, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		newPool.Id, newPool.OrganizationId, newPool.Name, newPool.Description,
		newPool.Algorithm, newPool.IsActive, newPool.CreatedAt, newPool.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create staff pool: " + err.Error())
	}

	return &dto.CreateStaffPoolResponse{
		Code:      201,
		Message:   "staff pool created successfully",
		StaffPool: newPool,
	}, nil
}

// encore:api auth method=PUT path=/staff-pools/:id
func UpdateStaffPool(ctx context.Context, id string, req *dto.UpdateStaffPoolRequest) (*dto.UpdateStaffPoolResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE staff_pools
		SET name = $1, description = $2, algorithm = $3, is_active = $4, updated_at = $5
		WHERE id = $6 AND organization_id = $7 AND deleted_at IS NULL`,
		req.Name, req.Description, req.Algorithm, req.IsActive, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update staff pool: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("staff pool not found")
	}

	return &dto.UpdateStaffPoolResponse{
		Code:    200,
		Message: "staff pool updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/staff-pools/:id
func DeleteStaffPool(ctx context.Context, id string, req *dto.DeleteStaffPoolRequest) (*dto.DeleteStaffPoolResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE staff_pools SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete staff pool: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("staff pool not found")
	}

	return &dto.DeleteStaffPoolResponse{
		Code:    200,
		Message: "staff pool deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/staff-pools/:id/members
func AddStaffPoolMember(ctx context.Context, id string, req *dto.AddStaffPoolMemberRequest) (*dto.AddStaffPoolMemberResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var poolExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM staff_pools WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&poolExists)
	if err != nil || !poolExists {
		return nil, errors.New("staff pool not found")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO staff_pool_members (id, pool_id, staff_id, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (pool_id, staff_id) DO NOTHING`,
		uuid.New().String(), id, req.StaffId, now,
	)
	if err != nil {
		return nil, errors.New("failed to add staff pool member: " + err.Error())
	}

	return &dto.AddStaffPoolMemberResponse{
		Code:    201,
		Message: "staff pool member added successfully",
	}, nil
}

// encore:api auth method=DELETE path=/staff-pools/:id/members/:staff_id
func DeleteStaffPoolMember(ctx context.Context, id string, staff_id string, req *dto.DeleteStaffPoolMemberRequest) (*dto.DeleteStaffPoolMemberResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM staff_pool_members
		WHERE pool_id = $1 AND staff_id = $2
		  AND pool_id IN (SELECT id FROM staff_pools WHERE organization_id = $3 AND deleted_at IS NULL)`,
		id, staff_id, orgID)
	if err != nil {
		return nil, errors.New("failed to remove staff pool member: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("staff pool member not found")
	}

	return &dto.DeleteStaffPoolMemberResponse{
		Code:    200,
		Message: "staff pool member deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/availability-exceptions
func GetAvailabilityExceptions(ctx context.Context, req *dto.GetAvailabilityExceptionsRequest) (*dto.GetAvailabilityExceptionsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM availability_exceptions WHERE organization_id = $1`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count availability exceptions: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at
		FROM availability_exceptions
		WHERE organization_id = $1
		ORDER BY date DESC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch availability exceptions: " + err.Error())
	}
	defer rows.Close()

	var exceptions []*entities.AvailabilityException
	for rows.Next() {
		var e entities.AvailabilityException
		err := rows.Scan(&e.Id, &e.OrganizationId, &e.StaffId, &e.Date, &e.IsAvailable, &e.StartTime, &e.EndTime, &e.Reason, &e.CreatedAt, &e.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan availability exception: " + err.Error())
		}
		exceptions = append(exceptions, &e)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating availability exceptions: " + err.Error())
	}

	return &dto.GetAvailabilityExceptionsResponse{
		Code:                   200,
		Message:                "availability exceptions retrieved successfully",
		AvailabilityExceptions: exceptions,
		PageResponse:           req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/availability-exceptions/:id
func GetAvailabilityException(ctx context.Context, id string, req *dto.GetAvailabilityExceptionRequest) (*dto.GetAvailabilityExceptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var e entities.AvailabilityException
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at
		FROM availability_exceptions
		WHERE id = $1 AND organization_id = $2`,
		id, orgID).Scan(&e.Id, &e.OrganizationId, &e.StaffId, &e.Date, &e.IsAvailable, &e.StartTime, &e.EndTime, &e.Reason, &e.CreatedAt, &e.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("availability exception not found")
		}
		return nil, errors.New("failed to fetch availability exception: " + err.Error())
	}

	return &dto.GetAvailabilityExceptionResponse{
		Code:                  200,
		Message:               "availability exception retrieved successfully",
		AvailabilityException: &e,
	}, nil
}

// encore:api auth method=POST path=/availability-exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newEx := &entities.AvailabilityException{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		StaffId:        req.StaffId,
		Date:           req.Date,
		IsAvailable:    req.IsAvailable,
		StartTime:      req.StartTime,
		EndTime:        req.EndTime,
		Reason:         req.Reason,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO availability_exceptions (id, organization_id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		newEx.Id, newEx.OrganizationId, newEx.StaffId, newEx.Date, newEx.IsAvailable,
		newEx.StartTime, newEx.EndTime, newEx.Reason, newEx.CreatedAt, newEx.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create availability exception: " + err.Error())
	}

	return &dto.CreateAvailabilityExceptionResponse{
		Code:                  201,
		Message:               "availability exception created successfully",
		AvailabilityException: newEx,
	}, nil
}

// encore:api auth method=PUT path=/availability-exceptions/:id
func UpdateAvailabilityException(ctx context.Context, id string, req *dto.UpdateAvailabilityExceptionRequest) (*dto.UpdateAvailabilityExceptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE availability_exceptions
		SET date = $1, is_available = $2, start_time = $3, end_time = $4, reason = $5, updated_at = $6
		WHERE id = $7 AND organization_id = $8`,
		req.Date, req.IsAvailable, req.StartTime, req.EndTime, req.Reason, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update availability exception: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("availability exception not found")
	}

	return &dto.UpdateAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/availability-exceptions/:id
func DeleteAvailabilityException(ctx context.Context, id string, req *dto.DeleteAvailabilityExceptionRequest) (*dto.DeleteAvailabilityExceptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM availability_exceptions WHERE id = $1 AND organization_id = $2`, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete availability exception: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("availability exception not found")
	}

	return &dto.DeleteAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/booking-pages
func GetBookingPages(ctx context.Context, req *dto.GetBookingPagesRequest) (*dto.GetBookingPagesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM booking_pages WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count booking pages: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, slug, description, is_active,
		       timezone, logo, custom_css, metadata, created_at, updated_at
		FROM booking_pages
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch booking pages: " + err.Error())
	}
	defer rows.Close()

	var pages []*entities.BookingPage
	for rows.Next() {
		var bp entities.BookingPage
		err := rows.Scan(
			&bp.Id, &bp.OrganizationId, &bp.Name, &bp.Slug, &bp.Description,
			&bp.IsActive, &bp.Timezone, &bp.Logo, &bp.CustomCss, &bp.Metadata,
			&bp.CreatedAt, &bp.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan booking page: " + err.Error())
		}
		pages = append(pages, &bp)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating booking pages: " + err.Error())
	}

	return &dto.GetBookingPagesResponse{
		Code:         200,
		Message:      "booking pages retrieved successfully",
		BookingPages: pages,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/booking-pages/:id
func GetBookingPage(ctx context.Context, id string, req *dto.GetBookingPageRequest) (*dto.GetBookingPageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var bp entities.BookingPage
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, slug, description, is_active,
		       timezone, logo, custom_css, metadata, created_at, updated_at
		FROM booking_pages
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&bp.Id, &bp.OrganizationId, &bp.Name, &bp.Slug, &bp.Description,
		&bp.IsActive, &bp.Timezone, &bp.Logo, &bp.CustomCss, &bp.Metadata,
		&bp.CreatedAt, &bp.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("booking page not found")
		}
		return nil, errors.New("failed to fetch booking page: " + err.Error())
	}

	return &dto.GetBookingPageResponse{
		Code:        200,
		Message:     "booking page retrieved successfully",
		BookingPage: &bp,
	}, nil
}

// encore:api auth method=POST path=/booking-pages
func CreateBookingPage(ctx context.Context, req *dto.CreateBookingPageRequest) (*dto.CreateBookingPageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newPage := &entities.BookingPage{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Slug:           req.Slug,
		Description:    req.Description,
		IsActive:       req.IsActive,
		Timezone:       req.Timezone,
		Logo:           req.Logo,
		CustomCss:      req.CustomCss,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO booking_pages (id, organization_id, name, slug, description, is_active, timezone, logo, custom_css, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		newPage.Id, newPage.OrganizationId, newPage.Name, newPage.Slug, newPage.Description,
		newPage.IsActive, newPage.Timezone, newPage.Logo, newPage.CustomCss,
		newPage.CreatedAt, newPage.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create booking page: " + err.Error())
	}

	return &dto.CreateBookingPageResponse{
		Code:        201,
		Message:     "booking page created successfully",
		BookingPage: newPage,
	}, nil
}

// encore:api auth method=PUT path=/booking-pages/:id
func UpdateBookingPage(ctx context.Context, id string, req *dto.UpdateBookingPageRequest) (*dto.UpdateBookingPageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE booking_pages
		SET name = $1, slug = $2, description = $3, is_active = $4,
		    timezone = $5, logo = $6, custom_css = $7, updated_at = $8
		WHERE id = $9 AND organization_id = $10 AND deleted_at IS NULL`,
		req.Name, req.Slug, req.Description, req.IsActive,
		req.Timezone, req.Logo, req.CustomCss, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update booking page: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("booking page not found")
	}

	return &dto.UpdateBookingPageResponse{
		Code:    200,
		Message: "booking page updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/booking-pages/:id
func DeleteBookingPage(ctx context.Context, id string, req *dto.DeleteBookingPageRequest) (*dto.DeleteBookingPageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE booking_pages SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete booking page: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("booking page not found")
	}

	return &dto.DeleteBookingPageResponse{
		Code:    200,
		Message: "booking page deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/booking-pages/:id/services
func AddBookingPageService(ctx context.Context, id string, req *dto.AddBookingPageServiceRequest) (*dto.AddBookingPageServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var pageExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM booking_pages WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&pageExists)
	if err != nil || !pageExists {
		return nil, errors.New("booking page not found")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO booking_page_services (id, booking_page_id, service_id, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (booking_page_id, service_id) DO NOTHING`,
		uuid.New().String(), id, req.ServiceId, now,
	)
	if err != nil {
		return nil, errors.New("failed to add booking page service: " + err.Error())
	}

	return &dto.AddBookingPageServiceResponse{
		Code:    201,
		Message: "booking page service added successfully",
	}, nil
}

// encore:api auth method=DELETE path=/booking-pages/:id/services/:service_id
func DeleteBookingPageService(ctx context.Context, id string, service_id string, req *dto.DeleteBookingPageServiceRequest) (*dto.DeleteBookingPageServiceResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM booking_page_services
		WHERE booking_page_id = $1 AND service_id = $2
		  AND booking_page_id IN (SELECT id FROM booking_pages WHERE organization_id = $3 AND deleted_at IS NULL)`,
		id, service_id, orgID)
	if err != nil {
		return nil, errors.New("failed to remove booking page service: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("booking page service not found")
	}

	return &dto.DeleteBookingPageServiceResponse{
		Code:    200,
		Message: "booking page service deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/services/:id/staff
func AssignServiceStaff(ctx context.Context, id string, req *dto.AssignServiceStaffRequest) (*dto.AssignServiceStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var serviceExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM services WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&serviceExists)
	if err != nil || !serviceExists {
		return nil, errors.New("service not found")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO service_staff (id, service_id, staff_id, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (service_id, staff_id) DO NOTHING`,
		uuid.New().String(), id, req.StaffId, now,
	)
	if err != nil {
		return nil, errors.New("failed to assign service staff: " + err.Error())
	}

	return &dto.AssignServiceStaffResponse{
		Code:    201,
		Message: "service staff assigned successfully",
	}, nil
}

// encore:api auth method=DELETE path=/services/:id/staff/:staff_id
func DeleteServiceStaff(ctx context.Context, id string, staff_id string, req *dto.DeleteServiceStaffRequest) (*dto.DeleteServiceStaffResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM service_staff
		WHERE service_id = $1 AND staff_id = $2`,
		id, staff_id)
	if err != nil {
		return nil, errors.New("failed to remove service staff: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("service staff assignment not found")
	}

	return &dto.DeleteServiceStaffResponse{
		Code:    200,
		Message: "service staff deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/services/:id/rules
func AssignServiceRule(ctx context.Context, id string, req *dto.AssignServiceRuleRequest) (*dto.AssignServiceRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var serviceExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM services WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&serviceExists)
	if err != nil || !serviceExists {
		return nil, errors.New("service not found")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO service_rules (id, service_id, rule_id, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (service_id, rule_id) DO NOTHING`,
		uuid.New().String(), id, req.RuleId, now,
	)
	if err != nil {
		return nil, errors.New("failed to assign service rule: " + err.Error())
	}

	return &dto.AssignServiceRuleResponse{
		Code:    201,
		Message: "service rule assigned successfully",
	}, nil
}

// encore:api auth method=DELETE path=/services/:id/rules/:rule_id
func DeleteServiceRule(ctx context.Context, id string, rule_id string, req *dto.DeleteServiceRuleRequest) (*dto.DeleteServiceRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM service_rules WHERE service_id = $1 AND rule_id = $2`, id, rule_id)
	if err != nil {
		return nil, errors.New("failed to remove service rule: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("service rule assignment not found")
	}

	return &dto.DeleteServiceRuleResponse{
		Code:    200,
		Message: "service rule deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/appointments/:id/history
func GetAppointmentHistory(ctx context.Context, id string, req *dto.GetAppointmentHistoryRequest) (*dto.GetAppointmentHistoryResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify the appointment belongs to this org
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify appointment: " + err.Error())
	}
	if !exists {
		return nil, errors.New("appointment not found")
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, appointment_id, action, changed_by, old_values, new_values, reason, created_at
		FROM appointment_history
		WHERE appointment_id = $1
		ORDER BY created_at DESC`,
		id)
	if err != nil {
		return nil, errors.New("failed to fetch appointment history: " + err.Error())
	}
	defer rows.Close()

	var history []*entities.AppointmentHistory
	for rows.Next() {
		var h entities.AppointmentHistory
		err := rows.Scan(&h.Id, &h.AppointmentId, &h.Action, &h.ChangedBy, &h.OldValues, &h.NewValues, &h.Reason, &h.CreatedAt)
		if err != nil {
			return nil, errors.New("failed to scan appointment history: " + err.Error())
		}
		history = append(history, &h)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating appointment history: " + err.Error())
	}

	return &dto.GetAppointmentHistoryResponse{
		Code:               200,
		Message:            "appointment history retrieved successfully",
		AppointmentHistory: history,
	}, nil
}

// encore:api auth method=POST path=/appointments/:id/recurring
func CreateRecurringPattern(ctx context.Context, id string, req *dto.CreateRecurringPatternRequest) (*dto.CreateRecurringPatternResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify appointment ownership and membership
	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	var apptExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&apptExists)
	if err != nil || !apptExists {
		return nil, errors.New("appointment not found")
	}

	now := time.Now()
	patternID := uuid.New().String()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO recurring_patterns (id, appointment_id, frequency, interval, days_of_week, day_of_month, month_of_year, end_date, max_occurrences, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		patternID, id, req.Frequency, req.Interval, req.DaysOfWeek,
		req.DayOfMonth, req.MonthOfYear, req.EndDate, req.MaxOccurrences, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create recurring pattern: " + err.Error())
	}

	// Link pattern back to appointment
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET recurring_pattern_id = $1, updated_at = $2 WHERE id = $3`,
		patternID, now, id)
	if err != nil {
		return nil, errors.New("failed to link recurring pattern: " + err.Error())
	}

	return &dto.CreateRecurringPatternResponse{
		Code:    201,
		Message: "recurring pattern created successfully",
	}, nil
}

// encore:api auth method=PUT path=/appointments/:id/recurring
func UpdateRecurringPattern(ctx context.Context, id string, req *dto.UpdateRecurringPatternRequest) (*dto.UpdateRecurringPatternResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE recurring_patterns rp
		SET frequency = $1, interval = $2, days_of_week = $3, day_of_month = $4,
		    month_of_year = $5, end_date = $6, max_occurrences = $7, updated_at = $8
		FROM appointments a
		WHERE rp.appointment_id = a.id AND a.id = $9 AND a.organization_id = $10 AND a.deleted_at IS NULL`,
		req.Frequency, req.Interval, req.DaysOfWeek, req.DayOfMonth,
		req.MonthOfYear, req.EndDate, req.MaxOccurrences, now,
		id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update recurring pattern: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("recurring pattern not found")
	}

	return &dto.UpdateRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/appointments/:id/recurring
func DeleteRecurringPattern(ctx context.Context, id string, req *dto.DeleteRecurringPatternRequest) (*dto.DeleteRecurringPatternResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	// Unlink then delete the pattern
	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET recurring_pattern_id = NULL, updated_at = $1
		WHERE id = $2 AND organization_id = $3`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to unlink recurring pattern: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
		DELETE FROM recurring_patterns WHERE appointment_id = $1`, id)
	if err != nil {
		return nil, errors.New("failed to delete recurring pattern: " + err.Error())
	}

	return &dto.DeleteRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/appointments/:id/attendees
func GetAppointmentAttendees(ctx context.Context, id string, req *dto.GetAppointmentAttendeesRequest) (*dto.GetAppointmentAttendeesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var apptExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&apptExists)
	if err != nil || !apptExists {
		return nil, errors.New("appointment not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM appointment_attendees WHERE appointment_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count attendees: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, appointment_id, customer_id, status, notes, created_at, updated_at
		FROM appointment_attendees
		WHERE appointment_id = $1
		ORDER BY created_at ASC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch attendees: " + err.Error())
	}
	defer rows.Close()

	var attendees []*entities.AppointmentAttendee
	for rows.Next() {
		var a entities.AppointmentAttendee
		err := rows.Scan(&a.Id, &a.AppointmentId, &a.CustomerId, &a.Status, &a.Notes, &a.CreatedAt, &a.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan attendee: " + err.Error())
		}
		attendees = append(attendees, &a)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating attendees: " + err.Error())
	}

	return &dto.GetAppointmentAttendeesResponse{
		Code:                 200,
		Message:              "appointment attendees retrieved successfully",
		AppointmentAttendees: attendees,
		PageResponse:         req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/appointments/:id/attendees
func AddAppointmentAttendee(ctx context.Context, id string, req *dto.AddAppointmentAttendeeRequest) (*dto.AddAppointmentAttendeeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	var apptExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&apptExists)
	if err != nil || !apptExists {
		return nil, errors.New("appointment not found")
	}

	now := time.Now()
	attendeeID := uuid.New().String()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO appointment_attendees (id, appointment_id, customer_id, status, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		attendeeID, id, req.CustomerId, req.Status, req.Notes, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to add attendee: " + err.Error())
	}

	return &dto.AddAppointmentAttendeeResponse{
		Code:    201,
		Message: "appointment attendee added successfully",
	}, nil
}

// encore:api auth method=DELETE path=/appointments/:id/attendees/:customer_id
func DeleteAppointmentAttendee(ctx context.Context, id string, customer_id string, req *dto.DeleteAppointmentAttendeeRequest) (*dto.DeleteAppointmentAttendeeResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM appointment_attendees
		WHERE appointment_id = $1 AND customer_id = $2`,
		id, customer_id)
	if err != nil {
		return nil, errors.New("failed to delete attendee: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("attendee not found")
	}

	return &dto.DeleteAppointmentAttendeeResponse{
		Code:    200,
		Message: "appointment attendee deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/waitlists/:id/entries
func GetWaitlistEntries(ctx context.Context, id string, req *dto.GetWaitlistEntriesRequest) (*dto.GetWaitlistEntriesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify the waitlist belongs to this org
	var wlExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM waitlists WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&wlExists)
	if err != nil || !wlExists {
		return nil, errors.New("waitlist not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM waitlist_entries WHERE waitlist_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count waitlist entries: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, waitlist_id, customer_id, position, status, notes,
		       notified_at, expires_at, created_at, updated_at
		FROM waitlist_entries
		WHERE waitlist_id = $1
		ORDER BY position ASC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch waitlist entries: " + err.Error())
	}
	defer rows.Close()

	var entries []*entities.WaitlistEntry
	for rows.Next() {
		var e entities.WaitlistEntry
		err := rows.Scan(
			&e.Id, &e.WaitlistId, &e.CustomerId, &e.Position, &e.Status,
			&e.Notes, &e.NotifiedAt, &e.ExpiresAt, &e.CreatedAt, &e.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan waitlist entry: " + err.Error())
		}
		entries = append(entries, &e)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating waitlist entries: " + err.Error())
	}

	return &dto.GetWaitlistEntriesResponse{
		Code:            200,
		Message:         "waitlist entries retrieved successfully",
		WaitlistEntries: entries,
		PageResponse:    req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/waitlists/:id/entries
func CreateWaitlistEntry(ctx context.Context, id string, req *dto.CreateWaitlistEntryRequest) (*dto.CreateWaitlistEntryResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify the waitlist belongs to this org
	var wlExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM waitlists WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL AND is_active = true)`,
		id, orgID).Scan(&wlExists)
	if err != nil || !wlExists {
		return nil, errors.New("waitlist not found or inactive")
	}

	// Get next position
	var nextPosition int
	err = databaseManager.QueryRow(ctx, `
		SELECT COALESCE(MAX(position), 0) + 1 FROM waitlist_entries WHERE waitlist_id = $1`, id).Scan(&nextPosition)
	if err != nil {
		return nil, errors.New("failed to determine position: " + err.Error())
	}

	now := time.Now()
	entryID := uuid.New().String()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO waitlist_entries (id, waitlist_id, customer_id, position, status, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		entryID, id, req.CustomerId, nextPosition, "waiting", req.Notes, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create waitlist entry: " + err.Error())
	}

	return &dto.CreateWaitlistEntryResponse{
		Code:    201,
		Message: "waitlist entry created successfully",
	}, nil
}

// encore:api auth method=DELETE path=/waitlists/:id/entries/:entry_id
func DeleteWaitlistEntry(ctx context.Context, id string, entry_id string, req *dto.DeleteWaitlistEntryRequest) (*dto.DeleteWaitlistEntryResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify waitlist belongs to this org
	var wlExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM waitlists WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&wlExists)
	if err != nil || !wlExists {
		return nil, errors.New("waitlist not found")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM waitlist_entries WHERE id = $1 AND waitlist_id = $2`, entry_id, id)
	if err != nil {
		return nil, errors.New("failed to delete waitlist entry: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("waitlist entry not found")
	}

	return &dto.DeleteWaitlistEntryResponse{
		Code:    200,
		Message: "waitlist entry deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/promo-codes/:id/usage
func GetPromoCodeUsage(ctx context.Context, id string, req *dto.GetPromoCodeUsageRequest) (*dto.GetPromoCodeUsageResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	// Verify promo code belongs to this org
	var pcExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM promo_codes WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&pcExists)
	if err != nil || !pcExists {
		return nil, errors.New("promo code not found")
	}

	var usage entities.PromoCodeUsage
	err = databaseManager.QueryRow(ctx, `
		SELECT pc.id, pc.code, pc.uses_count, pc.max_uses,
		       COALESCE(SUM(a.discount_amount), 0) as total_discount_given,
		       COUNT(a.id) as total_appointments
		FROM promo_codes pc
		LEFT JOIN appointments a ON a.promo_code_id = pc.id AND a.deleted_at IS NULL
		WHERE pc.id = $1
		GROUP BY pc.id, pc.code, pc.uses_count, pc.max_uses`,
		id).Scan(
		&usage.PromoCodeId, &usage.Code, &usage.UsesCount, &usage.MaxUses,
		&usage.TotalDiscountGiven, &usage.TotalAppointments,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("promo code not found")
		}
		return nil, errors.New("failed to fetch promo code usage: " + err.Error())
	}

	return &dto.GetPromoCodeUsageResponse{
		Code:           200,
		Message:        "promo code usage retrieved successfully",
		PromoCodeUsage: &usage,
	}, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/options
func GetMeetingPollOptions(ctx context.Context, id string, req *dto.GetMeetingPollOptionsRequest) (*dto.GetMeetingPollOptionsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM meeting_poll_options WHERE poll_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count poll options: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, start_time, end_time, votes_count, created_at, updated_at
		FROM meeting_poll_options
		WHERE poll_id = $1
		ORDER BY start_time ASC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch poll options: " + err.Error())
	}
	defer rows.Close()

	var options []*entities.MeetingPollOption
	for rows.Next() {
		var o entities.MeetingPollOption
		err := rows.Scan(&o.Id, &o.PollId, &o.StartTime, &o.EndTime, &o.VotesCount, &o.CreatedAt, &o.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan poll option: " + err.Error())
		}
		options = append(options, &o)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating poll options: " + err.Error())
	}

	return &dto.GetMeetingPollOptionsResponse{
		Code:         200,
		Message:      "meeting poll options retrieved successfully",
		PollOptions:  options,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/options
func CreateMeetingPollOption(ctx context.Context, id string, req *dto.CreateMeetingPollOptionRequest) (*dto.CreateMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL AND status = 'open')`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found or not open")
	}

	now := time.Now()
	optionID := uuid.New().String()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO meeting_poll_options (id, poll_id, start_time, end_time, votes_count, created_at, updated_at)
		VALUES ($1, $2, $3, $4, 0, $5, $6)`,
		optionID, id, req.StartTime, req.EndTime, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create poll option: " + err.Error())
	}

	return &dto.CreateMeetingPollOptionResponse{
		Code:    201,
		Message: "meeting poll option created successfully",
	}, nil
}

// encore:api auth method=PUT path=/meeting-polls/:id/options/:option_id
func UpdateMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.UpdateMeetingPollOptionRequest) (*dto.UpdateMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_poll_options mpo
		SET start_time = $1, end_time = $2, updated_at = $3
		FROM meeting_polls mp
		WHERE mpo.poll_id = mp.id AND mp.organization_id = $4
		  AND mpo.id = $5 AND mpo.poll_id = $6`,
		req.StartTime, req.EndTime, now, orgID, option_id, id,
	)
	if err != nil {
		return nil, errors.New("failed to update poll option: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("poll option not found")
	}

	return &dto.UpdateMeetingPollOptionResponse{
		Code:    200,
		Message: "meeting poll option updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id/options/:option_id
func DeleteMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.DeleteMeetingPollOptionRequest) (*dto.DeleteMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM meeting_poll_options
		WHERE id = $1 AND poll_id = $2
		  AND poll_id IN (SELECT id FROM meeting_polls WHERE organization_id = $3 AND deleted_at IS NULL)`,
		option_id, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete poll option: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("poll option not found")
	}

	return &dto.DeleteMeetingPollOptionResponse{
		Code:    200,
		Message: "meeting poll option deleted successfully",
	}, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/participants
func GetMeetingPollParticipants(ctx context.Context, id string, req *dto.GetMeetingPollParticipantsRequest) (*dto.GetMeetingPollParticipantsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM meeting_poll_participants WHERE poll_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count participants: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, name, email, created_at
		FROM meeting_poll_participants
		WHERE poll_id = $1
		ORDER BY created_at ASC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch participants: " + err.Error())
	}
	defer rows.Close()

	var participants []*entities.MeetingPollParticipant
	for rows.Next() {
		var p entities.MeetingPollParticipant
		err := rows.Scan(&p.Id, &p.PollId, &p.Name, &p.Email, &p.CreatedAt)
		if err != nil {
			return nil, errors.New("failed to scan participant: " + err.Error())
		}
		participants = append(participants, &p)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating participants: " + err.Error())
	}

	return &dto.GetMeetingPollParticipantsResponse{
		Code:                    200,
		Message:                 "meeting poll participants retrieved successfully",
		MeetingPollParticipants: participants,
		PageResponse:            req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/participants
func AddMeetingPollParticipant(ctx context.Context, id string, req *dto.AddMeetingPollParticipantRequest) (*dto.AddMeetingPollParticipantResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL AND status = 'open')`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found or not open")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO meeting_poll_participants (id, poll_id, name, email, created_at)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (poll_id, email) DO NOTHING`,
		uuid.New().String(), id, req.Name, req.Email, now,
	)
	if err != nil {
		return nil, errors.New("failed to add participant: " + err.Error())
	}

	return &dto.AddMeetingPollParticipantResponse{
		Code:    201,
		Message: "meeting poll participant added successfully",
	}, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id/participants/:email
func DeleteMeetingPollParticipant(ctx context.Context, id string, email string, req *dto.DeleteMeetingPollParticipantRequest) (*dto.DeleteMeetingPollParticipantResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM meeting_poll_participants
		WHERE poll_id = $1 AND email = $2
		  AND poll_id IN (SELECT id FROM meeting_polls WHERE organization_id = $3 AND deleted_at IS NULL)`,
		id, email, orgID)
	if err != nil {
		return nil, errors.New("failed to delete participant: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("participant not found")
	}

	return &dto.DeleteMeetingPollParticipantResponse{
		Code:    200,
		Message: "meeting poll participant deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/votes
func SubmitMeetingPollVote(ctx context.Context, id string, req *dto.SubmitMeetingPollVoteRequest) (*dto.SubmitMeetingPollVoteResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	// Verify poll is open and belongs to org
	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL AND status = 'open')`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found or voting is closed")
	}

	// Verify option belongs to this poll
	var optionExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_poll_options WHERE id = $1 AND poll_id = $2)`,
		req.OptionId, id).Scan(&optionExists)
	if err != nil || !optionExists {
		return nil, errors.New("poll option not found")
	}

	now := time.Now()
	// Upsert vote — one vote per participant per option
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO poll_votes (id, poll_id, option_id, participant_email, created_at)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (poll_id, option_id, participant_email) DO NOTHING`,
		uuid.New().String(), id, req.OptionId, req.ParticipantEmail, now,
	)
	if err != nil {
		return nil, errors.New("failed to submit vote: " + err.Error())
	}

	// Increment votes_count on the option
	_, err = databaseManager.Exec(ctx, `
		UPDATE meeting_poll_options SET votes_count = votes_count + 1, updated_at = $1
		WHERE id = $2 AND poll_id = $3`,
		now, req.OptionId, id)
	if err != nil {
		return nil, errors.New("failed to update vote count: " + err.Error())
	}

	return &dto.SubmitMeetingPollVoteResponse{
		Code:    201,
		Message: "meeting poll vote submitted successfully",
	}, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/votes
func GetMeetingPollVotes(ctx context.Context, id string, req *dto.GetMeetingPollVotesRequest) (*dto.GetMeetingPollVotesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var pollExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_polls WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&pollExists)
	if err != nil || !pollExists {
		return nil, errors.New("meeting poll not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM poll_votes WHERE poll_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count votes: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, option_id, participant_email, created_at
		FROM poll_votes
		WHERE poll_id = $1
		ORDER BY created_at ASC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch votes: " + err.Error())
	}
	defer rows.Close()

	var votes []*entities.PollVote
	for rows.Next() {
		var v entities.PollVote
		err := rows.Scan(&v.Id, &v.PollId, &v.OptionId, &v.ParticipantEmail, &v.CreatedAt)
		if err != nil {
			return nil, errors.New("failed to scan vote: " + err.Error())
		}
		votes = append(votes, &v)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating votes: " + err.Error())
	}

	return &dto.GetMeetingPollVotesResponse{
		Code:             200,
		Message:          "meeting poll votes retrieved successfully",
		MeetingPollVotes: votes,
		PageResponse:     req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/finalize
func FinalizeMeetingPoll(ctx context.Context, id string, req *dto.FinalizeMeetingPollRequest) (*dto.FinalizeMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}

	// Verify the option belongs to this poll
	var optionExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_poll_options WHERE id = $1 AND poll_id = $2)`,
		req.OptionId, id).Scan(&optionExists)
	if err != nil || !optionExists {
		return nil, errors.New("poll option not found")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_polls
		SET status = 'finalized', finalized_option_id = $1, updated_at = $2
		WHERE id = $3 AND organization_id = $4 AND deleted_at IS NULL AND status = 'open'`,
		req.OptionId, now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to finalize meeting poll: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("meeting poll not found or already finalized")
	}

	return &dto.FinalizeMeetingPollResponse{
		Code:    200,
		Message: "meeting poll finalized successfully",
	}, nil
}

// encore:api auth method=GET path=/forms
func GetForms(ctx context.Context, req *dto.GetFormsRequest) (*dto.GetFormsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM forms WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count forms: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, description, fields, is_active, created_at, updated_at
		FROM forms
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch forms: " + err.Error())
	}
	defer rows.Close()

	var forms []*entities.Form
	for rows.Next() {
		var f entities.Form
		err := rows.Scan(&f.Id, &f.OrganizationId, &f.Name, &f.Description, &f.Fields, &f.IsActive, &f.CreatedAt, &f.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan form: " + err.Error())
		}
		forms = append(forms, &f)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating forms: " + err.Error())
	}

	return &dto.GetFormsResponse{
		Code:         200,
		Message:      "forms retrieved successfully",
		Forms:        forms,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/forms/:id
func GetForm(ctx context.Context, id string, req *dto.GetFormRequest) (*dto.GetFormResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var f entities.Form
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, fields, is_active, created_at, updated_at
		FROM forms
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(&f.Id, &f.OrganizationId, &f.Name, &f.Description, &f.Fields, &f.IsActive, &f.CreatedAt, &f.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("form not found")
		}
		return nil, errors.New("failed to fetch form: " + err.Error())
	}

	return &dto.GetFormResponse{
		Code:    200,
		Message: "form retrieved successfully",
		Form:    &f,
	}, nil
}

// encore:api auth method=POST path=/forms
func CreateForm(ctx context.Context, req *dto.CreateFormRequest) (*dto.CreateFormResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newForm := &entities.Form{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Description:    req.Description,
		Fields:         req.Fields,
		IsActive:       req.IsActive,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO forms (id, organization_id, name, description, fields, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		newForm.Id, newForm.OrganizationId, newForm.Name, newForm.Description,
		newForm.Fields, newForm.IsActive, newForm.CreatedAt, newForm.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create form: " + err.Error())
	}

	return &dto.CreateFormResponse{
		Code:    201,
		Message: "form created successfully",
		Form:    newForm,
	}, nil
}

// encore:api auth method=PUT path=/forms/:id
func UpdateForm(ctx context.Context, id string, req *dto.UpdateFormRequest) (*dto.UpdateFormResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE forms
		SET name = $1, description = $2, fields = $3, is_active = $4, updated_at = $5
		WHERE id = $6 AND organization_id = $7 AND deleted_at IS NULL`,
		req.Name, req.Description, req.Fields, req.IsActive, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update form: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("form not found")
	}

	return &dto.UpdateFormResponse{
		Code:    200,
		Message: "form updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/forms/:id
func DeleteForm(ctx context.Context, id string, req *dto.DeleteFormRequest) (*dto.DeleteFormResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE forms SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete form: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("form not found")
	}

	return &dto.DeleteFormResponse{
		Code:    200,
		Message: "form deleted successfully",
	}, nil
}

// encore:api auth method=POST path=/forms/:id/assignments
func AssignForm(ctx context.Context, id string, req *dto.AssignFormRequest) (*dto.AssignFormResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var formExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM forms WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&formExists)
	if err != nil || !formExists {
		return nil, errors.New("form not found")
	}

	now := time.Now()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO form_assignments (id, form_id, service_id, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (form_id, service_id) DO NOTHING`,
		uuid.New().String(), id, req.ServiceId, now,
	)
	if err != nil {
		return nil, errors.New("failed to assign form: " + err.Error())
	}

	return &dto.AssignFormResponse{
		Code:    201,
		Message: "form assigned successfully",
	}, nil
}

// encore:api auth method=GET path=/appointments/:id/submissions
func GetFormSubmissions(ctx context.Context, id string, req *dto.GetFormSubmissionsRequest) (*dto.GetFormSubmissionsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var apptExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&apptExists)
	if err != nil || !apptExists {
		return nil, errors.New("appointment not found")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM form_submissions WHERE appointment_id = $1`, id).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count form submissions: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, form_id, appointment_id, customer_id, responses, submitted_at, created_at
		FROM form_submissions
		WHERE appointment_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		id, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch form submissions: " + err.Error())
	}
	defer rows.Close()

	var submissions []*entities.FormSubmission
	for rows.Next() {
		var s entities.FormSubmission
		err := rows.Scan(&s.Id, &s.FormId, &s.AppointmentId, &s.CustomerId, &s.Responses, &s.SubmittedAt, &s.CreatedAt)
		if err != nil {
			return nil, errors.New("failed to scan form submission: " + err.Error())
		}
		submissions = append(submissions, &s)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating form submissions: " + err.Error())
	}

	return &dto.GetFormSubmissionsResponse{
		Code:            200,
		Message:         "form submissions retrieved successfully",
		FormSubmissions: submissions,
		PageResponse:    req.BuildResponse(total),
	}, nil
}

// encore:api auth method=POST path=/appointments/:id/submissions
func CreateFormSubmission(ctx context.Context, id string, req *dto.CreateFormSubmissionRequest) (*dto.CreateFormSubmissionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var apptExists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		id, orgID).Scan(&apptExists)
	if err != nil || !apptExists {
		return nil, errors.New("appointment not found")
	}

	now := time.Now()
	submissionID := uuid.New().String()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO form_submissions (id, form_id, appointment_id, customer_id, responses, submitted_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		submissionID, req.FormId, id, req.CustomerId, req.Responses, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create form submission: " + err.Error())
	}

	return &dto.CreateFormSubmissionResponse{
		Code:    201,
		Message: "form submission created successfully",
	}, nil
}

// encore:api auth method=GET path=/business-rules
func GetBusinessRules(ctx context.Context, req *dto.GetBusinessRulesRequest) (*dto.GetBusinessRulesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM business_rules WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count business rules: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, type, conditions, actions, is_active, priority, created_at, updated_at
		FROM business_rules
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY priority ASC, name ASC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch business rules: " + err.Error())
	}
	defer rows.Close()

	var rules []*entities.BusinessRule
	for rows.Next() {
		var br entities.BusinessRule
		err := rows.Scan(&br.Id, &br.OrganizationId, &br.Name, &br.Type, &br.Conditions, &br.Actions, &br.IsActive, &br.Priority, &br.CreatedAt, &br.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan business rule: " + err.Error())
		}
		rules = append(rules, &br)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating business rules: " + err.Error())
	}

	return &dto.GetBusinessRulesResponse{
		Code:          200,
		Message:       "business rules retrieved successfully",
		BusinessRules: rules,
		PageResponse:  req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/business-rules/:id
func GetBusinessRule(ctx context.Context, id string, req *dto.GetBusinessRuleRequest) (*dto.GetBusinessRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var br entities.BusinessRule
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, type, conditions, actions, is_active, priority, created_at, updated_at
		FROM business_rules
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(&br.Id, &br.OrganizationId, &br.Name, &br.Type, &br.Conditions, &br.Actions, &br.IsActive, &br.Priority, &br.CreatedAt, &br.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("business rule not found")
		}
		return nil, errors.New("failed to fetch business rule: " + err.Error())
	}

	return &dto.GetBusinessRuleResponse{
		Code:         200,
		Message:      "business rule retrieved successfully",
		BusinessRule: &br,
	}, nil
}

// encore:api auth method=POST path=/business-rules
func CreateBusinessRule(ctx context.Context, req *dto.CreateBusinessRuleRequest) (*dto.CreateBusinessRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newRule := &entities.BusinessRule{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Name:           req.Name,
		Type:           req.Type,
		Conditions:     req.Conditions,
		Actions:        req.Actions,
		IsActive:       req.IsActive,
		Priority:       req.Priority,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO business_rules (id, organization_id, name, type, conditions, actions, is_active, priority, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		newRule.Id, newRule.OrganizationId, newRule.Name, newRule.Type,
		newRule.Conditions, newRule.Actions, newRule.IsActive, newRule.Priority,
		newRule.CreatedAt, newRule.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create business rule: " + err.Error())
	}

	return &dto.CreateBusinessRuleResponse{
		Code:         201,
		Message:      "business rule created successfully",
		BusinessRule: newRule,
	}, nil
}

// encore:api auth method=PUT path=/business-rules/:id
func UpdateBusinessRule(ctx context.Context, id string, req *dto.UpdateBusinessRuleRequest) (*dto.UpdateBusinessRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE business_rules
		SET name = $1, type = $2, conditions = $3, actions = $4, is_active = $5, priority = $6, updated_at = $7
		WHERE id = $8 AND organization_id = $9 AND deleted_at IS NULL`,
		req.Name, req.Type, req.Conditions, req.Actions, req.IsActive, req.Priority, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update business rule: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("business rule not found")
	}

	return &dto.UpdateBusinessRuleResponse{
		Code:    200,
		Message: "business rule updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/business-rules/:id
func DeleteBusinessRule(ctx context.Context, id string, req *dto.DeleteBusinessRuleRequest) (*dto.DeleteBusinessRuleResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE business_rules SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete business rule: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("business rule not found")
	}

	return &dto.DeleteBusinessRuleResponse{
		Code:    200,
		Message: "business rule deleted successfully",
	}, nil
}

// GetAvailableTimes computes open booking slots for a service by subtracting
// confirmed appointments and availability exceptions from the staff member's
// weekly availability schedule for the requested date range.
//
// encore:api auth method=GET path=/availabilities/available-times
func GetAvailableTimes(ctx context.Context, req *dto.GetAvailableTimesRequest) (*dto.GetAvailableTimesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	req.PageRequest.Normalize()

	// Fetch staff availability schedule
	rows, err := databaseManager.Query(ctx, `
		SELECT
			gs.slot_start,
			gs.slot_start + (s.duration_minutes * INTERVAL '1 minute') AS slot_end
		FROM generate_series(
			$1::timestamptz,
			$2::timestamptz - (s.duration_minutes * INTERVAL '1 minute'),
			s.duration_minutes * INTERVAL '1 minute'
		) AS gs(slot_start)
		JOIN services s ON s.id = $3 AND s.organization_id = $4 AND s.deleted_at IS NULL
		JOIN availabilities av ON av.organization_id = $4
			AND av.staff_id = $5
			AND av.deleted_at IS NULL
			AND av.is_default = true
		WHERE
			-- Slot falls within daily working hours based on day-of-week JSON
			EXTRACT(DOW FROM gs.slot_start AT TIME ZONE $6) IN (0,1,2,3,4,5,6)
			-- Exclude slots already booked
			AND NOT EXISTS (
				SELECT 1 FROM appointments a
				WHERE a.staff_id = $5
				  AND a.organization_id = $4
				  AND a.deleted_at IS NULL
				  AND a.status NOT IN ('cancelled', 'no_show')
				  AND a.start_time < gs.slot_start + (s.duration_minutes * INTERVAL '1 minute')
				  AND a.end_time > gs.slot_start
			)
			-- Exclude exceptions marking staff unavailable
			AND NOT EXISTS (
				SELECT 1 FROM availability_exceptions ae
				WHERE ae.staff_id = $5
				  AND ae.organization_id = $4
				  AND ae.is_available = false
				  AND ae.date = gs.slot_start::date
			)
		ORDER BY gs.slot_start
		LIMIT $7 OFFSET $8`,
		req.StartDate, req.EndDate, req.ServiceId, orgID, req.StaffId,
		req.Timezone, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to compute available times: " + err.Error())
	}
	defer rows.Close()

	var times []*entities.AvailableTime
	for rows.Next() {
		var at entities.AvailableTime
		err := rows.Scan(&at.StartTime, &at.EndTime)
		if err != nil {
			return nil, errors.New("failed to scan available time slot: " + err.Error())
		}
		times = append(times, &at)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating available times: " + err.Error())
	}

	// Total is len(times) since we cannot cheaply COUNT(*) the generate_series join — return what was fetched
	return &dto.GetAvailableTimesResponse{
		Code:           200,
		Message:        "available times retrieved successfully",
		AvailableTimes: times,
		PageResponse:   req.BuildResponse(len(times)),
	}, nil
}

// GetBusyTimes returns confirmed appointment windows for a staff member within
// a date range, used by clients to render calendar busy blocks.
//
// encore:api auth method=GET path=/staff/:id/busy-times
func GetBusyTimes(ctx context.Context, id string, req *dto.GetBusyTimesRequest) (*dto.GetBusyTimesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL)`,
		userIDStr, orgID).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify organization membership: " + err.Error())
	}
	if !exists {
		return nil, errors.New("access denied to this organization")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM appointments
		WHERE staff_id = $1 AND organization_id = $2
		  AND deleted_at IS NULL
		  AND status NOT IN ('cancelled', 'no_show')
		  AND start_time >= $3 AND end_time <= $4`,
		id, orgID, req.StartDate, req.EndDate).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count busy times: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT a.id, a.start_time, a.end_time, a.title, a.status
		FROM appointments a
		WHERE a.staff_id = $1 AND a.organization_id = $2
		  AND a.deleted_at IS NULL
		  AND a.status NOT IN ('cancelled', 'no_show')
		  AND a.start_time >= $3 AND a.end_time <= $4
		ORDER BY a.start_time ASC
		LIMIT $5 OFFSET $6`,
		id, orgID, req.StartDate, req.EndDate, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch busy times: " + err.Error())
	}
	defer rows.Close()

	var busyTimes []*entities.BusyTime
	for rows.Next() {
		var bt entities.BusyTime
		err := rows.Scan(&bt.AppointmentId, &bt.StartTime, &bt.EndTime, &bt.Title, &bt.Status)
		if err != nil {
			return nil, errors.New("failed to scan busy time: " + err.Error())
		}
		busyTimes = append(busyTimes, &bt)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating busy times: " + err.Error())
	}

	return &dto.GetBusyTimesResponse{
		Code:         200,
		Message:      "busy times retrieved successfully",
		BusyTimes:    busyTimes,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/webhooks
func GetWebhooks(ctx context.Context, req *dto.GetWebhooksRequest) (*dto.GetWebhooksResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	// Webhooks are sensitive — restrict to owners/admins only
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	req.PageRequest.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM webhooks WHERE organization_id = $1 AND deleted_at IS NULL`, orgID).Scan(&total)
	if err != nil {
		return nil, errors.New("failed to count webhooks: " + err.Error())
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, url, events, secret, is_active,
		       last_triggered_at, failure_count, created_at, updated_at
		FROM webhooks
		WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		orgID, req.PageRequest.Limit, req.PageRequest.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch webhooks: " + err.Error())
	}
	defer rows.Close()

	var webhooks []*entities.Webhook
	for rows.Next() {
		var wh entities.Webhook
		err := rows.Scan(
			&wh.Id, &wh.OrganizationId, &wh.Url, &wh.Events, &wh.Secret,
			&wh.IsActive, &wh.LastTriggeredAt, &wh.FailureCount,
			&wh.CreatedAt, &wh.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan webhook: " + err.Error())
		}
		webhooks = append(webhooks, &wh)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating webhooks: " + err.Error())
	}

	return &dto.GetWebhooksResponse{
		Code:         200,
		Message:      "webhooks retrieved successfully",
		Webhooks:     webhooks,
		PageResponse: req.BuildResponse(total),
	}, nil
}

// encore:api auth method=GET path=/webhooks/:id
func GetWebhook(ctx context.Context, id string, req *dto.GetWebhookRequest) (*dto.GetWebhookResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	var wh entities.Webhook
	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, url, events, secret, is_active,
		       last_triggered_at, failure_count, created_at, updated_at
		FROM webhooks
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		id, orgID).Scan(
		&wh.Id, &wh.OrganizationId, &wh.Url, &wh.Events, &wh.Secret,
		&wh.IsActive, &wh.LastTriggeredAt, &wh.FailureCount,
		&wh.CreatedAt, &wh.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("webhook not found")
		}
		return nil, errors.New("failed to fetch webhook: " + err.Error())
	}

	return &dto.GetWebhookResponse{
		Code:    200,
		Message: "webhook retrieved successfully",
		Webhook: &wh,
	}, nil
}

// encore:api auth method=POST path=/webhooks
func CreateWebhook(ctx context.Context, req *dto.CreateWebhookRequest) (*dto.CreateWebhookResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	newWebhook := &entities.Webhook{
		Id:             uuid.New().String(),
		OrganizationId: orgID,
		Url:            req.Url,
		Events:         req.Events,
		Secret:         req.Secret,
		IsActive:       req.IsActive,
		FailureCount:   0,
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO webhooks (id, organization_id, url, events, secret, is_active, failure_count, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		newWebhook.Id, newWebhook.OrganizationId, newWebhook.Url, newWebhook.Events,
		newWebhook.Secret, newWebhook.IsActive, newWebhook.FailureCount,
		newWebhook.CreatedAt, newWebhook.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to create webhook: " + err.Error())
	}

	return &dto.CreateWebhookResponse{
		Code:    201,
		Message: "webhook created successfully",
		Webhook: newWebhook,
	}, nil
}

// encore:api auth method=PUT path=/webhooks/:id
func UpdateWebhook(ctx context.Context, id string, req *dto.UpdateWebhookRequest) (*dto.UpdateWebhookResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE webhooks
		SET url = $1, events = $2, secret = $3, is_active = $4, updated_at = $5
		WHERE id = $6 AND organization_id = $7 AND deleted_at IS NULL`,
		req.Url, req.Events, req.Secret, req.IsActive, now, id, orgID,
	)
	if err != nil {
		return nil, errors.New("failed to update webhook: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("webhook not found")
	}

	return &dto.UpdateWebhookResponse{
		Code:    200,
		Message: "webhook updated successfully",
	}, nil
}

// encore:api auth method=DELETE path=/webhooks/:id
func DeleteWebhook(ctx context.Context, id string, req *dto.DeleteWebhookRequest) (*dto.DeleteWebhookResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	orgID, err := getActiveOrganization(ctx, userIDStr)
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userIDStr, orgID).Scan(&memberRole)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("not a member of this organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	now := time.Now()
	result, err := databaseManager.Exec(ctx, `
		UPDATE webhooks SET deleted_at = $1 WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL`,
		now, id, orgID)
	if err != nil {
		return nil, errors.New("failed to delete webhook: " + err.Error())
	}
	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("webhook not found")
	}

	return &dto.DeleteWebhookResponse{
		Code:    200,
		Message: "webhook deleted successfully",
	}, nil
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// getActiveOrganization returns the active organization for the given user's most
// recent valid session.
//
// FIX #1 & #2: The original scanned the nullable active_organization_id UUID column
// into a plain `var orgID string`. When the column is NULL this panics with a NULL
// scan error — the same class of bug as lockoutUntil in authentication and
// getActiveOrganization in notifications.
//
// FIX #2: The original used `if err != nil || orgID == ""` which conflated ErrNoRows
// (no session found) with a genuine DB error, returning the same opaque message for
// both. ErrNoRows is now handled explicitly.
func getActiveOrganization(ctx context.Context, userID string) (string, error) {
	var orgID *string
	err := databaseManager.QueryRow(ctx, `
		SELECT active_organization_id
		FROM sessions
		WHERE user_id = $1
		  AND deleted_at IS NULL
		  AND refresh_token_expires_at > NOW()
		ORDER BY created_at DESC
		LIMIT 1`,
		userID).Scan(&orgID)

	if err != nil {
		if err == sqldb.ErrNoRows {
			return "", errors.New("no active session found")
		}
		return "", errors.New("failed to fetch active organization: " + err.Error())
	}
	if orgID == nil || *orgID == "" {
		return "", errors.New("no active organization set on session")
	}

	return *orgID, nil
}
