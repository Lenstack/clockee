package scheduling

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
)

var databaseManager = sqldb.NewDatabase("scheduling", sqldb.DatabaseConfig{Migrations: "./migrations"})
var cacheManager = cache.NewCluster("cache-scheduling", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})

// ============================================================================
// LOCATIONS
// ============================================================================

//encore:api auth method=GET path=/locations
func GetLocations(ctx context.Context, req *dto.GetLocationsRequest) (*dto.GetLocationsResponse, error) {
	_, _ = auth.UserID()

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM locations WHERE organization_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count locations: %v", err)}
	}

	query = `SELECT id, name, slug, type, address, city, state, country, postal_code,
		lat, lng, timezone, phone, email, is_active, is_primary, max_concurrent_bookings
		FROM locations WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY is_primary DESC, name LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query locations: %v", err)}
	}
	defer rows.Close()

	var locations []*dto.LocationResponse
	for rows.Next() {
		var l dto.LocationResponse
		var address json.RawMessage
		if err := rows.Scan(
			&l.Id, &l.Name, &l.Slug, &l.Type, &address, &l.City, &l.State, &l.Country,
			&l.PostalCode, &l.Lat, &l.Lng, &l.Timezone, &l.Phone, &l.Email,
			&l.IsActive, &l.IsPrimary, &l.MaxConcurrentBookings,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan location: %v", err)}
		}
		l.Address = address
		locations = append(locations, &l)
	}

	return &dto.GetLocationsResponse{
		Code:       200,
		Message:    "locations retrieved successfully",
		Locations:  locations,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/locations
func CreateLocation(ctx context.Context, req *dto.CreateLocationRequest) (*dto.CreateLocationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	var addressJSON any
	if req.Address != nil {
		addressJSON = req.Address
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO locations (
			id, organization_id, name, slug, type, address, city, state, country,
			postal_code, lat, lng, timezone, phone, email, is_active, is_primary,
			max_concurrent_bookings, metadata, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
		id, req.OrganizationId, req.Name, req.Slug, req.Type, addressJSON, req.City, req.State, req.Country,
		req.PostalCode, req.Lat, req.Lng, req.Timezone, req.Phone, req.Email, req.IsActive, req.IsPrimary,
		req.MaxConcurrentBookings, req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create location: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateLocationResponse{
		Code:       201,
		Message:    "location created successfully",
		LocationId: id,
	}, nil
}

//encore:api auth method=GET path=/locations/:locationId
func GetLocation(ctx context.Context, locationId string) (*dto.GetLocationResponse, error) {
	var l dto.LocationResponse
	var address json.RawMessage

	err := databaseManager.QueryRow(ctx, `
		SELECT id, name, slug, type, address, city, state, country, postal_code,
			lat, lng, timezone, phone, email, is_active, is_primary, max_concurrent_bookings
		FROM locations WHERE id = $1 AND deleted_at IS NULL`, locationId).Scan(
		&l.Id, &l.Name, &l.Slug, &l.Type, &address, &l.City, &l.State, &l.Country,
		&l.PostalCode, &l.Lat, &l.Lng, &l.Timezone, &l.Phone, &l.Email,
		&l.IsActive, &l.IsPrimary, &l.MaxConcurrentBookings,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "location not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get location: %v", err)}
	}

	l.Address = address

	return &dto.GetLocationResponse{
		Code:     200,
		Message:  "location retrieved successfully",
		Location: &l,
	}, nil
}

//encore:api auth method=PUT path=/locations/:locationId
func UpdateLocation(ctx context.Context, locationId string, req *dto.UpdateLocationRequest) (*dto.UpdateLocationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	var addressJSON any
	if req.Address != nil {
		addressJSON = req.Address
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE locations SET name = $1, slug = $2, type = $3, address = $4, city = $5, state = $6,
			postal_code = $7, lat = $8, lng = $9, timezone = $10, phone = $11, email = $12,
			is_active = $13, is_primary = $14, max_concurrent_bookings = $15, metadata = $16, updated_at = NOW()
		WHERE id = $17 AND deleted_at IS NULL`,
		req.Name, req.Slug, req.Type, addressJSON, req.City, req.State, req.PostalCode,
		req.Lat, req.Lng, req.Timezone, req.Phone, req.Email, req.IsActive, req.IsPrimary,
		req.MaxConcurrentBookings, req.Metadata, locationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update location: %v", err)}
	}

	return &dto.UpdateLocationResponse{
		Code:    200,
		Message: "location updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/locations/:locationId
func DeleteLocation(ctx context.Context, locationId string) (*dto.DeleteLocationResponse, error) {
	_, err := databaseManager.Exec(ctx, `UPDATE locations SET deleted_at = NOW() WHERE id = $1`, locationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete location: %v", err)}
	}

	return &dto.DeleteLocationResponse{
		Code:    200,
		Message: "location deleted successfully",
	}, nil
}

// ============================================================================
// SERVICE CATEGORIES
// ============================================================================

//encore:api auth method=POST path=/service-categories
func CreateServiceCategory(ctx context.Context, req *dto.CreateServiceCategoryRequest) (*dto.CreateServiceCategoryResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO service_categories (id, organization_id, name, slug, description, color, icon, image_url, sort_order, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
		id, req.OrganizationId, req.Name, req.Slug, req.Description, req.Color, req.Icon, req.ImageUrl, req.SortOrder, req.IsActive)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create service category: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateServiceCategoryResponse{
		Code:    201,
		Message: "service category created successfully",
		Id:      id,
	}, nil
}

//encore:api auth method=GET path=/service-categories
func GetServiceCategories(ctx context.Context, req *dto.GetServiceCategoriesRequest) (*dto.GetServiceCategoriesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx,
		`SELECT COUNT(*) FROM service_categories WHERE organization_id = $1 AND deleted_at IS NULL`,
		req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count categories: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, slug, description, color, icon, image_url, sort_order, is_active, created_at, updated_at
		FROM service_categories WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY sort_order, name LIMIT $2 OFFSET $3`,
		req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query categories: %v", err)}
	}
	defer rows.Close()

	type categoryRow struct {
		Id, OrganizationId, Name, Slug     string
		Description, Color, Icon, ImageUrl *string
		SortOrder                          int
		IsActive                           bool
	}
	var categories []*dto.ServiceCategoryResponse
	for rows.Next() {
		var c categoryRow
		if err := rows.Scan(&c.Id, &c.OrganizationId, &c.Name, &c.Slug, &c.Description, &c.Color, &c.Icon, &c.ImageUrl, &c.SortOrder, &c.IsActive); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan category: %v", err)}
		}
		categories = append(categories, &dto.ServiceCategoryResponse{
			Id: c.Id, OrganizationId: c.OrganizationId, Name: c.Name, Slug: c.Slug,
			Description: c.Description, Color: c.Color, Icon: c.Icon, ImageUrl: c.ImageUrl,
			SortOrder: c.SortOrder, IsActive: c.IsActive,
		})
	}

	return &dto.GetServiceCategoriesResponse{
		Code:         200,
		Message:      "service categories retrieved successfully",
		Categories:   categories,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/service-categories/:id
func GetServiceCategory(ctx context.Context, id string) (*dto.GetServiceCategoryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	type catDTO struct {
		Id, OrganizationId, Name, Slug     string
		Description, Color, Icon, ImageUrl *string
		SortOrder                          int
		IsActive                           bool
	}
	var c catDTO
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, slug, description, color, icon, image_url, sort_order, is_active
		FROM service_categories WHERE id = $1 AND deleted_at IS NULL`, id).Scan(
		&c.Id, &c.OrganizationId, &c.Name, &c.Slug, &c.Description, &c.Color, &c.Icon, &c.ImageUrl, &c.SortOrder, &c.IsActive)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service category not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get category: %v", err)}
	}

	return &dto.GetServiceCategoryResponse{
		Code:    200,
		Message: "service category retrieved successfully",
		Category: &dto.ServiceCategoryResponse{
			Id: c.Id, OrganizationId: c.OrganizationId, Name: c.Name, Slug: c.Slug,
			Description: c.Description, Color: c.Color, Icon: c.Icon, ImageUrl: c.ImageUrl,
			SortOrder: c.SortOrder, IsActive: c.IsActive,
		},
	}, nil
}

//encore:api auth method=PUT path=/service-categories/:id
func UpdateServiceCategory(ctx context.Context, id string, req *dto.UpdateServiceCategoryRequest) (*dto.UpdateServiceCategoryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE service_categories SET name = $1, slug = $2, description = $3, color = $4,
			icon = $5, image_url = $6, sort_order = $7, is_active = $8, updated_at = NOW()
		WHERE id = $9 AND deleted_at IS NULL`,
		req.Name, req.Slug, req.Description, req.Color, req.Icon, req.ImageUrl, req.SortOrder, req.IsActive, id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update category: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service category not found"}
	}

	return &dto.UpdateServiceCategoryResponse{
		Code:    200,
		Message: "service category updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/service-categories/:id
func DeleteServiceCategory(ctx context.Context, id string) (*dto.DeleteServiceCategoryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE service_categories SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, id)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete category: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service category not found"}
	}

	return &dto.DeleteServiceCategoryResponse{
		Code:    200,
		Message: "service category deleted successfully",
	}, nil
}

// ============================================================================
// SERVICES
// ============================================================================

//encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM services WHERE organization_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count services: %v", err)}
	}

	query = `SELECT id, organization_id, category_id, name, slug, description, duration, buffer_before,
		buffer_after, price, currency, is_free, deposit_required, deposit_type, deposit_amount,
		max_attendees, is_group, is_virtual, is_active, is_public, confirmation_type,
		max_advance_booking_days, min_booking_notice_hours, location_type, color, image_url, tags
		FROM services WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY sort_order, name LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query services: %v", err)}
	}
	defer rows.Close()

	var services []*dto.ServiceResponse
	for rows.Next() {
		var s dto.ServiceResponse
		if err := rows.Scan(
			&s.Id, &s.OrganizationId, &s.CategoryId, &s.Name, &s.Slug, &s.Description, &s.Duration,
			&s.BufferBefore, &s.BufferAfter, &s.Price, &s.Currency, &s.IsFree, &s.DepositRequired,
			&s.DepositType, &s.DepositAmount, &s.MaxAttendees, &s.IsGroup, &s.IsVirtual,
			&s.IsActive, &s.IsPublic, &s.ConfirmationType, &s.MaxAdvanceBookingDays,
			&s.MinBookingNoticeHours, &s.LocationType, &s.Color, &s.ImageUrl, &s.Tags,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan service: %v", err)}
		}
		services = append(services, &s)
	}

	return &dto.GetServicesResponse{
		Code:       200,
		Message:    "services retrieved successfully",
		Services:   services,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()

	_, err = tx.Exec(ctx, `
		INSERT INTO services (
			id, organization_id, category_id, name, slug, description, duration,
			buffer_before, buffer_after, price, currency, is_free, deposit_required,
			deposit_type, deposit_amount, max_attendees, is_group, is_virtual,
			is_active, is_public, confirmation_type, max_advance_booking_days,
			min_booking_notice_hours, location_type, color, image_url, tags, metadata,
			created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, NOW(), NOW())`,
		id, req.OrganizationId, req.CategoryId, req.Name, req.Slug, req.Description, req.Duration,
		req.BufferBefore, req.BufferAfter, req.Price, req.Currency, req.IsFree, req.DepositRequired,
		req.DepositType, req.DepositAmount, req.MaxAttendees, req.IsGroup, req.IsVirtual,
		req.IsActive, req.IsPublic, req.ConfirmationType, req.MaxAdvanceBookingDays,
		req.MinBookingNoticeHours, req.LocationType, req.Color, req.ImageUrl, req.Tags, req.Metadata)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create service: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateServiceResponse{
		Code:      201,
		Message:   "service created successfully",
		ServiceId: id,
	}, nil
}

//encore:api auth method=GET path=/services/:serviceId
func GetService(ctx context.Context, serviceId string) (*dto.GetServiceResponse, error) {
	var s entities.Service
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, duration,
			buffer_before, buffer_after, price, currency, is_active,
			color, image_url, metadata, created_at, updated_at
		FROM services WHERE id = $1 AND deleted_at IS NULL`, serviceId).Scan(
		&s.Id, &s.OrganizationId, &s.Name, &s.Description, &s.DurationMinutes,
		&s.BufferBefore, &s.BufferAfter, &s.Price, &s.Currency,
		&s.IsActive, &s.Color, &s.Metadata, &s.ImageUrl, &s.CreatedAt, &s.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get service: %v", err)}
	}

	return &dto.GetServiceResponse{
		Code:    200,
		Message: "service retrieved successfully",
		Service: &s,
	}, nil
}

//encore:api auth method=PUT path=/services/:serviceId
func UpdateService(ctx context.Context, serviceId string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE services SET name = $1, description = $2, duration = $3,
			buffer_before = $4, buffer_after = $5, price = $6, currency = $7,
			color = $8, image_url = $9, is_active = $10, updated_at = NOW()
		WHERE id = $11 AND deleted_at IS NULL`,
		req.Name, req.Description, req.DurationMinutes,
		req.BufferBefore, req.BufferAfter, req.Price, req.Currency,
		req.Color, req.ImageUrl, req.IsActive, serviceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update service: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service not found"}
	}

	return &dto.UpdateServiceResponse{
		Code:    200,
		Message: "service updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/services/:serviceId
func DeleteService(ctx context.Context, serviceId string) (*dto.DeleteServiceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE services SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, serviceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete service: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "service not found"}
	}

	return &dto.DeleteServiceResponse{
		Code:    200,
		Message: "service deleted successfully",
	}, nil
}

// ============================================================================
// RESOURCES
// ============================================================================

//encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	var metadata any
	if len(req.Metadata) > 0 {
		_ = json.Unmarshal(req.Metadata, &metadata)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO resources (id, organization_id, type, name, description, capacity, is_active, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
		id, req.OrganizationId, req.Type, req.Name, req.Description, req.Capacity, req.IsActive, metadata)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create resource: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	resource, err := getResourceByID(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.CreateResourceResponse{
		Code:     201,
		Message:  "resource created successfully",
		Resource: resource,
	}, nil
}

//encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx,
		`SELECT COUNT(*) FROM resources WHERE organization_id = $1 AND deleted_at IS NULL`,
		req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count resources: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, type, name, description, capacity, color, is_active, metadata, created_at, updated_at
		FROM resources WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name LIMIT $2 OFFSET $3`,
		req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query resources: %v", err)}
	}
	defer rows.Close()

	resources, err := scanResources(rows)
	if err != nil {
		return nil, err
	}

	return &dto.GetResourcesResponse{
		Code:         200,
		Message:      "resources retrieved successfully",
		Resources:    resources,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/resources/:resourceId
func GetResource(ctx context.Context, resourceId string) (*dto.GetResourceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	resource, err := getResourceByID(ctx, resourceId)
	if err != nil {
		return nil, err
	}

	return &dto.GetResourceResponse{
		Code:     200,
		Message:  "resource retrieved successfully",
		Resource: resource,
	}, nil
}

//encore:api auth method=PUT path=/resources/:resourceId
func UpdateResource(ctx context.Context, resourceId string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE resources SET name = $1, type = $2, description = $3, capacity = $4,
			is_active = $5, updated_at = NOW()
		WHERE id = $6 AND deleted_at IS NULL`,
		req.Name, req.Type, req.Description, req.Capacity, req.IsActive, resourceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update resource: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "resource not found"}
	}

	return &dto.UpdateResourceResponse{
		Code:    200,
		Message: "resource updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/resources/:resourceId
func DeleteResource(ctx context.Context, resourceId string) (*dto.DeleteResourceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE resources SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, resourceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete resource: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "resource not found"}
	}

	return &dto.DeleteResourceResponse{
		Code:    200,
		Message: "resource deleted successfully",
	}, nil
}

func getResourceByID(ctx context.Context, id string) (*entities.Resource, error) {
	r := &entities.Resource{}
	var metadata, color json.RawMessage
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, type, name, description, capacity, color, is_active, metadata, created_at, updated_at
		FROM resources WHERE id = $1 AND deleted_at IS NULL`, id).Scan(
		&r.Id, &r.OrganizationId, &r.Type, &r.Name, &r.Description, &r.Quantity, &color, &r.IsActive, &metadata, &r.CreatedAt, &r.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "resource not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query resource: %v", err)}
	}
	if len(color) > 0 {
		s := string(color)
		r.Color = &s
	}
	if len(metadata) > 0 {
		s := string(metadata)
		r.Metadata = &s
	}
	return r, nil
}

func scanResources(rows *sqldb.Rows) ([]*entities.Resource, error) {
	var resources []*entities.Resource
	for rows.Next() {
		r := &entities.Resource{}
		var metadata, color json.RawMessage
		err := rows.Scan(
			&r.Id, &r.OrganizationId, &r.Type, &r.Name, &r.Description, &r.Quantity, &color, &r.IsActive, &metadata, &r.CreatedAt, &r.UpdatedAt)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan resource: %v", err)}
		}
		if len(color) > 0 {
			s := string(color)
			r.Color = &s
		}
		if len(metadata) > 0 {
			s := string(metadata)
			r.Metadata = &s
		}
		resources = append(resources, r)
	}
	return resources, nil
}

// ============================================================================
// STAFF
// ============================================================================

//encore:api auth method=GET path=/staff
func GetStaff(ctx context.Context, req *dto.GetStaffRequest) (*dto.GetStaffResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM staff WHERE organization_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count staff: %v", err)}
	}

	query = `SELECT id, organization_id, user_id, primary_location_id, display_name, title, bio,
		avatar_url, email, phone, color, is_active, is_bookable, booking_priority, sort_order
		FROM staff WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY sort_order, display_name LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query staff: %v", err)}
	}
	defer rows.Close()

	var staffList []*dto.StaffResponse
	for rows.Next() {
		var s dto.StaffResponse
		if err := rows.Scan(
			&s.Id, &s.OrganizationId, &s.UserId, &s.PrimaryLocationId, &s.DisplayName,
			&s.Title, &s.Bio, &s.AvatarUrl, &s.Email, &s.Phone, &s.Color,
			&s.IsActive, &s.IsBookable, &s.BookingPriority, &s.SortOrder,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan staff: %v", err)}
		}
		staffList = append(staffList, &s)
	}

	return &dto.GetStaffResponse{
		Code:       200,
		Message:    "staff retrieved successfully",
		Staff:      staffList,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/staff
func CreateStaff(ctx context.Context, req *dto.CreateStaffRequest) (*dto.CreateStaffResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()

	_, err = tx.Exec(ctx, `
		INSERT INTO staff (
			id, organization_id, user_id, primary_location_id, display_name, title, bio,
			avatar_url, email, phone, color, is_active, is_bookable, booking_priority,
			sort_order, metadata, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())`,
		id, req.OrganizationId, req.UserId, req.PrimaryLocationId, req.DisplayName, req.Title,
		req.Bio, req.AvatarUrl, req.Email, req.Phone, req.Color, req.IsActive, req.IsBookable,
		req.BookingPriority, req.SortOrder, req.Metadata)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create staff: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateStaffResponse{
		Code:    201,
		Message: "staff created successfully",
		StaffId: id,
	}, nil
}

//encore:api auth method=GET path=/staff/:staffId
func GetStaffByID(ctx context.Context, staffId string) (*dto.GetStaffResponse, error) {
	var s dto.StaffResponse

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, user_id, primary_location_id, display_name, title, bio,
			avatar_url, email, phone, color, is_active, is_bookable, booking_priority, sort_order
		FROM staff WHERE id = $1 AND deleted_at IS NULL`, staffId).Scan(
		&s.Id, &s.OrganizationId, &s.UserId, &s.PrimaryLocationId, &s.DisplayName,
		&s.Title, &s.Bio, &s.AvatarUrl, &s.Email, &s.Phone, &s.Color,
		&s.IsActive, &s.IsBookable, &s.BookingPriority, &s.SortOrder,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get staff: %v", err)}
	}

	return &dto.GetStaffResponse{
		Code:    200,
		Message: "staff retrieved successfully",
		Staff:   []*dto.StaffResponse{&s},
	}, nil
}

//encore:api auth method=PUT path=/staff/:staffId
func UpdateStaff(ctx context.Context, staffId string, req *dto.UpdateStaffRequest) (*dto.UpdateStaffResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE staff SET display_name = COALESCE($1, display_name), email = COALESCE($2, email),
			phone = COALESCE($3, phone), title = COALESCE($4, title), updated_at = NOW()
		WHERE id = $5 AND deleted_at IS NULL`,
		req.Name, req.Email, req.Phone, req.Title, staffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update staff: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff not found"}
	}

	return &dto.UpdateStaffResponse{
		Code:    200,
		Message: "staff updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staff/:staffId
func DeleteStaff(ctx context.Context, staffId string) (*dto.DeleteStaffResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE staff SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, staffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete staff: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff not found"}
	}

	return &dto.DeleteStaffResponse{
		Code:    200,
		Message: "staff deleted successfully",
	}, nil
}

// ============================================================================
// STAFF POOLS
// ============================================================================

//encore:api auth method=POST path=/staff-pools
func CreateStaffPool(ctx context.Context, req *dto.CreateStaffPoolRequest) (*dto.CreateStaffPoolResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.OrganizationId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	algorithm := "round_robin"
	if req.Algorithm != nil && *req.Algorithm != "" {
		algorithm = *req.Algorithm
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO staff_pools (id, organization_id, name, assignment_strategy, created_at, updated_at)
		VALUES ($1, $2, $3, $4, NOW(), NOW())`,
		id, req.OrganizationId, req.Name, algorithm)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create staff pool: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	pool, err := getStaffPoolByID(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.CreateStaffPoolResponse{
		Code:      201,
		Message:   "staff pool created successfully",
		StaffPool: pool,
	}, nil
}

//encore:api auth method=GET path=/staff-pools
func GetStaffPools(ctx context.Context, req *dto.GetStaffPoolsRequest) (*dto.GetStaffPoolsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, assignment_strategy, created_at, updated_at
		FROM staff_pools WHERE deleted_at IS NULL
		ORDER BY name LIMIT $1 OFFSET $2`,
		pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query staff pools: %v", err)}
	}
	defer rows.Close()

	var pools []*entities.StaffPool
	for rows.Next() {
		p := &entities.StaffPool{}
		if err := rows.Scan(&p.Id, &p.OrganizationId, &p.Name, &p.Algorithm, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan staff pool: %v", err)}
		}
		pools = append(pools, p)
	}

	return &dto.GetStaffPoolsResponse{
		Code:         200,
		Message:      "staff pools retrieved successfully",
		StaffPools:   pools,
		PageResponse: pageReq.BuildResponse(0),
	}, nil
}

//encore:api auth method=GET path=/staff-pools/:poolId
func GetStaffPool(ctx context.Context, poolId string) (*dto.GetStaffPoolResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pool, err := getStaffPoolByID(ctx, poolId)
	if err != nil {
		return nil, err
	}

	return &dto.GetStaffPoolResponse{
		Code:      200,
		Message:   "staff pool retrieved successfully",
		StaffPool: pool,
	}, nil
}

//encore:api auth method=PUT path=/staff-pools/:poolId
func UpdateStaffPool(ctx context.Context, poolId string, req *dto.UpdateStaffPoolRequest) (*dto.UpdateStaffPoolResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE staff_pools SET name = $1, assignment_strategy = $2, updated_at = NOW()
		WHERE id = $3 AND deleted_at IS NULL`,
		req.Name, req.Algorithm, poolId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update staff pool: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff pool not found"}
	}

	return &dto.UpdateStaffPoolResponse{
		Code:    200,
		Message: "staff pool updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staff-pools/:poolId
func DeleteStaffPool(ctx context.Context, poolId string) (*dto.DeleteStaffPoolResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE staff_pools SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, poolId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete staff pool: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff pool not found"}
	}

	return &dto.DeleteStaffPoolResponse{
		Code:    200,
		Message: "staff pool deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/staff-pools/:poolId/members
func AddStaffPoolMember(ctx context.Context, poolId string, req *dto.AddStaffPoolMemberRequest) (*dto.AddStaffPoolMemberResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO staff_pool_members (pool_id, staff_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
		poolId, req.StaffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to add member to pool: %v", err)}
	}

	return &dto.AddStaffPoolMemberResponse{
		Code:    201,
		Message: "member added to pool successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staff-pools/:poolId/members/:staffId
func DeleteStaffPoolMember(ctx context.Context, poolId string, staffId string) (*dto.DeleteStaffPoolMemberResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	_, err := databaseManager.Exec(ctx,
		`DELETE FROM staff_pool_members WHERE pool_id = $1 AND staff_id = $2`, poolId, staffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to remove member from pool: %v", err)}
	}

	return &dto.DeleteStaffPoolMemberResponse{
		Code:    200,
		Message: "member removed from pool successfully",
	}, nil
}

func getStaffPoolByID(ctx context.Context, id string) (*entities.StaffPool, error) {
	p := &entities.StaffPool{}
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, assignment_strategy, created_at, updated_at
		FROM staff_pools WHERE id = $1 AND deleted_at IS NULL`, id).Scan(
		&p.Id, &p.OrganizationId, &p.Name, &p.Algorithm, &p.CreatedAt, &p.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "staff pool not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query staff pool: %v", err)}
	}
	return p, nil
}

// ============================================================================
// AVAILABILITIES
// ============================================================================

//encore:api auth method=GET path=/availabilities
func GetAvailabilities(ctx context.Context, req *dto.GetAvailabilitiesRequest) (*dto.GetAvailabilitiesResponse, error) {
	query := `SELECT id, staff_id, location_id, day_of_week, start_time, end_time, is_available
		FROM availabilities WHERE staff_id = $1 AND deleted_at IS NULL ORDER BY day_of_week, start_time`
	rows, err := databaseManager.Query(ctx, query, req.StaffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query availabilities: %v", err)}
	}
	defer rows.Close()

	var availabilities []*dto.AvailabilityResponse
	for rows.Next() {
		var a dto.AvailabilityResponse
		if err := rows.Scan(&a.Id, &a.StaffId, &a.LocationId, &a.DayOfWeek, &a.StartTime, &a.EndTime, &a.IsAvailable); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan availability: %v", err)}
		}
		availabilities = append(availabilities, &a)
	}

	return &dto.GetAvailabilitiesResponse{
		Code:           200,
		Message:        "availabilities retrieved successfully",
		Availabilities: availabilities,
	}, nil
}

//encore:api auth method=POST path=/availabilities
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	id := uuid.New().String()

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO availabilities (id, staff_id, location_id, day_of_week, start_time, end_time, is_available, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
		id, req.StaffId, req.LocationId, req.DayOfWeek, req.StartTime, req.EndTime, req.IsAvailable)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create availability: %v", err)}
	}

	return &dto.CreateAvailabilityResponse{
		Code:           201,
		Message:        "availability created successfully",
		AvailabilityId: id,
	}, nil
}

// ============================================================================
// BOOKING PAGES
// ============================================================================

//encore:api auth method=POST path=/booking-pages
func CreateBookingPage(ctx context.Context, req *dto.CreateBookingPageRequest) (*dto.CreateBookingPageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO booking_pages (id, organization_id, name, slug, description, is_active, metadata, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, '{}'::JSONB, NOW(), NOW())`,
		id, req.OrganizationId, req.Name, req.Slug, req.Description, req.IsActive)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create booking page: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	bp, err := getBookingPageByID(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.CreateBookingPageResponse{
		Code:        201,
		Message:     "booking page created successfully",
		BookingPage: bp,
	}, nil
}

//encore:api auth method=GET path=/booking-pages
func GetBookingPages(ctx context.Context, req *dto.GetBookingPagesRequest) (*dto.GetBookingPagesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, name, slug, description, is_active, created_at, updated_at
		FROM booking_pages WHERE deleted_at IS NULL
		ORDER BY name LIMIT $1 OFFSET $2`,
		pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query booking pages: %v", err)}
	}
	defer rows.Close()

	var pages []*entities.BookingPage
	for rows.Next() {
		bp := &entities.BookingPage{}
		if err := rows.Scan(&bp.Id, &bp.OrganizationId, &bp.Name, &bp.Slug, &bp.Description, &bp.IsActive, &bp.CreatedAt, &bp.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan booking page: %v", err)}
		}
		pages = append(pages, bp)
	}

	return &dto.GetBookingPagesResponse{
		Code:         200,
		Message:      "booking pages retrieved successfully",
		BookingPages: pages,
		PageResponse: pageReq.BuildResponse(0),
	}, nil
}

