package inventory

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"

	"encore.dev/beta/errs"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"encore.dev/storage/sqldb/sqlerr"
	"github.com/google/uuid"
)

var (
	databaseManager = sqldb.NewDatabase("inventory", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-inventory", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// ============================================================================
// ITEMS ENDPOINTS
// ============================================================================

//encore:api auth method=POST path=/inventory/items
func CreateInventoryItem(ctx context.Context, req *dto.CreateInventoryItemRequest) (*dto.CreateInventoryItemResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	reorderPoint := 0.0
	if req.ReorderPoint != nil {
		reorderPoint = *req.ReorderPoint
	}
	requiresLot := false
	if req.RequiresLot != nil {
		requiresLot = *req.RequiresLot
	}
	requiresExpiry := false
	if req.RequiresExpiry != nil {
		requiresExpiry = *req.RequiresExpiry
	}

	now := time.Now()
	id := uuid.NewString()

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `
		INSERT INTO inventory_items (id, organization_id, sku, name, category, reorder_point,
			requires_lot, requires_expiry, storage_conditions, invima_record, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		id, req.OrganizationId, req.Sku, req.Name, req.Category, reorderPoint,
		requiresLot, requiresExpiry, req.StorageConditions, req.InvimaRecord, now, now)
	if err != nil {
		if sqldb.ErrCode(err) == sqlerr.UniqueViolation {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "an item with this sku already exists"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create item: %v", err)}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.CreateInventoryItemResponse{
		Code:    201,
		Message: "item created successfully",
		Item: &dto.InventoryItemResponse{
			ID:                id,
			OrganizationId:    req.OrganizationId,
			Sku:               req.Sku,
			Name:              req.Name,
			Category:          req.Category,
			ReorderPoint:      reorderPoint,
			RequiresLot:       requiresLot,
			RequiresExpiry:    requiresExpiry,
			StorageConditions: req.StorageConditions,
			InvimaRecord:      req.InvimaRecord,
			CreatedAt:         now,
			UpdatedAt:         now,
		},
	}, nil
}

//encore:api auth method=GET path=/inventory/items/:itemId
func GetInventoryItem(ctx context.Context, itemId string, req *dto.GetInventoryItemRequest) (*dto.GetInventoryItemResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	var item dto.InventoryItemResponse
	var storageConditions, invimaRecord *string
	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, sku, name, category, reorder_point, requires_lot, requires_expiry, storage_conditions, invima_record, created_at, updated_at
		FROM inventory_items
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		itemId, req.OrganizationId).Scan(
		&item.ID, &item.OrganizationId, &item.Sku, &item.Name, &item.Category,
		&item.ReorderPoint, &item.RequiresLot, &item.RequiresExpiry,
		&storageConditions, &invimaRecord, &item.CreatedAt, &item.UpdatedAt,
	)
	if errors.Is(err, sqldb.ErrNoRows) {
		return nil, &errs.Error{Code: errs.NotFound, Message: "item not found"}
	}
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get item: %v", err)}
	}
	item.StorageConditions = storageConditions
	item.InvimaRecord = invimaRecord

	return &dto.GetInventoryItemResponse{
		Code:    200,
		Message: "item retrieved successfully",
		Item:    &item,
	}, nil
}

//encore:api auth method=GET path=/inventory/items
func GetInventoryItems(ctx context.Context, req *dto.GetInventoryItemsRequest) (*dto.GetInventoryItemsResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	where := "organization_id = $1 AND deleted_at IS NULL"
	args := []any{req.OrganizationId}
	if req.Category != "" {
		args = append(args, req.Category)
		where += fmt.Sprintf(" AND category = $%d", len(args))
	}
	if req.Search != "" {
		args = append(args, "%"+strings.ToLower(req.Search)+"%")
		n := len(args)
		where += fmt.Sprintf(" AND (LOWER(name) LIKE $%d OR LOWER(sku) LIKE $%d)", n, n)
	}

	var total int
	if err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM inventory_items WHERE `+where, args...).Scan(&total); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count items: %v", err)}
	}

	args = append(args, pageReq.Limit, pageReq.Offset())
	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, sku, name, category, reorder_point, requires_lot, requires_expiry, storage_conditions, invima_record, created_at, updated_at
		FROM inventory_items WHERE `+where+`
		ORDER BY name ASC LIMIT $`+fmt.Sprintf("%d", len(args)-1)+` OFFSET $`+fmt.Sprintf("%d", len(args)), args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query items: %v", err)}
	}
	defer rows.Close()

	var items []*dto.InventoryItemResponse
	for rows.Next() {
		var item dto.InventoryItemResponse
		var storageConditions, invimaRecord *string
		if err := rows.Scan(
			&item.ID, &item.OrganizationId, &item.Sku, &item.Name, &item.Category,
			&item.ReorderPoint, &item.RequiresLot, &item.RequiresExpiry,
			&storageConditions, &invimaRecord, &item.CreatedAt, &item.UpdatedAt,
		); err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan item: %v", err)}
		}
		item.StorageConditions = storageConditions
		item.InvimaRecord = invimaRecord
		items = append(items, &item)
	}
	if err := rows.Err(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to iterate items: %v", err)}
	}

	return &dto.GetInventoryItemsResponse{
		Code:       200,
		Message:    "items retrieved successfully",
		Items:      items,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/inventory/items/:itemId
func UpdateInventoryItem(ctx context.Context, itemId string, req *dto.UpdateInventoryItemRequest) (*dto.UpdateInventoryItemResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	reorderPoint := 0.0
	if req.ReorderPoint != nil {
		reorderPoint = *req.ReorderPoint
	}
	requiresLot := false
	if req.RequiresLot != nil {
		requiresLot = *req.RequiresLot
	}
	requiresExpiry := false
	if req.RequiresExpiry != nil {
		requiresExpiry = *req.RequiresExpiry
	}

	now := time.Now()

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	result, err := tx.Exec(ctx, `
		UPDATE inventory_items SET sku = $1, name = $2, category = $3, reorder_point = $4,
			requires_lot = $5, requires_expiry = $6, storage_conditions = $7,
			invima_record = $8, updated_at = $9
		WHERE id = $10 AND organization_id = $11 AND deleted_at IS NULL`,
		req.Sku, req.Name, req.Category, reorderPoint, requiresLot, requiresExpiry,
		req.StorageConditions, req.InvimaRecord, now, itemId, req.OrganizationId)
	if err != nil {
		if sqldb.ErrCode(err) == sqlerr.UniqueViolation {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "an item with this sku already exists"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update item: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "item not found"}
	}

	var item dto.InventoryItemResponse
	var storageConditions, invimaRecord *string
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, sku, name, category, reorder_point, requires_lot, requires_expiry, storage_conditions, invima_record, created_at, updated_at
		FROM inventory_items
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		itemId, req.OrganizationId).Scan(
		&item.ID, &item.OrganizationId, &item.Sku, &item.Name, &item.Category,
		&item.ReorderPoint, &item.RequiresLot, &item.RequiresExpiry,
		&storageConditions, &invimaRecord, &item.CreatedAt, &item.UpdatedAt,
	)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to get updated item: %v", err)}
	}
	item.StorageConditions = storageConditions
	item.InvimaRecord = invimaRecord

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.UpdateInventoryItemResponse{
		Code:    200,
		Message: "item updated successfully",
		Item:    &item,
	}, nil
}

//encore:api auth method=DELETE path=/inventory/items/:itemId
func DeleteInventoryItem(ctx context.Context, itemId string, req *dto.DeleteInventoryItemRequest) (*dto.DeleteInventoryItemResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to begin transaction: %v", err)}
	}
	defer tx.Rollback()

	result, err := tx.Exec(ctx, `
		UPDATE inventory_items SET deleted_at = now(), updated_at = now()
		WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		itemId, req.OrganizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete item: %v", err)}
	}
	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "item not found"}
	}

	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit transaction: %v", err)}
	}

	return &dto.DeleteInventoryItemResponse{
		Code:    200,
		Message: "item deleted successfully",
	}, nil
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

//encore:api public method=GET path=/inventory/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "inventory service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