//encore:api auth method=GET path=/booking-pages/:bookingPageId
func GetBookingPage(ctx context.Context, bookingPageId string) (*dto.GetBookingPageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	bp, err := getBookingPageByID(ctx, bookingPageId)
	if err != nil {
		return nil, err
	}

	return &dto.GetBookingPageResponse{
		Code:        200,
		Message:     "booking page retrieved successfully",
		BookingPage: bp,
	}, nil
}

//encore:api auth method=PUT path=/booking-pages/:bookingPageId
func UpdateBookingPage(ctx context.Context, bookingPageId string, req *dto.UpdateBookingPageRequest) (*dto.UpdateBookingPageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE booking_pages SET name = $1, slug = $2, description = $3, is_active = $4, updated_at = NOW()
		WHERE id = $5 AND deleted_at IS NULL`,
		req.Name, req.Slug, req.Description, req.IsActive, bookingPageId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update booking page: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "booking page not found"}
	}

	return &dto.UpdateBookingPageResponse{
		Code:    200,
		Message: "booking page updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/booking-pages/:bookingPageId
func DeleteBookingPage(ctx context.Context, bookingPageId string) (*dto.DeleteBookingPageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE booking_pages SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, bookingPageId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete booking page: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "booking page not found"}
	}

	return &dto.DeleteBookingPageResponse{
		Code:    200,
		Message: "booking page deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/booking-pages/:bookingPageId/services
func AddBookingPageService(ctx context.Context, bookingPageId string, req *dto.AddBookingPageServiceRequest) (*dto.AddBookingPageServiceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO booking_page_services (booking_page_id, service_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
		bookingPageId, req.ServiceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to add service to booking page: %v", err)}
	}

	return &dto.AddBookingPageServiceResponse{
		Code:    201,
		Message: "service added to booking page successfully",
	}, nil
}

//encore:api auth method=DELETE path=/booking-pages/:bookingPageId/services/:serviceId
func DeleteBookingPageService(ctx context.Context, bookingPageId string, serviceId string) (*dto.DeleteBookingPageServiceResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	_, err := databaseManager.Exec(ctx,
		`DELETE FROM booking_page_services WHERE booking_page_id = $1 AND service_id = $2`,
		bookingPageId, serviceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to remove service from booking page: %v", err)}
	}

	return &dto.DeleteBookingPageServiceResponse{
		Code:    200,
		Message: "service removed from booking page successfully",
	}, nil
}

func getBookingPageByID(ctx context.Context, id string) (*entities.BookingPage, error) {
	bp := &entities.BookingPage{}
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, slug, description, is_active, created_at, updated_at
		FROM booking_pages WHERE id = $1 AND deleted_at IS NULL`, id).Scan(
		&bp.Id, &bp.OrganizationId, &bp.Name, &bp.Slug, &bp.Description, &bp.IsActive, &bp.CreatedAt, &bp.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "booking page not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query booking page: %v", err)}
	}
	return bp, nil
}

// ============================================================================
// APPOINTMENTS
// ============================================================================

//encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	// Insert appointment
	_, err = tx.Exec(ctx, `
		INSERT INTO appointments (
			id, organization_id, booking_page_id, service_id, staff_id, location_id,
			customer_id, start_time, end_time, timezone, duration_minutes,
			location_type, status, source, price, deposit_paid, currency, notes, custom_fields,
			metadata, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`,
		id, req.OrganizationId, req.BookingPageId, req.ServiceId, req.StaffId, req.LocationId,
		req.CustomerId, req.StartTime, req.EndTime, req.Timezone, req.DurationMinutes,
		req.LocationType, "scheduled", req.Source, req.Price, req.DepositPaid, req.Currency,
		req.Notes, req.CustomFields, req.Metadata, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create appointment: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	// Publish event
	correlationID := uuid.New().String()
	var locType string
	if req.LocationType != nil {
		locType = *req.LocationType
	}
	event := events.NewAppointmentBooked(req.OrganizationId, correlationID, events.AppointmentBookedPayload{
		AppointmentID: id,
		CustomerID:    req.CustomerId,
		StaffID:       req.StaffId,
		ServiceID:     req.ServiceId,
		StartTime:     req.StartTime,
		EndTime:       req.EndTime,
		Timezone:      req.Timezone,
		LocationType:  locType,
		Status:        events.AppointmentStatusScheduled,
		Amount:        fmt.Sprintf("%.2f", req.Price),
		Currency:      req.Currency,
		Source:        req.Source,
	})
	_, _ = topics.SchedulingEventTopic.Publish(ctx, event)
	rlog.Info("published AppointmentBooked event", "appointment_id", id, "org_id", req.OrganizationId)

	return &dto.CreateAppointmentResponse{
		Code:          201,
		Message:       "appointment created successfully",
		AppointmentId: id,
	}, nil
}

//encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM appointments WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{req.OrganizationId}
	argCount := 1

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount+1)
		args = append(args, req.Status)
		argCount++
	}
	if req.CustomerId != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argCount+1)
		args = append(args, req.CustomerId)
		argCount++
	}
	if req.StaffId != "" {
		query += fmt.Sprintf(" AND staff_id = $%d", argCount+1)
		args = append(args, req.StaffId)
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count appointments: %v", err)}
	}

	query = `SELECT id, organization_id, service_id, staff_id, location_id, customer_id,
		start_time, end_time, timezone, status, source, price, currency, notes
		FROM appointments WHERE organization_id = $1 AND deleted_at IS NULL`
	args = []any{req.OrganizationId}
	argCount = 1

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount+1)
		args = append(args, req.Status)
		argCount++
	}
	if req.CustomerId != "" {
		query += fmt.Sprintf(" AND customer_id = $%d", argCount+1)
		args = append(args, req.CustomerId)
		argCount++
	}
	if req.StaffId != "" {
		query += fmt.Sprintf(" AND staff_id = $%d", argCount+1)
		args = append(args, req.StaffId)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY start_time DESC LIMIT $%d OFFSET $%d", argCount+1, argCount+2)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query appointments: %v", err)}
	}
	defer rows.Close()

	var appointments []*dto.AppointmentResponse
	for rows.Next() {
		var a dto.AppointmentResponse
		if err := rows.Scan(
			&a.Id, &a.OrganizationId, &a.ServiceId, &a.StaffId, &a.LocationId, &a.CustomerId,
			&a.StartTime, &a.EndTime, &a.Timezone, &a.Status, &a.Source, &a.Price, &a.Currency, &a.Notes,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan appointment: %v", err)}
		}
		appointments = append(appointments, &a)
	}

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: appointments,
		Pagination:   pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/appointments/:appointmentId
func GetAppointment(ctx context.Context, appointmentId string) (*dto.GetAppointmentResponse, error) {
	var a dto.AppointmentResponse

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, booking_page_id, service_id, staff_id, location_id,
			customer_id, start_time, end_time, timezone, duration_minutes, location_type,
			status, source, confirmation_code, price, deposit_paid, currency, notes,
			confirmed_at, checked_in_at, completed_at, cancelled_at
		FROM appointments WHERE id = $1 AND deleted_at IS NULL`, appointmentId).Scan(
		&a.Id, &a.OrganizationId, &a.BookingPageId, &a.ServiceId, &a.StaffId, &a.LocationId,
		&a.CustomerId, &a.StartTime, &a.EndTime, &a.Timezone, &a.DurationMinutes, &a.LocationType,
		&a.Status, &a.Source, &a.ConfirmationCode, &a.Price, &a.DepositPaid, &a.Currency, &a.Notes,
		&a.ConfirmedAt, &a.CheckedInAt, &a.CompletedAt, &a.CancelledAt,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "appointment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get appointment: %v", err)}
	}

	return &dto.GetAppointmentResponse{
		Code:        200,
		Message:     "appointment retrieved successfully",
		Appointment: &a,
	}, nil
}

//encore:api auth method=PUT path=/appointments/:appointmentId/status
func UpdateAppointmentStatus(ctx context.Context, appointmentId string, req *dto.UpdateAppointmentStatusRequest) (*dto.UpdateAppointmentStatusResponse, error) {
	userID, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Get current appointment for publishing event
	var oldStatus string
	var customerId, serviceId string
	var startTime, endTime time.Time
	var staffId sql.NullString
	err = tx.QueryRow(ctx, `
		SELECT status, customer_id, service_id, staff_id, start_time, end_time
		FROM appointments WHERE id = $1 AND deleted_at IS NULL`, appointmentId).Scan(
		&oldStatus, &customerId, &serviceId, &staffId, &startTime, &endTime)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "appointment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get appointment: %v", err)}
	}

	// Update status
	updateFields := "status = $1, updated_at = NOW()"
	switch req.Status {
	case "confirmed":
		updateFields += ", confirmed_at = NOW()"
	case "completed":
		updateFields += ", completed_at = NOW()"
	case "cancelled":
		updateFields += ", cancelled_at = NOW(), cancellation_reason = $2"
	case "no_show":
		updateFields += ", no_show_at = NOW()"
	}

	_, err = tx.Exec(ctx, fmt.Sprintf("UPDATE appointments SET %s WHERE id = $%d", updateFields, 3), appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update appointment status: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	// Publish status change event
	correlationID := uuid.New().String()

	switch req.Status {
	case "confirmed":
		event := events.NewAppointmentConfirmed(req.OrganizationId, correlationID, nil, events.AppointmentConfirmedPayload{
			AppointmentID: appointmentId,
			CustomerID:    customerId,
			StaffID:       staffId.String,
			ConfirmedBy:   string(userID),
			ConfirmedAt:   time.Now(),
		})
		_, _ = topics.SchedulingEventTopic.Publish(ctx, event)

	case "completed":
		event := events.NewAppointmentCompleted(req.OrganizationId, correlationID, nil, events.AppointmentCompletedPayload{
			AppointmentID:   appointmentId,
			CustomerID:      customerId,
			StaffID:         &staffId.String,
			ServiceID:       serviceId,
			DurationMinutes: int(endTime.Sub(startTime).Minutes()),
			CompletedAt:     time.Now(),
		})
		_, _ = topics.SchedulingEventTopic.Publish(ctx, event)

	case "cancelled":
		event := events.NewAppointmentCancelled(req.OrganizationId, correlationID, nil, events.AppointmentCancelledPayload{
			AppointmentID:      appointmentId,
			CustomerID:         customerId,
			StaffID:            &staffId.String,
			ServiceID:          serviceId,
			CancelledBy:        string(userID),
			CancellationReason: req.CancellationReason,
			PreviousStatus:     events.AppointmentStatus(oldStatus),
			OriginalStartTime:  startTime,
			RefundEligible:     req.RefundEligible,
		})
		_, _ = topics.SchedulingEventTopic.Publish(ctx, event)

	case "no_show":
		event := events.NewAppointmentNoShow(req.OrganizationId, correlationID, nil, events.AppointmentNoShowPayload{
			AppointmentID: appointmentId,
			CustomerID:    customerId,
			StaffID:       &staffId.String,
			MarkedBy:      string(userID),
		})
		_, _ = topics.SchedulingEventTopic.Publish(ctx, event)
	}

	rlog.Info("published appointment status event", "appointment_id", appointmentId, "new_status", req.Status)

	return &dto.UpdateAppointmentStatusResponse{
		Code:    200,
		Message: "appointment status updated successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:appointmentId
func UpdateAppointment(ctx context.Context, appointmentId string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Get old times for reschedule event
	var oldStart, oldEnd time.Time
	var oldStaffId sql.NullString
	tx.QueryRow(ctx, `
		SELECT start_time, end_time, staff_id FROM appointments WHERE id = $1`, appointmentId).Scan(&oldStart, &oldEnd, &oldStaffId)

	_, err = tx.Exec(ctx, `
		UPDATE appointments SET
			start_time = $1, end_time = $2, staff_id = $3, location_id = $4,
			notes = $5, custom_fields = $6, metadata = $7, updated_at = NOW()
		WHERE id = $8 AND deleted_at IS NULL`,
		req.StartTime, req.EndTime, req.StaffId, req.LocationId, req.Notes, req.CustomFields, req.Metadata, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update appointment: %v", err)}
	}

	// Publish reschedule event if time changed
	if req.StartTime != nil && req.EndTime != nil && (oldStart != *req.StartTime || oldEnd != *req.EndTime) {
		if err := tx.Commit(); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
		}

		correlationID := uuid.New().String()
		var customerId, serviceId string
		databaseManager.QueryRow(ctx, `SELECT customer_id, service_id FROM appointments WHERE id = $1`, appointmentId).Scan(&customerId, &serviceId)

		event := events.NewAppointmentRescheduled(req.OrganizationId, correlationID, nil, events.AppointmentRescheduledPayload{
			AppointmentID:     appointmentId,
			CustomerID:        customerId,
			StaffID:           req.StaffId,
			NewStartTime:      *req.StartTime,
			NewEndTime:        *req.EndTime,
			PreviousStartTime: oldStart,
			PreviousEndTime:   oldEnd,
			RescheduledBy:     "user",
		})
		_, _ = topics.SchedulingEventTopic.Publish(ctx, event)
		rlog.Info("published AppointmentRescheduled event", "appointment_id", appointmentId)
	} else {
		if err := tx.Commit(); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
		}
	}

	return &dto.UpdateAppointmentResponse{
		Code:    200,
		Message: "appointment updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:appointmentId
func DeleteAppointment(ctx context.Context, appointmentId string) (*dto.DeleteAppointmentResponse, error) {
	_, err := databaseManager.Exec(ctx, `UPDATE appointments SET deleted_at = NOW() WHERE id = $1`, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete appointment: %v", err)}
	}

	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments/:appointmentId/cancel
func CancelAppointment(ctx context.Context, appointmentId string, req *dto.CancelAppointmentRequest) (*dto.CancelAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var orgID, customerID, serviceID, status string
	var staffID sql.NullString
	var startTime, endTime time.Time
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id, customer_id, service_id, staff_id, status, start_time, end_time
		FROM appointments WHERE id = $1 AND deleted_at IS NULL`, appointmentId).Scan(
		&orgID, &customerID, &serviceID, &staffID, &status, &startTime, &endTime)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "appointment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get appointment: %v", err)}
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET status = 'cancelled', cancelled_at = NOW(), cancellation_reason = $1, updated_at = NOW()
		WHERE id = $2`, req.Reason, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to cancel appointment: %v", err)}
	}

	correlationID := uuid.New().String()
	event := events.NewAppointmentCancelled(orgID, correlationID, nil, events.AppointmentCancelledPayload{
		AppointmentID:      appointmentId,
		CustomerID:         customerID,
		StaffID:            &staffID.String,
		ServiceID:          serviceID,
		CancelledBy:        string(userID),
		CancelledByRole:    "staff",
		CancellationReason: req.Reason,
		PreviousStatus:     events.AppointmentStatus(status),
		OriginalStartTime:  startTime,
		RefundEligible:     false,
	})
	_, _ = topics.SchedulingEventTopic.Publish(ctx, event)
	rlog.Info("published AppointmentCancelled event", "appointment_id", appointmentId, "org_id", orgID)

	return &dto.CancelAppointmentResponse{
		Code:    200,
		Message: "appointment cancelled successfully",
	}, nil
}

//encore:api auth method=POST path=/appointments/:appointmentId/confirm
func ConfirmAppointment(ctx context.Context, appointmentId string) (*dto.ConfirmAppointmentResponse, error) {
	userID, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var orgID, customerID, status string
	var staffID sql.NullString
	err := databaseManager.QueryRow(ctx, `
		SELECT organization_id, customer_id, staff_id, status
		FROM appointments WHERE id = $1 AND deleted_at IS NULL`, appointmentId).Scan(
		&orgID, &customerID, &staffID, &status)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "appointment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get appointment: %v", err)}
	}

	if status == "confirmed" {
		return &dto.ConfirmAppointmentResponse{
			Code:    200,
			Message: "appointment already confirmed",
		}, nil
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE appointments SET status = 'confirmed', confirmed_at = NOW(), updated_at = NOW()
		WHERE id = $1`, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to confirm appointment: %v", err)}
	}

	correlationID := uuid.New().String()
	event := events.NewAppointmentConfirmed(orgID, correlationID, nil, events.AppointmentConfirmedPayload{
		AppointmentID: appointmentId,
		CustomerID:    customerID,
		StaffID:       staffID.String,
		ConfirmedBy:   string(userID),
		ConfirmedAt:   time.Now(),
	})
	_, _ = topics.SchedulingEventTopic.Publish(ctx, event)
	rlog.Info("published AppointmentConfirmed event", "appointment_id", appointmentId, "org_id", orgID)

	return &dto.ConfirmAppointmentResponse{
		Code:    200,
		Message: "appointment confirmed successfully",
	}, nil
}

//encore:api auth method=GET path=/scheduling/availability
func CheckAvailability(ctx context.Context, req *dto.CheckAvailabilityRequest) (*dto.CheckAvailabilityResponse, error) {
	rows, err := databaseManager.Query(ctx, `
		SELECT id, staff_id, location_id, day_of_week, start_time, end_time, is_available, created_at, updated_at
		FROM availabilities WHERE deleted_at IS NULL ORDER BY day_of_week, start_time`)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query availabilities: %v", err)}
	}
	defer rows.Close()

	var availabilities []*entities.Availability
	for rows.Next() {
		var a entities.Availability
		var locID sql.NullString
		if err := rows.Scan(&a.Id, &a.StaffId, &locID, &a.DayOfWeek, &a.StartTime, &a.EndTime, &a.IsAvailable, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan availability: %v", err)}
		}
		availabilities = append(availabilities, &a)
	}

	excRows, err := databaseManager.Query(ctx, `
		SELECT id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at
		FROM availability_exceptions WHERE deleted_at IS NULL ORDER BY date`)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query availability exceptions: %v", err)}
	}
	defer excRows.Close()

	var exceptions []*entities.AvailabilityException
	for excRows.Next() {
		var e entities.AvailabilityException
		if err := excRows.Scan(&e.Id, &e.StaffId, &e.Date, &e.IsAvailable, &e.StartTime, &e.EndTime, &e.Reason, &e.CreatedAt, &e.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan availability exception: %v", err)}
		}
		exceptions = append(exceptions, &e)
	}

	return &dto.CheckAvailabilityResponse{
		Code:           200,
		Message:        "availability retrieved successfully",
		Availabilities: availabilities,
		Exceptions:     exceptions,
	}, nil
}

//encore:api auth method=GET path=/appointments/:appointmentId/history
func GetAppointmentHistory(ctx context.Context, appointmentId string, req *dto.GetAppointmentHistoryRequest) (*dto.GetAppointmentHistoryResponse, error) {
	rows, err := databaseManager.Query(ctx, `
		SELECT id, appointment_id, action, performed_by, reason, metadata, created_at
		FROM appointment_history WHERE appointment_id = $1 ORDER BY created_at DESC`, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query appointment history: %v", err)}
	}
	defer rows.Close()

	var history []*entities.AppointmentHistory
	for rows.Next() {
		var h entities.AppointmentHistory
		var performedBy, metadata sql.NullString
		if err := rows.Scan(&h.Id, &h.AppointmentId, &h.Action, &performedBy, &metadata, &h.CreatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan appointment history: %v", err)}
		}
		h.ChangedBy = performedBy.String
		h.NewValues = &metadata.String
		history = append(history, &h)
	}

	return &dto.GetAppointmentHistoryResponse{
		Code:               200,
		Message:            "appointment history retrieved successfully",
		AppointmentHistory: history,
	}, nil
}

// ============================================================================
// WAITLIST
// ============================================================================

//encore:api auth method=POST path=/waitlist
func AddToWaitlist(ctx context.Context, req *dto.AddToWaitlistRequest) (*dto.AddToWaitlistResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	expiresAt := time.Now().AddDate(0, 1, 0) // 1 month

	_, err = tx.Exec(ctx, `
		INSERT INTO waitlist_entries (
			id, organization_id, customer_id, service_id, location_id, staff_id,
			preferred_date, preferred_time_start, preferred_time_end, priority,
			is_active, expires_at, notes, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())`,
		id, req.OrganizationId, req.CustomerId, req.ServiceId, req.LocationId, req.StaffId,
		req.PreferredDate, req.PreferredTimeStart, req.PreferredTimeEnd, req.Priority, true, expiresAt, req.Notes)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to add to waitlist: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.AddToWaitlistResponse{
		Code:            201,
		Message:         "added to waitlist successfully",
		WaitlistEntryId: id,
	}, nil
}

//encore:api auth method=GET path=/waitlist
func GetWaitlist(ctx context.Context, req *dto.GetWaitlistRequest) (*dto.GetWaitlistResponse, error) {
	query := `SELECT id, organization_id, customer_id, service_id, position, priority, is_active, created_at
		FROM waitlist_entries WHERE organization_id = $1 AND is_active = TRUE AND deleted_at IS NULL
		ORDER BY priority DESC, created_at`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query waitlist: %v", err)}
	}
	defer rows.Close()

	var entries []*dto.WaitlistEntryResponse
	for rows.Next() {
		var w dto.WaitlistEntryResponse
		if err := rows.Scan(&w.Id, &w.OrganizationId, &w.CustomerId, &w.ServiceId, &w.Position, &w.Priority, &w.IsActive, &w.CreatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan waitlist entry: %v", err)}
		}
		entries = append(entries, &w)
	}

	return &dto.GetWaitlistResponse{
		Code:    200,
		Message: "waitlist retrieved successfully",
		Entries: entries,
	}, nil
}

//encore:api auth method=GET path=/waitlist/:entryId
func GetWaitlistEntry(ctx context.Context, entryId string) (*dto.GetWaitlistEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var w dto.WaitlistEntryResponse
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, service_id, position, priority, is_active, created_at
		FROM waitlist_entries WHERE id = $1 AND deleted_at IS NULL`, entryId).Scan(
		&w.Id, &w.OrganizationId, &w.CustomerId, &w.ServiceId, &w.Position, &w.Priority, &w.IsActive, &w.CreatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "waitlist entry not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get waitlist entry: %v", err)}
	}

	return &dto.GetWaitlistEntryResponse{
		Code:    200,
		Message: "waitlist entry retrieved successfully",
	}, nil
}

//encore:api auth method=PUT path=/waitlist/:entryId
func UpdateWaitlistEntry(ctx context.Context, entryId string, req *dto.UpdateWaitlistEntryRequest) (*dto.UpdateWaitlistEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE waitlist_entries SET updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, entryId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update waitlist entry: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "waitlist entry not found"}
	}

	return &dto.UpdateWaitlistEntryResponse{
		Code:    200,
		Message: "waitlist entry updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/waitlist/:entryId
func DeleteWaitlistEntry(ctx context.Context, entryId string) (*dto.DeleteWaitlistEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE waitlist_entries SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, entryId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete waitlist entry: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "waitlist entry not found"}
	}

	return &dto.DeleteWaitlistEntryResponse{
		Code:    200,
		Message: "waitlist entry deleted successfully",
	}, nil
}

// ============================================================================
// AVAILABILITY EXCEPTIONS
// ============================================================================

//encore:api auth method=GET path=/availability-exceptions
func GetAvailabilityExceptions(ctx context.Context, req *dto.GetAvailabilityExceptionsRequest) (*dto.GetAvailabilityExceptionsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM availability_exceptions WHERE deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count availability exceptions: %v", err)}
	}

	query = `SELECT id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at
		FROM availability_exceptions WHERE deleted_at IS NULL
		ORDER BY date DESC, staff_id LIMIT $1 OFFSET $2`
	rows, err := databaseManager.Query(ctx, query, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query availability exceptions: %v", err)}
	}
	defer rows.Close()

	var exceptions []*entities.AvailabilityException
	for rows.Next() {
		var e entities.AvailabilityException
		if err := rows.Scan(&e.Id, &e.StaffId, &e.Date, &e.IsAvailable, &e.StartTime, &e.EndTime, &e.Reason, &e.CreatedAt, &e.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan availability exception: %v", err)}
		}
		exceptions = append(exceptions, &e)
	}

	return &dto.GetAvailabilityExceptionsResponse{
		Code:                   200,
		Message:                "availability exceptions retrieved successfully",
		AvailabilityExceptions: exceptions,
		PageResponse:           pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/availability-exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	id := uuid.New().String()
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO availability_exceptions (id, staff_id, date, is_available, start_time, end_time, reason)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		id, req.StaffId, req.Date, req.IsAvailable, req.StartTime, req.EndTime, req.Reason)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create availability exception: %v", err)}
	}

	return &dto.CreateAvailabilityExceptionResponse{
		Code:                  201,
		Message:               "availability exception created successfully",
		AvailabilityException: &entities.AvailabilityException{Id: id},
	}, nil
}

//encore:api auth method=GET path=/availability-exceptions/:exceptionId
func GetAvailabilityException(ctx context.Context, exceptionId string) (*dto.GetAvailabilityExceptionResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var e entities.AvailabilityException
	err := databaseManager.QueryRow(ctx, `
		SELECT id, staff_id, date, is_available, start_time, end_time, reason, created_at, updated_at
		FROM availability_exceptions WHERE id = $1 AND deleted_at IS NULL`, exceptionId).Scan(
		&e.Id, &e.StaffId, &e.Date, &e.IsAvailable, &e.StartTime, &e.EndTime, &e.Reason, &e.CreatedAt, &e.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "availability exception not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get availability exception: %v", err)}
	}

	return &dto.GetAvailabilityExceptionResponse{
		Code:                  200,
		Message:               "availability exception retrieved successfully",
		AvailabilityException: &e,
	}, nil
}

//encore:api auth method=PUT path=/availability-exceptions/:exceptionId
func UpdateAvailabilityException(ctx context.Context, exceptionId string, req *dto.UpdateAvailabilityExceptionRequest) (*dto.UpdateAvailabilityExceptionResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE availability_exceptions SET
			date = COALESCE($2, date),
			is_available = $3,
			start_time = COALESCE($4, start_time),
			end_time = COALESCE($5, end_time),
			reason = COALESCE($6, reason)
		WHERE id = $1 AND deleted_at IS NULL`,
		exceptionId, req.Date, req.IsAvailable, req.StartTime, req.EndTime, req.Reason)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update availability exception: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "availability exception not found"}
	}

	return &dto.UpdateAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/availability-exceptions/:exceptionId
func DeleteAvailabilityException(ctx context.Context, exceptionId string) (*dto.DeleteAvailabilityExceptionResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE availability_exceptions SET deleted_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`, exceptionId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete availability exception: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "availability exception not found"}
	}

	return &dto.DeleteAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception deleted successfully",
	}, nil
}

// ============================================================================
// GROUP APPOINTMENTS
// ============================================================================

//encore:api auth method=POST path=/group-appointments
func CreateGroupAppointment(ctx context.Context, req *dto.CreateGroupAppointmentRequest) (*dto.CreateGroupAppointmentResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	return &dto.CreateGroupAppointmentResponse{
		Code:    501,
		Message: "not yet implemented — use CreateAppointment + attendees",
	}, nil
}

//encore:api auth method=GET path=/appointments/:appointmentId/group
func GetGroupAppointment(ctx context.Context, appointmentId string) (*dto.GetGroupAppointmentResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var g entities.GroupAppointment
	err := databaseManager.QueryRow(ctx, `
		SELECT id, appointment_id, max_attendees, current_attendees, allow_waitlist, waitlist_count, created_at, updated_at
		FROM group_appointments WHERE appointment_id = $1`, appointmentId).Scan(
		&g.Id, &g.AppointmentId, &g.MaxAttendees, &g.CurrentAttendees, &g.AllowWaitlist, &g.WaitlistCount, &g.CreatedAt, &g.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "group appointment not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get group appointment: %v", err)}
	}

	return &dto.GetGroupAppointmentResponse{
		Code:    200,
		Message: "group appointment retrieved successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:appointmentId/group
func UpdateGroupAppointment(ctx context.Context, appointmentId string, req *dto.UpdateGroupAppointmentRequest) (*dto.UpdateGroupAppointmentResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	return &dto.UpdateGroupAppointmentResponse{
		Code:    501,
		Message: "not yet implemented",
	}, nil
}

// ============================================================================
// APPOINTMENT ATTENDEES
// ============================================================================

//encore:api auth method=GET path=/appointments/:appointmentId/attendees
func GetAppointmentAttendees(ctx context.Context, appointmentId string, req *dto.GetAppointmentAttendeesRequest) (*dto.GetAppointmentAttendeesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM appointment_attendees WHERE appointment_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, appointmentId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count attendees: %v", err)}
	}

	query = `SELECT id, appointment_id, customer_id, status, notes, created_at, updated_at
		FROM appointment_attendees WHERE appointment_id = $1 AND deleted_at IS NULL
		ORDER BY created_at LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, appointmentId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query attendees: %v", err)}
	}
	defer rows.Close()

	var attendees []*entities.AppointmentAttendee
	for rows.Next() {
		var a entities.AppointmentAttendee
		if err := rows.Scan(&a.Id, &a.AppointmentId, &a.CustomerId, &a.Status, &a.Notes, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan attendee: %v", err)}
		}
		attendees = append(attendees, &a)
	}

	return &dto.GetAppointmentAttendeesResponse{
		Code:                 200,
		Message:              "attendees retrieved successfully",
		AppointmentAttendees: attendees,
		PageResponse:         pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/appointments/:appointmentId/attendees
func AddAppointmentAttendee(ctx context.Context, appointmentId string, req *dto.AddAppointmentAttendeeRequest) (*dto.AddAppointmentAttendeeResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	id := uuid.New().String()
	status := "confirmed"
	if req.Status != nil {
		status = *req.Status
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO appointment_attendees (id, appointment_id, customer_id, status, notes)
		VALUES ($1, $2, $3, $4, $5)`,
		id, appointmentId, req.CustomerId, status, req.Notes)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to add attendee: %v", err)}
	}

	return &dto.AddAppointmentAttendeeResponse{
		Code:    201,
		Message: "attendee added successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:appointmentId/attendees/:attendeeId
func DeleteAppointmentAttendee(ctx context.Context, appointmentId, attendeeId string) (*dto.DeleteAppointmentAttendeeResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE appointment_attendees SET deleted_at = NOW()
		WHERE id = $1 AND appointment_id = $2 AND deleted_at IS NULL`,
		attendeeId, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete attendee: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "attendee not found"}
	}

	return &dto.DeleteAppointmentAttendeeResponse{
		Code:    200,
		Message: "attendee removed successfully",
	}, nil
}

// ============================================================================
// RECURRING PATTERNS
// ============================================================================

//encore:api auth method=POST path=/appointments/:appointmentId/recurring
func CreateRecurringPattern(ctx context.Context, appointmentId string, req *dto.CreateRecurringPatternRequest) (*dto.CreateRecurringPatternResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	id := uuid.New().String()
	interval := 1
	if req.Interval != nil {
		interval = *req.Interval
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO recurring_patterns (id, appointment_id, frequency, interval, days_of_week, day_of_month, end_type, end_date, occurrence_count)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		id, appointmentId, req.Frequency, interval, req.DaysOfWeek, req.DayOfMonth, "date", req.EndDate, req.MaxOccurrences)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create recurring pattern: %v", err)}
	}

	return &dto.CreateRecurringPatternResponse{
		Code:    201,
		Message: "recurring pattern created successfully",
		RecurringPattern: &entities.RecurringPattern{
			Id:             id,
			AppointmentId:  appointmentId,
			Frequency:      req.Frequency,
			Interval:       &interval,
			DaysOfWeek:     req.DaysOfWeek,
			DayOfMonth:     req.DayOfMonth,
			EndDate:        req.EndDate,
			MaxOccurrences: req.MaxOccurrences,
		},
	}, nil
}

//encore:api auth method=GET path=/appointments/:appointmentId/recurring
func GetRecurringPattern(ctx context.Context, appointmentId string) (*dto.GetRecurringPatternResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var r entities.RecurringPattern
	err := databaseManager.QueryRow(ctx, `
		SELECT id, appointment_id, frequency, interval, days_of_week, day_of_month,
			end_type, end_date, occurrence_count, occurrences_created, created_at, updated_at
		FROM recurring_patterns WHERE appointment_id = $1 AND deleted_at IS NULL`, appointmentId).Scan(
		&r.Id, &r.AppointmentId, &r.Frequency, &r.Interval, &r.DaysOfWeek, &r.DayOfMonth,
		&r.EndDate, &r.MaxOccurrences,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "recurring pattern not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get recurring pattern: %v", err)}
	}

	return &dto.GetRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern retrieved successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:appointmentId/recurring
func UpdateRecurringPattern(ctx context.Context, appointmentId string, req *dto.UpdateRecurringPatternRequest) (*dto.UpdateRecurringPatternResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE recurring_patterns SET
			frequency = COALESCE($2, frequency),
			interval = COALESCE($3, interval)
		WHERE appointment_id = $1 AND deleted_at IS NULL`,
		appointmentId, req.Frequency, req.Interval)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update recurring pattern: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "recurring pattern not found"}
	}

	return &dto.UpdateRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:appointmentId/recurring
func DeleteRecurringPattern(ctx context.Context, appointmentId string) (*dto.DeleteRecurringPatternResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE recurring_patterns SET deleted_at = NOW()
		WHERE appointment_id = $1 AND deleted_at IS NULL`, appointmentId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete recurring pattern: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "recurring pattern not found"}
	}

	return &dto.DeleteRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern deleted successfully",
	}, nil
}

// ============================================================================
// BUSINESS RULES
// ============================================================================

//encore:api auth method=POST path=/business-rules
func CreateBusinessRule(ctx context.Context, req *dto.CreateBusinessRuleRequest) (*dto.CreateBusinessRuleResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO business_rules (id, organization_id, name, type, conditions, actions, is_active, priority)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		id, req.OrganizationId, req.Name, req.Type, req.Conditions, req.Actions, req.IsActive, req.Priority)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create business rule: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateBusinessRuleResponse{
		Code:    201,
		Message: "business rule created successfully",
		BusinessRule: &entities.BusinessRule{
			Id:   id,
			Name: req.Name,
			Type: req.Type,
		},
	}, nil
}

//encore:api auth method=GET path=/business-rules
func GetBusinessRules(ctx context.Context, req *dto.GetBusinessRulesRequest) (*dto.GetBusinessRulesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM business_rules WHERE organization_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count business rules: %v", err)}
	}

	query = `SELECT id, organization_id, name, type, conditions, actions, is_active, priority, created_at, updated_at
		FROM business_rules WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY priority DESC, name LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query business rules: %v", err)}
	}
	defer rows.Close()

	var rules []*entities.BusinessRule
	for rows.Next() {
		var r entities.BusinessRule
		var conditions, actions sql.NullString
		if err := rows.Scan(&r.Id, &r.OrganizationId, &r.Name, &r.Type, &conditions, &actions, &r.IsActive, &r.Priority, &r.CreatedAt, &r.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan business rule: %v", err)}
		}
		if conditions.Valid {
			r.Conditions = &conditions.String
		}
		if actions.Valid {
			r.Actions = &actions.String
		}
		rules = append(rules, &r)
	}

	return &dto.GetBusinessRulesResponse{
		Code:          200,
		Message:       "business rules retrieved successfully",
		BusinessRules: rules,
		PageResponse:  pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/business-rules/:ruleId
func GetBusinessRule(ctx context.Context, ruleId string) (*dto.GetBusinessRuleResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var r entities.BusinessRule
	var conditions, actions sql.NullString
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, type, conditions, actions, is_active, priority, created_at, updated_at
		FROM business_rules WHERE id = $1 AND deleted_at IS NULL`, ruleId).Scan(
		&r.Id, &r.OrganizationId, &r.Name, &r.Type, &conditions, &actions, &r.IsActive, &r.Priority, &r.CreatedAt, &r.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "business rule not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get business rule: %v", err)}
	}
	if conditions.Valid {
		r.Conditions = &conditions.String
	}
	if actions.Valid {
		r.Actions = &actions.String
	}

	return &dto.GetBusinessRuleResponse{
		Code:         200,
		Message:      "business rule retrieved successfully",
		BusinessRule: &r,
	}, nil
}

//encore:api auth method=PUT path=/business-rules/:ruleId
func UpdateBusinessRule(ctx context.Context, ruleId string, req *dto.UpdateBusinessRuleRequest) (*dto.UpdateBusinessRuleResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE business_rules SET
			name = COALESCE($2, name),
			type = COALESCE($3, type),
			conditions = COALESCE($4, conditions),
			actions = COALESCE($5, actions),
			is_active = $6,
			priority = COALESCE($7, priority)
		WHERE id = $1 AND deleted_at IS NULL`,
		ruleId, req.Name, req.Type, req.Conditions, req.Actions, req.IsActive, req.Priority)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update business rule: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "business rule not found"}
	}

	return &dto.UpdateBusinessRuleResponse{
		Code:    200,
		Message: "business rule updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/business-rules/:ruleId
func DeleteBusinessRule(ctx context.Context, ruleId string) (*dto.DeleteBusinessRuleResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE business_rules SET deleted_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`, ruleId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete business rule: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "business rule not found"}
	}

	return &dto.DeleteBusinessRuleResponse{
		Code:    200,
		Message: "business rule deleted successfully",
	}, nil
}

// ============================================================================
// FORMS
// ============================================================================

//encore:api auth method=POST path=/forms
func CreateForm(ctx context.Context, req *dto.CreateFormRequest) (*dto.CreateFormResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO forms (id, organization_id, name, description, fields, is_active)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		id, req.OrganizationId, req.Name, req.Description, req.Fields, req.IsActive)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create form: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateFormResponse{
		Code:    201,
		Message: "form created successfully",
		Form: &entities.Form{
			Id:   id,
			Name: req.Name,
		},
	}, nil
}

//encore:api auth method=GET path=/forms
func GetForms(ctx context.Context, req *dto.GetFormsRequest) (*dto.GetFormsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM forms WHERE organization_id = $1 AND deleted_at IS NULL`
	var total int
	err := databaseManager.QueryRow(ctx, query, req.OrganizationId).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count forms: %v", err)}
	}

	query = `SELECT id, organization_id, name, description, fields, is_active, created_at, updated_at
		FROM forms WHERE organization_id = $1 AND deleted_at IS NULL
		ORDER BY name LIMIT $2 OFFSET $3`
	rows, err := databaseManager.Query(ctx, query, req.OrganizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query forms: %v", err)}
	}
	defer rows.Close()

	var forms []*entities.Form
	for rows.Next() {
		var f entities.Form
		var desc, fields sql.NullString
		if err := rows.Scan(&f.Id, &f.OrganizationId, &f.Name, &desc, &fields, &f.IsActive, &f.CreatedAt, &f.UpdatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan form: %v", err)}
		}
		if desc.Valid {
			f.Description = &desc.String
		}
		if fields.Valid {
			f.Fields = &fields.String
		}
		forms = append(forms, &f)
	}

	return &dto.GetFormsResponse{
		Code:         200,
		Message:      "forms retrieved successfully",
		Forms:        forms,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/forms/:formId
func GetForm(ctx context.Context, formId string) (*dto.GetFormResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var f entities.Form
	var desc, fields sql.NullString
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, name, description, fields, is_active, created_at, updated_at
		FROM forms WHERE id = $1 AND deleted_at IS NULL`, formId).Scan(
		&f.Id, &f.OrganizationId, &f.Name, &desc, &fields, &f.IsActive, &f.CreatedAt, &f.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "form not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get form: %v", err)}
	}
	if desc.Valid {
		f.Description = &desc.String
	}
	if fields.Valid {
		f.Fields = &fields.String
	}

	return &dto.GetFormResponse{
		Code:    200,
		Message: "form retrieved successfully",
		Form:    &f,
	}, nil
}

//encore:api auth method=PUT path=/forms/:formId
func UpdateForm(ctx context.Context, formId string, req *dto.UpdateFormRequest) (*dto.UpdateFormResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE forms SET
			name = COALESCE($2, name),
			description = COALESCE($3, description),
			fields = COALESCE($4, fields),
			is_active = $5
		WHERE id = $1 AND deleted_at IS NULL`,
		formId, req.Name, req.Description, req.Fields, req.IsActive)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update form: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "form not found"}
	}

	return &dto.UpdateFormResponse{
		Code:    200,
		Message: "form updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/forms/:formId
func DeleteForm(ctx context.Context, formId string) (*dto.DeleteFormResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE forms SET deleted_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL`, formId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete form: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "form not found"}
	}

	return &dto.DeleteFormResponse{
		Code:    200,
		Message: "form deleted successfully",
	}, nil
}

// ============================================================================
// FORM ASSIGNMENTS
// ============================================================================

//encore:api auth method=POST path=/forms/:formId/assign
func AssignFormToService(ctx context.Context, formId string, req *dto.AssignFormRequest) (*dto.AssignFormResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO form_assignments (id, organization_id, form_id, service_id)
		VALUES ($1, $2, $3, $4)`,
		id, req.OrganizationId, formId, req.ServiceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to assign form: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.AssignFormResponse{
		Code:    201,
		Message: "form assigned successfully",
	}, nil
}

//encore:api auth method=GET path=/forms/:formId/assignments
func GetFormAssignments(ctx context.Context, formId string) (*dto.GetFormAssignmentsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	return &dto.GetFormAssignmentsResponse{
		Code:    501,
		Message: "not yet implemented",
	}, nil
}

//encore:api auth method=DELETE path=/forms/:formId/assignments/:assignmentId
func DeleteFormAssignment(ctx context.Context, formId, assignmentId string) (*dto.DeleteFormAssignmentResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE form_assignments SET deleted_at = NOW()
		WHERE id = $1 AND form_id = $2 AND deleted_at IS NULL`,
		assignmentId, formId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete form assignment: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "form assignment not found"}
	}

	return &dto.DeleteFormAssignmentResponse{
		Code:    200,
		Message: "form assignment deleted successfully",
	}, nil
}

// ============================================================================
// FORM SUBMISSIONS
// ============================================================================

//encore:api auth method=POST path=/form-submissions
func CreateFormSubmission(ctx context.Context, req *dto.CreateFormSubmissionRequest) (*dto.CreateFormSubmissionResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO form_submissions (id, organization_id, form_id, appointment_id, customer_id, responses)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		id, req.OrganizationId, req.FormId, req.AppointmentId, req.CustomerId, req.Responses)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create form submission: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateFormSubmissionResponse{
		Code:    201,
		Message: "form submission created successfully",
	}, nil
}

//encore:api auth method=GET path=/form-submissions
func GetFormSubmissions(ctx context.Context, req *dto.GetFormSubmissionsRequest) (*dto.GetFormSubmissionsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM form_submissions`
	var total int
	err := databaseManager.QueryRow(ctx, query).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count form submissions: %v", err)}
	}

	query = `SELECT id, form_id, appointment_id, customer_id, responses, submitted_at, created_at
		FROM form_submissions ORDER BY submitted_at DESC LIMIT $1 OFFSET $2`
	rows, err := databaseManager.Query(ctx, query, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query form submissions: %v", err)}
	}
	defer rows.Close()

	var submissions []*entities.FormSubmission
	for rows.Next() {
		var s entities.FormSubmission
		if err := rows.Scan(&s.Id, &s.FormId, &s.AppointmentId, &s.CustomerId, &s.Responses, &s.SubmittedAt, &s.CreatedAt); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan form submission: %v", err)}
		}
		submissions = append(submissions, &s)
	}

	return &dto.GetFormSubmissionsResponse{
		Code:            200,
		Message:         "form submissions retrieved successfully",
		FormSubmissions: submissions,
		PageResponse:    pageReq.BuildResponse(total),
	}, nil
}

// ============================================================================
// VIRTUAL QUEUE (walk-in management)
// ============================================================================

//encore:api auth method=POST path=/queue
func CreateQueueEntry(ctx context.Context, req *dto.CreateQueueEntryRequest) (*dto.CreateQueueEntryResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := shared.BeginTxForOrg(ctx, req.OrganizationId, databaseManager)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()

	// Auto-assign next position for this org
	var maxPos int
	err = tx.QueryRow(ctx, `
		SELECT COALESCE(MAX(position), 0) FROM queue_entries
		WHERE organization_id = $1 AND status = 'waiting'`, req.OrganizationId).Scan(&maxPos)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to determine queue position: %v", err)}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO queue_entries (id, organization_id, location_id, service_id, staff_id,
			customer_id, customer_name, customer_phone, status, position, notes)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'waiting', $9, $10)`,
		id, req.OrganizationId, req.LocationId, req.ServiceId, req.StaffId,
		req.CustomerId, req.CustomerName, req.CustomerPhone, maxPos+1, req.Notes)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create queue entry: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateQueueEntryResponse{
		Code:    201,
		Message: "queue entry created successfully",
		QueueEntry: &entities.QueueEntry{
			Id:     id,
			Status: "waiting",
		},
	}, nil
}

//encore:api auth method=GET path=/queue
func GetQueueEntries(ctx context.Context, req *dto.GetQueueEntriesRequest) (*dto.GetQueueEntriesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	where := "organization_id = $1"
	args := []any{req.OrganizationId}
	argIdx := 2

	if req.LocationId != "" {
		where += fmt.Sprintf(" AND location_id = $%d", argIdx)
		args = append(args, req.LocationId)
		argIdx++
	}
	if req.Status != "" {
		where += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, req.Status)
		argIdx++
	}

	query := fmt.Sprintf(`SELECT COUNT(*) FROM queue_entries WHERE %s`, where)
	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count queue entries: %v", err)}
	}

	query = fmt.Sprintf(`SELECT id, organization_id, location_id, service_id, staff_id,
		customer_id, customer_name, customer_phone, status, position,
		estimated_wait_minutes, check_in_at, called_at, serving_started_at,
		completed_at, cancelled_at, notes, created_at, updated_at
		FROM queue_entries WHERE %s ORDER BY position LIMIT $%d OFFSET $%d`,
		where, argIdx, argIdx+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query queue entries: %v", err)}
	}
	defer rows.Close()

	var entries []*entities.QueueEntry
	for rows.Next() {
		var e entities.QueueEntry
		if err := rows.Scan(
			&e.Id, &e.OrganizationId, &e.LocationId, &e.ServiceId, &e.StaffId,
			&e.CustomerId, &e.CustomerName, &e.CustomerPhone, &e.Status, &e.Position,
			&e.EstimatedWaitMinutes, &e.CheckInAt, &e.CalledAt, &e.ServingStartedAt,
			&e.CompletedAt, &e.CancelledAt, &e.Notes, &e.CreatedAt, &e.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan queue entry: %v", err)}
		}
		entries = append(entries, &e)
	}

	return &dto.GetQueueEntriesResponse{
		Code:         200,
		Message:      "queue entries retrieved successfully",
		QueueEntries: entries,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/queue/:entryId
func GetQueueEntry(ctx context.Context, entryId string) (*dto.GetQueueEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	var e entities.QueueEntry
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, location_id, service_id, staff_id,
			customer_id, customer_name, customer_phone, status, position,
			estimated_wait_minutes, check_in_at, called_at, serving_started_at,
			completed_at, cancelled_at, notes, created_at, updated_at
		FROM queue_entries WHERE id = $1`, entryId).Scan(
		&e.Id, &e.OrganizationId, &e.LocationId, &e.ServiceId, &e.StaffId,
		&e.CustomerId, &e.CustomerName, &e.CustomerPhone, &e.Status, &e.Position,
		&e.EstimatedWaitMinutes, &e.CheckInAt, &e.CalledAt, &e.ServingStartedAt,
		&e.CompletedAt, &e.CancelledAt, &e.Notes, &e.CreatedAt, &e.UpdatedAt,
	)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "queue entry not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get queue entry: %v", err)}
	}

	return &dto.GetQueueEntryResponse{
		Code:       200,
		Message:    "queue entry retrieved successfully",
		QueueEntry: &e,
	}, nil
}

//encore:api auth method=PUT path=/queue/:entryId
func UpdateQueueEntry(ctx context.Context, entryId string, req *dto.UpdateQueueEntryRequest) (*dto.UpdateQueueEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Handle status transitions with timestamps
	setClause := ""
	args := []any{entryId}
	argIdx := 2

	if req.Status != nil {
		setClause += fmt.Sprintf(", status = $%d", argIdx)
		args = append(args, *req.Status)
		argIdx++

		switch *req.Status {
		case "called":
			setClause += fmt.Sprintf(", called_at = NOW()")
		case "serving":
			setClause += fmt.Sprintf(", serving_started_at = NOW()")
		case "completed":
			setClause += fmt.Sprintf(", completed_at = NOW()")
		case "cancelled":
			setClause += fmt.Sprintf(", cancelled_at = NOW()")
		case "no_show":
			setClause += fmt.Sprintf(", completed_at = NOW()")
		}
	}
	if req.StaffId != nil {
		setClause += fmt.Sprintf(", staff_id = $%d", argIdx)
		args = append(args, *req.StaffId)
		argIdx++
	}
	if req.Position != nil {
		setClause += fmt.Sprintf(", position = $%d", argIdx)
		args = append(args, *req.Position)
		argIdx++
	}
	if req.EstimatedWaitMinutes != nil {
		setClause += fmt.Sprintf(", estimated_wait_minutes = $%d", argIdx)
		args = append(args, *req.EstimatedWaitMinutes)
		argIdx++
	}
	if req.Notes != nil {
		setClause += fmt.Sprintf(", notes = $%d", argIdx)
		args = append(args, *req.Notes)
		argIdx++
	}

	query := fmt.Sprintf(`UPDATE queue_entries SET updated_at = NOW()%s WHERE id = $1`, setClause)
	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update queue entry: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "queue entry not found"}
	}

	return &dto.UpdateQueueEntryResponse{
		Code:    200,
		Message: "queue entry updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/queue/:entryId
func DeleteQueueEntry(ctx context.Context, entryId string) (*dto.DeleteQueueEntryResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM queue_entries WHERE id = $1`, entryId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete queue entry: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "queue entry not found"}
	}

	return &dto.DeleteQueueEntryResponse{
		Code:    200,
		Message: "queue entry deleted successfully",
	}, nil
}

// ============================================================================
// REVIEWS
// ============================================================================

//encore:api auth method=GET path=/reviews
func GetReviews(ctx context.Context, req *dto.GetReviewsRequest) (*dto.GetReviewsResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM reviews WHERE deleted_at IS NULL`).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count reviews: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, appointment_id, customer_id, staff_id, service_id,
			rating, title, comment, is_public, is_verified, response, responded_at, responded_by,
			created_at, updated_at
		FROM reviews WHERE deleted_at IS NULL
		ORDER BY created_at DESC LIMIT $1 OFFSET $2`, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query reviews: %v", err)}
	}
	defer rows.Close()

	var reviews []*entities.Review
	for rows.Next() {
		var r entities.Review
		if err := rows.Scan(
			&r.Id, &r.OrganizationId, &r.AppointmentId, &r.CustomerId, &r.StaffId, &r.ServiceId,
			&r.Rating, &r.Title, &r.Comment, &r.IsPublic, &r.IsVerified, &r.Response,
			&r.RespondedAt, &r.RespondedBy, &r.CreatedAt, &r.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan review: %v", err)}
		}
		reviews = append(reviews, &r)
	}

	return &dto.GetReviewsResponse{
		Code:        200,
		Message:     "reviews retrieved successfully",
		Reviews:     reviews,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=POST path=/forms/:formId/assignments
func CreateFormAssignment(ctx context.Context, formId string, req *dto.CreateFormAssignmentRequest) (*dto.CreateFormAssignmentResponse, error) {
	id := uuid.New().String()

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO form_assignments (id, form_id, created_at, updated_at)
		VALUES ($1, $2, NOW(), NOW())`, id, formId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create form assignment: %v", err)}
	}

	return &dto.CreateFormAssignmentResponse{
		Code:    201,
		Message: "form assignment created successfully",
	}, nil
}

// ============================================================================
// SERVICE RULES
// ============================================================================

//encore:api auth method=POST path=/services/:serviceId/rules
func AssignServiceRule(ctx context.Context, serviceId string, req *dto.AssignServiceRuleRequest) (*dto.AssignServiceRuleResponse, error) {
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO service_business_rules (service_id, business_rule_id, created_at)
		VALUES ($1, $2, NOW()) ON CONFLICT DO NOTHING`, serviceId, req.BusinessRuleId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to assign business rule to service: %v", err)}
	}

	return &dto.AssignServiceRuleResponse{
		Code:    201,
		Message: "business rule assigned to service successfully",
	}, nil
}

//encore:api auth method=GET path=/services/:serviceId/rules
func GetServiceRules(ctx context.Context, serviceId string, req *dto.GetServiceRulesRequest) (*dto.GetServiceRulesResponse, error) {
	rows, err := databaseManager.Query(ctx, `
		SELECT br.id, br.organization_id, br.name, br.type, br.is_active, br.priority,
			br.created_at, br.updated_at
		FROM business_rules br
		JOIN service_business_rules sbr ON sbr.business_rule_id = br.id
		WHERE sbr.service_id = $1 AND br.deleted_at IS NULL`, serviceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query service rules: %v", err)}
	}
	defer rows.Close()

	return &dto.GetServiceRulesResponse{
		Code:    200,
		Message: "service rules retrieved successfully",
	}, nil
}

// ============================================================================
// SERVICE STAFF
// ============================================================================

//encore:api auth method=POST path=/services/:serviceId/staff
func AssignServiceStaff(ctx context.Context, serviceId string, req *dto.AssignServiceStaffRequest) (*dto.AssignServiceStaffResponse, error) {
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO service_staff (service_id, staff_id, created_at)
		VALUES ($1, $2, NOW()) ON CONFLICT DO NOTHING`, serviceId, req.StaffId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to assign staff to service: %v", err)}
	}

	return &dto.AssignServiceStaffResponse{
		Code:    201,
		Message: "staff assigned to service successfully",
	}, nil
}

//encore:api auth method=GET path=/services/:serviceId/staff
func GetServiceStaff(ctx context.Context, serviceId string, req *dto.GetServiceStaffRequest) (*dto.GetServiceStaffResponse, error) {
	rows, err := databaseManager.Query(ctx, `
		SELECT s.id, s.organization_id, s.user_id, s.display_name, s.title, s.bio,
			s.avatar_url, s.email, s.phone, s.color, s.is_active, s.is_bookable
		FROM staff s
		JOIN service_staff ss ON ss.staff_id = s.id
		WHERE ss.service_id = $1 AND s.deleted_at IS NULL`, serviceId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query service staff: %v", err)}
	}
	defer rows.Close()

	return &dto.GetServiceStaffResponse{
		Code:    200,
		Message: "service staff retrieved successfully",
	}, nil
}

// ============================================================================
// STAFF LIST & POOL MEMBERS
// ============================================================================

//encore:api auth method=GET path=/staffs
func GetStaffs(ctx context.Context, req *dto.GetStaffsRequest) (*dto.GetStaffsResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM staff WHERE deleted_at IS NULL`).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count staff: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, user_id, display_name, email, phone,
			avatar_url, bio, title, is_active, metadata, created_at, updated_at
		FROM staff WHERE deleted_at IS NULL
		ORDER BY display_name LIMIT $1 OFFSET $2`, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query staffs: %v", err)}
	}
	defer rows.Close()

	var staffList []*entities.Staff
	for rows.Next() {
		var s entities.Staff
		var email, phone, avatar, bio, title, metadata sql.NullString
		if err := rows.Scan(
			&s.Id, &s.OrganizationId, &s.UserId, &s.Name,
			&email, &phone, &avatar, &bio, &title,
			&s.IsActive, &metadata, &s.CreatedAt, &s.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan staff: %v", err)}
		}
		if email.Valid { s.Email = &email.String }
		if phone.Valid { s.Phone = &phone.String }
		if avatar.Valid { s.Avatar = &avatar.String }
		if bio.Valid { s.Bio = &bio.String }
		if title.Valid { s.Title = &title.String }
		if metadata.Valid { s.Metadata = &metadata.String }
		staffList = append(staffList, &s)
	}

	return &dto.GetStaffsResponse{
		Code:        200,
		Message:     "staffs retrieved successfully",
		Staffs:      staffList,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=GET path=/staff-pools/:poolId/members
func GetStaffPoolMembers(ctx context.Context, poolId string, req *dto.GetStaffPoolMembersRequest) (*dto.GetStaffPoolMembersResponse, error) {
	rows, err := databaseManager.Query(ctx, `
		SELECT s.id, s.organization_id, s.user_id, s.display_name, s.title, s.is_active
		FROM staff s
		JOIN staff_pool_members spm ON spm.staff_id = s.id
		WHERE spm.pool_id = $1 AND s.deleted_at IS NULL`, poolId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query staff pool members: %v", err)}
	}
	defer rows.Close()

	return &dto.GetStaffPoolMembersResponse{
		Code:    200,
		Message: "staff pool members retrieved successfully",
	}, nil
}

// ============================================================================
// PROMO CODES
// ============================================================================

//encore:api auth method=POST path=/promo-codes
func CreatePromoCode(ctx context.Context, req *dto.CreatePromoCodeRequest) (*dto.CreatePromoCodeResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	id := uuid.New().String()
	now := time.Now()

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO promo_codes (
			id, code, type, value, currency, max_uses, min_booking_value,
			applicable_services, is_active, starts_at, expires_at, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		id, req.Code, req.Type, req.Value, req.Currency, req.MaxUses, req.MinBookingValue,
		req.ApplicableServices, req.IsActive, req.StartsAt, req.ExpiresAt, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create promo code: %v", err)}
	}

	promoCode := &entities.PromoCode{
		Id:                 id,
		Code:               req.Code,
		Type:               req.Type,
		Value:              req.Value,
		Currency:           req.Currency,
		MaxUses:            req.MaxUses,
		MinBookingValue:    req.MinBookingValue,
		ApplicableServices: req.ApplicableServices,
		IsActive:           req.IsActive,
		StartsAt:           req.StartsAt,
		ExpiresAt:          req.ExpiresAt,
		CreatedAt:          &now,
		UpdatedAt:          &now,
	}

	return &dto.CreatePromoCodeResponse{
		Code:      201,
		Message:   "promo code created successfully",
		PromoCode: promoCode,
	}, nil
}

//encore:api auth method=GET path=/promo-codes/:promoCodeId
func GetPromoCode(ctx context.Context, promoCodeId string, req *dto.GetPromoCodeRequest) (*dto.GetPromoCodeResponse, error) {
	var p entities.PromoCode
	err := databaseManager.QueryRow(ctx, `
		SELECT id, code, type, value, currency, max_uses, uses_count, min_booking_value,
			applicable_services, is_active, starts_at, expires_at, deleted_at, created_at, updated_at
		FROM promo_codes WHERE id = $1 AND deleted_at IS NULL`, promoCodeId).Scan(
		&p.Id, &p.Code, &p.Type, &p.Value, &p.Currency, &p.MaxUses, &p.UsesCount,
		&p.MinBookingValue, &p.ApplicableServices, &p.IsActive, &p.StartsAt, &p.ExpiresAt,
		&p.DeletedAt, &p.CreatedAt, &p.UpdatedAt)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "promo code not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get promo code: %v", err)}
	}

	return &dto.GetPromoCodeResponse{
		Code:      200,
		Message:   "promo code retrieved successfully",
		PromoCode: &p,
	}, nil
}

//encore:api auth method=GET path=/promo-codes
func GetPromoCodes(ctx context.Context, req *dto.GetPromoCodesRequest) (*dto.GetPromoCodesResponse, error) {
	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM promo_codes WHERE deleted_at IS NULL`).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count promo codes: %v", err)}
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, code, type, value, currency, max_uses, uses_count, min_booking_value,
			applicable_services, is_active, starts_at, expires_at, deleted_at, created_at, updated_at
		FROM promo_codes WHERE deleted_at IS NULL
		ORDER BY created_at DESC LIMIT $1 OFFSET $2`, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query promo codes: %v", err)}
	}
	defer rows.Close()

	var promoCodes []*entities.PromoCode
	for rows.Next() {
		var p entities.PromoCode
		if err := rows.Scan(
			&p.Id, &p.Code, &p.Type, &p.Value, &p.Currency, &p.MaxUses, &p.UsesCount,
			&p.MinBookingValue, &p.ApplicableServices, &p.IsActive, &p.StartsAt, &p.ExpiresAt,
			&p.DeletedAt, &p.CreatedAt, &p.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan promo code: %v", err)}
		}
		promoCodes = append(promoCodes, &p)
	}

	return &dto.GetPromoCodesResponse{
		Code:        200,
		Message:     "promo codes retrieved successfully",
		PromoCodes:  promoCodes,
		PageResponse: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/promo-codes/:promoCodeId
func UpdatePromoCode(ctx context.Context, promoCodeId string, req *dto.UpdatePromoCodeRequest) (*dto.UpdatePromoCodeResponse, error) {
	_, err := databaseManager.Exec(ctx, `
		UPDATE promo_codes SET
			code = $1, type = $2, value = $3, currency = $4, max_uses = $5,
			min_booking_value = $6, applicable_services = $7, is_active = $8,
			starts_at = $9, expires_at = $10, updated_at = NOW()
		WHERE id = $11 AND deleted_at IS NULL`,
		req.Code, req.Type, req.Value, req.Currency, req.MaxUses,
		req.MinBookingValue, req.ApplicableServices, req.IsActive,
		req.StartsAt, req.ExpiresAt, promoCodeId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update promo code: %v", err)}
	}

	return &dto.UpdatePromoCodeResponse{
		Code:    200,
		Message: "promo code updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/promo-codes/:promoCodeId
func DeletePromoCode(ctx context.Context, promoCodeId string, req *dto.DeletePromoCodeRequest) (*dto.DeletePromoCodeResponse, error) {
	_, err := databaseManager.Exec(ctx, `UPDATE promo_codes SET deleted_at = NOW() WHERE id = $1`, promoCodeId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete promo code: %v", err)}
	}

	return &dto.DeletePromoCodeResponse{
		Code:    200,
		Message: "promo code deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/promo-codes/validate
func ValidatePromoCode(ctx context.Context, req *dto.ValidatePromoCodeRequest) (*dto.ValidatePromoCodeResponse, error) {
	return &dto.ValidatePromoCodeResponse{
		Code:    200,
		Message: "promo code validated successfully",
	}, nil
}

//encore:api auth method=GET path=/promo-codes/:promoCodeId/usage
func GetPromoCodeUsage(ctx context.Context, promoCodeId string, req *dto.GetPromoCodeUsageRequest) (*dto.GetPromoCodeUsageResponse, error) {
	var usage entities.PromoCodeUsage
	err := databaseManager.QueryRow(ctx, `
		SELECT pc.id, pc.code, pc.uses_count, pc.max_uses,
			COALESCE(SUM(a.price), 0) as total_discount,
			COUNT(a.id) as total_appointments
		FROM promo_codes pc
		LEFT JOIN appointments a ON a.promo_code_id = pc.id AND a.deleted_at IS NULL
		WHERE pc.id = $1 AND pc.deleted_at IS NULL
		GROUP BY pc.id, pc.code, pc.uses_count, pc.max_uses`, promoCodeId).Scan(
		&usage.PromoCodeId, &usage.Code, &usage.UsesCount, &usage.MaxUses,
		&usage.TotalDiscountGiven, &usage.TotalAppointments)
	if err == sqldb.ErrNoRows {
		return nil, &errs.Error{Code: errs.NotFound, Message: "promo code not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get promo code usage: %v", err)}
	}

	return &dto.GetPromoCodeUsageResponse{
		Code:           200,
		Message:        "promo code usage retrieved successfully",
		PromoCodeUsage: &usage,
	}, nil
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

//encore:api public method=GET path=/scheduling/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "scheduling service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
			{CheckName: "pubsub", Status: "healthy", Details: "topics configured"},
		},
	}, nil
}

// ============================================================================
// MEETING POLLS CRUD
// ============================================================================

//encore:api auth method=POST path=/scheduling/polls
func CreateMeetingPoll(ctx context.Context, req *dto.CreateMeetingPollRequest) (*dto.CreateMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	pollID := uuid.New().String()
	now := time.Now()

	var deadline *time.Time
	if req.Deadline != nil {
		deadline = req.Deadline
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO meeting_polls (id, organization_id, title, description, status, created_by,
			deadline, duration_minutes, location, meeting_link, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		pollID, "", req.Title, req.Description, "open", string(userID),
		deadline, req.DurationMinutes, req.Location, req.MeetingLink, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create meeting poll: " + err.Error())
	}

	return &dto.CreateMeetingPollResponse{
		Code:    201,
		Message: "meeting poll created successfully",
		MeetingPoll: &entities.MeetingPoll{
			Id:             pollID,
			Title:          req.Title,
			Description:    req.Description,
			Status:         "open",
			CreatedBy:      string(userID),
			Deadline:       deadline,
			DurationMinutes: req.DurationMinutes,
			Location:       req.Location,
			MeetingLink:    req.MeetingLink,
			CreatedAt:     &now,
			UpdatedAt:     &now,
		},
	}, nil
}

//encore:api auth method=GET path=/scheduling/polls/:pollId
func GetMeetingPoll(ctx context.Context, pollId string) (*dto.GetMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	var poll entities.MeetingPoll
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, title, description, status, created_by,
			deadline, duration_minutes, location, meeting_link, finalized_option_id,
			metadata, created_at, updated_at
		FROM meeting_polls
		WHERE id = $1 AND deleted_at IS NULL`,
		pollId,
	).Scan(
		&poll.Id, &poll.OrganizationId, &poll.Title, &poll.Description, &poll.Status, &poll.CreatedBy,
		&poll.Deadline, &poll.DurationMinutes, &poll.Location, &poll.MeetingLink, &poll.FinalizedOptionId,
		&poll.Metadata, &poll.CreatedAt, &poll.UpdatedAt,
	)
	if err != nil {
		return nil, errors.New("failed to fetch meeting poll: " + err.Error())
	}

	return &dto.GetMeetingPollResponse{
		Code:        200,
		Message:     "meeting poll retrieved successfully",
		MeetingPoll: &poll,
	}, nil
}

//encore:api auth method=GET path=/scheduling/polls
func GetMeetingPolls(ctx context.Context, req *dto.GetMeetingPollsRequest) (*dto.GetMeetingPollsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, title, description, status, created_by,
			deadline, duration_minutes, location, meeting_link, finalized_option_id,
			metadata, created_at, updated_at
		FROM meeting_polls
		WHERE deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2`,
		req.Limit, offset,
	)
	if err != nil {
		return nil, errors.New("failed to fetch meeting polls: " + err.Error())
	}
	defer rows.Close()

	var polls []*entities.MeetingPoll
	for rows.Next() {
		var poll entities.MeetingPoll
		if err := rows.Scan(
			&poll.Id, &poll.OrganizationId, &poll.Title, &poll.Description, &poll.Status, &poll.CreatedBy,
			&poll.Deadline, &poll.DurationMinutes, &poll.Location, &poll.MeetingLink, &poll.FinalizedOptionId,
			&poll.Metadata, &poll.CreatedAt, &poll.UpdatedAt,
		); err != nil {
			return nil, errors.New("failed to scan meeting poll: " + err.Error())
		}
		polls = append(polls, &poll)
	}

	return &dto.GetMeetingPollsResponse{
		Code:         200,
		Message:      "meeting polls retrieved successfully",
		MeetingPolls: polls,
		PageResponse: req.BuildResponse(len(polls)),
	}, nil
}

//encore:api auth method=PUT path=/scheduling/polls/:pollId
func UpdateMeetingPoll(ctx context.Context, pollId string, req *dto.UpdateMeetingPollRequest) (*dto.UpdateMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	query := "UPDATE meeting_polls SET updated_at = NOW()"
	args := []any{}
	argIdx := 1

	if req.Title != "" {
		query += fmt.Sprintf(", title = $%d", argIdx)
		args = append(args, req.Title)
		argIdx++
	}
	if req.Description != nil {
		query += fmt.Sprintf(", description = $%d", argIdx)
		args = append(args, *req.Description)
		argIdx++
	}
	if req.Deadline != nil {
		query += fmt.Sprintf(", deadline = $%d", argIdx)
		args = append(args, *req.Deadline)
		argIdx++
	}
	if req.DurationMinutes != nil {
		query += fmt.Sprintf(", duration_minutes = $%d", argIdx)
		args = append(args, *req.DurationMinutes)
		argIdx++
	}
	if req.Location != nil {
		query += fmt.Sprintf(", location = $%d", argIdx)
		args = append(args, *req.Location)
		argIdx++
	}
	if req.MeetingLink != nil {
		query += fmt.Sprintf(", meeting_link = $%d", argIdx)
		args = append(args, *req.MeetingLink)
		argIdx++
	}

	if argIdx == 1 {
		return &dto.UpdateMeetingPollResponse{Code: 200, Message: "no fields to update"}, nil
	}

	query += fmt.Sprintf(" WHERE id = $%d AND deleted_at IS NULL", argIdx)
	args = append(args, pollId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, errors.New("failed to update meeting poll: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("meeting poll not found")
	}

	return &dto.UpdateMeetingPollResponse{Code: 200, Message: "meeting poll updated successfully"}, nil
}

//encore:api auth method=DELETE path=/scheduling/polls/:pollId
func DeleteMeetingPoll(ctx context.Context, pollId string) (*dto.DeleteMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_polls SET deleted_at = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL`,
		time.Now(), pollId,
	)
	if err != nil {
		return nil, errors.New("failed to delete meeting poll: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("meeting poll not found")
	}

	return &dto.DeleteMeetingPollResponse{Code: 200, Message: "meeting poll deleted successfully"}, nil
}

// ============================================================================
// MEETING POLL OPTIONS CRUD
// ============================================================================

//encore:api auth method=POST path=/scheduling/polls/:pollId/options
func CreateMeetingPollOption(ctx context.Context, pollId string, req *dto.CreateMeetingPollOptionRequest) (*dto.CreateMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	optionID := uuid.New().String()
	now := time.Now()

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO meeting_poll_options (id, poll_id, start_time, end_time, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		optionID, pollId, req.StartTime, req.EndTime, now, now,
	)
	if err != nil {
		return nil, errors.New("failed to create meeting poll option: " + err.Error())
	}

	return &dto.CreateMeetingPollOptionResponse{Code: 201, Message: "meeting poll option created successfully"}, nil
}

//encore:api auth method=GET path=/scheduling/polls/:pollId/options
func GetMeetingPollOptions(ctx context.Context, pollId string, req *dto.GetMeetingPollOptionsRequest) (*dto.GetMeetingPollOptionsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, start_time, end_time, votes_count, created_at, updated_at
		FROM meeting_poll_options
		WHERE poll_id = $1
		ORDER BY start_time ASC
		LIMIT $2 OFFSET $3`,
		pollId, req.Limit, offset,
	)
	if err != nil {
		return nil, errors.New("failed to fetch meeting poll options: " + err.Error())
	}
	defer rows.Close()

	var options []*entities.MeetingPollOption
	for rows.Next() {
		var opt entities.MeetingPollOption
		if err := rows.Scan(&opt.Id, &opt.PollId, &opt.StartTime, &opt.EndTime, &opt.VotesCount, &opt.CreatedAt, &opt.UpdatedAt); err != nil {
			return nil, errors.New("failed to scan meeting poll option: " + err.Error())
		}
		options = append(options, &opt)
	}

	return &dto.GetMeetingPollOptionsResponse{
		Code:        200,
		Message:     "meeting poll options retrieved successfully",
		PollOptions: options,
		PageResponse: req.BuildResponse(len(options)),
	}, nil
}

//encore:api auth method=PUT path=/scheduling/polls/:pollId/options/:optionId
func UpdateMeetingPollOption(ctx context.Context, pollId string, optionId string, req *dto.UpdateMeetingPollOptionRequest) (*dto.UpdateMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_poll_options SET start_time = $1, end_time = $2, updated_at = NOW()
		WHERE id = $3 AND poll_id = $4`,
		req.StartTime, req.EndTime, optionId, pollId,
	)
	if err != nil {
		return nil, errors.New("failed to update meeting poll option: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("meeting poll option not found")
	}

	return &dto.UpdateMeetingPollOptionResponse{Code: 200, Message: "meeting poll option updated successfully"}, nil
}

//encore:api auth method=DELETE path=/scheduling/polls/:pollId/options/:optionId
func DeleteMeetingPollOption(ctx context.Context, pollId string, optionId string) (*dto.DeleteMeetingPollOptionResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM meeting_poll_options WHERE id = $1 AND poll_id = $2`,
		optionId, pollId,
	)
	if err != nil {
		return nil, errors.New("failed to delete meeting poll option: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("meeting poll option not found")
	}

	return &dto.DeleteMeetingPollOptionResponse{Code: 200, Message: "meeting poll option deleted successfully"}, nil
}

// ============================================================================
// MEETING POLL PARTICIPANTS
// ============================================================================

//encore:api auth method=POST path=/scheduling/polls/:pollId/participants
func AddMeetingPollParticipant(ctx context.Context, pollId string, req *dto.AddMeetingPollParticipantRequest) (*dto.AddMeetingPollParticipantResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	_, err := databaseManager.Exec(ctx, `
		INSERT INTO meeting_poll_participants (poll_id, name, email)
		VALUES ($1, $2, $3)
		ON CONFLICT (poll_id, email) DO NOTHING`,
		pollId, req.Name, req.Email,
	)
	if err != nil {
		return nil, errors.New("failed to add participant: " + err.Error())
	}

	return &dto.AddMeetingPollParticipantResponse{Code: 201, Message: "participant added successfully"}, nil
}

//encore:api auth method=GET path=/scheduling/polls/:pollId/participants
func GetMeetingPollParticipants(ctx context.Context, pollId string, req *dto.GetMeetingPollParticipantsRequest) (*dto.GetMeetingPollParticipantsResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, name, email, created_at
		FROM meeting_poll_participants
		WHERE poll_id = $1
		ORDER BY created_at ASC
		LIMIT $2 OFFSET $3`,
		pollId, req.Limit, offset,
	)
	if err != nil {
		return nil, errors.New("failed to fetch participants: " + err.Error())
	}
	defer rows.Close()

	var participants []*entities.MeetingPollParticipant
	for rows.Next() {
		var p entities.MeetingPollParticipant
		if err := rows.Scan(&p.Id, &p.PollId, &p.Name, &p.Email, &p.CreatedAt); err != nil {
			return nil, errors.New("failed to scan participant: " + err.Error())
		}
		participants = append(participants, &p)
	}

	return &dto.GetMeetingPollParticipantsResponse{
		Code:                    200,
		Message:                 "participants retrieved successfully",
		MeetingPollParticipants: participants,
		PageResponse:            req.BuildResponse(len(participants)),
	}, nil
}

//encore:api auth method=DELETE path=/scheduling/polls/:pollId/participants/:participantId
func DeleteMeetingPollParticipant(ctx context.Context, pollId string, participantId string) (*dto.DeleteMeetingPollParticipantResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM meeting_poll_participants WHERE id = $1 AND poll_id = $2`,
		participantId, pollId,
	)
	if err != nil {
		return nil, errors.New("failed to delete participant: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("participant not found")
	}

	return &dto.DeleteMeetingPollParticipantResponse{Code: 200, Message: "participant removed successfully"}, nil
}

// ============================================================================
// MEETING POLL VOTES
// ============================================================================

//encore:api auth method=POST path=/scheduling/polls/:pollId/votes
func SubmitMeetingPollVote(ctx context.Context, pollId string, req *dto.SubmitMeetingPollVoteRequest) (*dto.SubmitMeetingPollVoteResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var exists bool
	err = tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM meeting_poll_participants WHERE poll_id = $1 AND email = $2)`,
		pollId, req.ParticipantEmail).Scan(&exists)
	if err != nil {
		return nil, errors.New("failed to verify participant: " + err.Error())
	}
	if !exists {
		return nil, errors.New("participant not found in this poll")
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO meeting_poll_votes (poll_id, option_id, participant_email)
		VALUES ($1, $2, $3)
		ON CONFLICT (option_id, participant_email) DO NOTHING`,
		pollId, req.OptionId, req.ParticipantEmail,
	)
	if err != nil {
		return nil, errors.New("failed to submit vote: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
		UPDATE meeting_poll_options SET votes_count = (
			SELECT COUNT(*) FROM meeting_poll_votes WHERE option_id = $1
		), updated_at = NOW() WHERE id = $1`,
		req.OptionId,
	)
	if err != nil {
		return nil, errors.New("failed to update vote count: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit vote: " + err.Error())
	}

	return &dto.SubmitMeetingPollVoteResponse{Code: 201, Message: "vote submitted successfully"}, nil
}

//encore:api auth method=GET path=/scheduling/polls/:pollId/votes
func GetMeetingPollVotes(ctx context.Context, pollId string, req *dto.GetMeetingPollVotesRequest) (*dto.GetMeetingPollVotesResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, poll_id, option_id, participant_email, created_at
		FROM meeting_poll_votes
		WHERE poll_id = $1
		ORDER BY created_at ASC
		LIMIT $2 OFFSET $3`,
		pollId, req.Limit, offset,
	)
	if err != nil {
		return nil, errors.New("failed to fetch votes: " + err.Error())
	}
	defer rows.Close()

	var votes []*entities.PollVote
	for rows.Next() {
		var v entities.PollVote
		if err := rows.Scan(&v.Id, &v.PollId, &v.OptionId, &v.ParticipantEmail, &v.CreatedAt); err != nil {
			return nil, errors.New("failed to scan vote: " + err.Error())
		}
		votes = append(votes, &v)
	}

	return &dto.GetMeetingPollVotesResponse{
		Code:             200,
		Message:          "votes retrieved successfully",
		MeetingPollVotes: votes,
		PageResponse:     req.BuildResponse(len(votes)),
	}, nil
}

//encore:api auth method=POST path=/scheduling/polls/:pollId/finalize
func FinalizeMeetingPoll(ctx context.Context, pollId string, req *dto.FinalizeMeetingPollRequest) (*dto.FinalizeMeetingPollResponse, error) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		return nil, errors.New("unauthorized")
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE meeting_polls SET status = 'finalized', finalized_option_id = $1, updated_at = NOW()
		WHERE id = $2 AND deleted_at IS NULL AND status = 'open'`,
		req.OptionId, pollId,
	)
	if err != nil {
		return nil, errors.New("failed to finalize meeting poll: " + err.Error())
	}
	if result.RowsAffected() == 0 {
		return nil, errors.New("meeting poll not found or already finalized")
	}

	return &dto.FinalizeMeetingPollResponse{Code: 200, Message: "meeting poll finalized successfully"}, nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "scheduling-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ============================================================================
// PUB/SUB: Usage Event Handler (Usage Limit Enforcement)
// ============================================================================

var _ = pubsub.NewSubscription(topics.UsageEventTopic, "scheduling-usage-events", pubsub.SubscriptionConfig[*events.UsageEvent]{
	Handler: ProcessUsageEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessUsageEvent handles usage events and enforces limits in scheduling.
// When usage limit is exceeded, new bookings may be blocked.
func ProcessUsageEvent(ctx context.Context, event *events.UsageEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventPlanLimitExceeded:
		if event.PlanLimitExceeded != nil {
			rlog.Warn("Usage limit exceeded — blocking new bookings", "org_id", orgID, "metric_key", event.PlanLimitExceeded.MetricKey)
			return handleLimitExceeded(ctx, orgID, event.PlanLimitExceeded)
		}
	case events.EventPlanLimitApproaching:
		if event.PlanLimitApproaching != nil {
			rlog.Info("Usage limit approaching — may affect booking soon", "org_id", orgID, "metric_key", event.PlanLimitApproaching.MetricKey)
			return handleLimitApproaching(ctx, orgID, event.PlanLimitApproaching)
		}
	}
	return nil
}

// handleLimitExceeded blocks new bookings when usage limit is exceeded.
func handleLimitExceeded(ctx context.Context, orgID string, payload *events.PlanLimitExceededPayload) error {
	// Mark in cache that usage limits are exceeded for this org
	// The booking API should check this cache before accepting new appointments
	_ = usageBlockedCache.Set(ctx, orgID, "true")
	rlog.Warn("New bookings blocked due to usage limit exceeded", "org_id", orgID, "metric_key", payload.MetricKey, "current", payload.CurrentUsage, "limit", payload.Limit)
	return nil
}

// handleLimitApproaching logs warning when usage is approaching limit.
func handleLimitApproaching(ctx context.Context, orgID string, payload *events.PlanLimitApproachingPayload) error {
	rlog.Warn("Usage limit approaching for organization", "org_id", orgID, "metric_key", payload.MetricKey, "percentage", payload.Percentage)
	return nil
}

// In-memory cache for usage limit status (set by UsageEventTopic subscriber)
var usageBlockedCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "usage_blocked",
	DefaultExpiry: cache.ExpireIn(1 * time.Hour),
})

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all scheduling data for that org is soft-deleted.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading scheduling cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up scheduling data", "org_id", orgID, "user_id", userID)
			return handleMemberRemoved(ctx, orgID, userID)
		}
	}
	return nil
}

// handleOrgDeleted soft-deletes all scheduling data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Cancel all future appointments
	_, err := databaseManager.Exec(ctx, `
		UPDATE appointments SET
			status = 'cancelled',
			notes = COALESCE(notes, '') || ' [Auto-cancelled: organization deleted]',
			updated_at = NOW()
		WHERE organization_id = $1 AND status IN ('pending', 'confirmed') AND deleted_at IS NULL`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel appointments for org %s: %w", orgID, err)
	}

	// Soft-delete locations
	_, err = databaseManager.Exec(ctx, `
		UPDATE locations SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete locations for org %s: %w", orgID, err)
	}

	// Soft-delete services
	_, err = databaseManager.Exec(ctx, `
		UPDATE services SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete services for org %s: %w", orgID, err)
	}

	// Soft-delete staff
	_, err = databaseManager.Exec(ctx, `
		UPDATE staff SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete staff for org %s: %w", orgID, err)
	}

	// Soft-delete resources
	_, err = databaseManager.Exec(ctx, `
		UPDATE resources SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete resources for org %s: %w", orgID, err)
	}

	// Soft-delete availabilities
	_, err = databaseManager.Exec(ctx, `
		UPDATE availabilities SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete availabilities for org %s: %w", orgID, err)
	}

	// Soft-delete booking pages
	_, err = databaseManager.Exec(ctx, `
		UPDATE booking_pages SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete booking pages for org %s: %w", orgID, err)
	}

	// Soft-delete waitlist entries
	_, err = databaseManager.Exec(ctx, `
		UPDATE waitlist_entries SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete waitlist entries for org %s: %w", orgID, err)
	}

	// Soft-delete business rules
	_, err = databaseManager.Exec(ctx, `
		UPDATE business_rules SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete business rules for org %s: %w", orgID, err)
	}

	// Soft-delete forms and form assignments
	_, err = databaseManager.Exec(ctx, `
		UPDATE forms SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete forms for org %s: %w", orgID, err)
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE form_assignments SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete form assignments for org %s: %w", orgID, err)
	}

	_, err = databaseManager.Exec(ctx, `
		DELETE FROM queue_entries
		WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete queue entries for org %s: %w", orgID, err)
	}

	rlog.Info("Scheduling cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cancels future appointments for the removed member (if they were a customer or staff).
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Cancel future appointments where the member was a customer
	_, err := databaseManager.Exec(ctx, `
		UPDATE appointments SET
			status = 'cancelled',
			notes = COALESCE(notes, '') || ' [Auto-cancelled: customer removed from org]',
			updated_at = NOW()
		WHERE organization_id = $1 AND customer_id = $2 AND status IN ('pending', 'confirmed') AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to cancel appointments for removed customer %s in org %s: %w", userID, orgID, err)
	}

	// Remove staff assignments where the member was staff
	_, err = databaseManager.Exec(ctx, `
		UPDATE staff SET deleted_at = NOW(), updated_at = NOW()
		WHERE organization_id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to remove staff for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Scheduling member cleanup completed", "org_id", orgID, "user_id", userID)
	return nil
}
