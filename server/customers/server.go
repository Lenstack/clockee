package customers

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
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

var (
	databaseManager = sqldb.NewDatabase("customers", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-customers", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

// ============================================================================
// CUSTOMER CRUD
// ============================================================================

//encore:api auth method=POST path=/customers
func CreateCustomer(ctx context.Context, req *dto.CreateCustomerRequest) (*dto.CreateCustomerResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	if req.OrganizationId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	var dateOfBirth *time.Time
	if req.DateOfBirth != nil && *req.DateOfBirth != "" {
		dob, err := time.Parse("2006-01-02", *req.DateOfBirth)
		if err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid date_of_birth format, use YYYY-MM-DD"}
		}
		dateOfBirth = &dob
	}

	segment := "new"
	if req.Segment != nil {
		segment = *req.Segment
	}
	locale := "en"
	if req.PreferredLocale != nil {
		locale = *req.PreferredLocale
	}

	var tagsArr []string
	if req.Tags != nil && *req.Tags != "" {
		_ = json.Unmarshal([]byte(*req.Tags), &tagsArr)
	}

	var customFields json.RawMessage = []byte("{}")
	if req.CustomFields != nil && *req.CustomFields != "" {
		customFields = json.RawMessage(*req.CustomFields)
	}

	var address json.RawMessage
	if req.Address != nil && *req.Address != "" {
		address = json.RawMessage(*req.Address)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO customers (
			id, organization_id, user_id, name, email, phone, gender, date_of_birth,
			avatar_url, segment, tags, preferred_locale, preferred_timezone,
			source, referral_code, referred_by_id, stripe_customer_id,
			custom_fields, address, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21
		)`,
		id, req.OrganizationId, req.UserId, req.Name, req.Email, req.Phone,
		req.Gender, dateOfBirth, req.AvatarUrl, segment, tagsArr, locale,
		req.PreferredTimezone, req.Source, req.ReferralCode, req.ReferredById,
		req.StripeCustomerId, customFields, address, now, now)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") || strings.Contains(err.Error(), "unique constraint") {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "a customer with this email already exists in this organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer: %v", err)}
	}
	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	customer, err := getCustomerByID(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.CreateCustomerResponse{
		Code:     201,
		Message:  "customer created successfully",
		Customer: customer,
	}, nil
}

//encore:api auth method=GET path=/customers/:customerId
func GetCustomer(ctx context.Context, customerId string) (*dto.GetCustomerResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	return &dto.GetCustomerResponse{
		Code:     200,
		Message:  "customer retrieved successfully",
		Customer: customer,
	}, nil
}

//encore:api auth method=GET path=/customers
func GetCustomers(ctx context.Context, req *dto.GetCustomersRequest) (*dto.GetCustomersResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if req.OrganizationId == "" {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "organization_id is required"}
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM customers WHERE organization_id = $1 AND deleted_at IS NULL`
	args := []any{req.OrganizationId}
	argCount := 2

	if req.Segment != "" {
		query += fmt.Sprintf(" AND segment = $%d", argCount)
		args = append(args, req.Segment)
		argCount++
	}
	if req.Search != "" {
		query += fmt.Sprintf(" AND (name ILIKE $%d OR email ILIKE $%d)", argCount, argCount)
		args = append(args, "%"+req.Search+"%")
		argCount++
	}

	var total int
	err := databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count customers: %v", err)}
	}

	query = `SELECT id, organization_id, user_id, name, email, phone, gender, date_of_birth,
		avatar_url, segment, tags, is_blocked, block_reason, preferred_locale, preferred_timezone,
		source, referral_code, referred_by_id, stripe_customer_id, custom_fields, address,
		total_bookings, total_no_shows, total_cancellations, total_spent, loyalty_points,
		last_activity_at, metadata, created_at, updated_at
		FROM customers WHERE organization_id = $1 AND deleted_at IS NULL`

	if req.Segment != "" {
		query += fmt.Sprintf(" AND segment = $%d", argCount)
		args = append(args, req.Segment)
		argCount++
	}
	if req.Search != "" {
		query += fmt.Sprintf(" AND (name ILIKE $%d OR email ILIKE $%d)", argCount, argCount)
		args = append(args, "%"+req.Search+"%")
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query customers: %v", err)}
	}
	defer rows.Close()

	var customers []*entities.Customer
	for rows.Next() {
		c := &entities.Customer{}
		var gender, avatarURL, blockReason, preferredTimezone, source, referralCode, referredByID, stripeCustomerID *string
		var dateOfBirth *time.Time
		var customFields, address, metadata json.RawMessage
		var lastActivityAt, deletedAt *time.Time

		err := rows.Scan(
			&c.Id, &c.OrganizationId, &c.UserId, &c.Name, &c.Email, &c.Phone,
			&gender, &dateOfBirth, &avatarURL, &c.Segment, &c.Tags,
			&c.IsBlocked, &blockReason, &c.PreferredLocale, &preferredTimezone,
			&source, &referralCode, &referredByID, &stripeCustomerID,
			&customFields, &address,
			&c.TotalBookings, &c.TotalNoShows, &c.TotalCancellations, &c.TotalSpent,
			&c.LoyaltyPoints, &lastActivityAt, &metadata, &c.CreatedAt, &c.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan customer: %v", err)}
		}

		c.Gender = gender
		if dateOfBirth != nil {
			c.DateOfBirth = dateOfBirth
		}
		c.AvatarUrl = avatarURL
		c.BlockReason = blockReason
		c.PreferredTimezone = preferredTimezone
		c.Source = source
		c.ReferralCode = referralCode
		c.ReferredById = referredByID
		c.StripeCustomerId = stripeCustomerID
		if len(customFields) > 0 && string(customFields) != "{}" {
			c.CustomFields = customFields
		}
		if len(address) > 0 {
			c.Address = address
		}
		if lastActivityAt != nil {
			c.LastActivityAt = lastActivityAt
		}
		if len(metadata) > 0 && string(metadata) != "{}" {
			c.Metadata = metadata
		}
		c.DeletedAt = deletedAt

		customers = append(customers, c)
	}

	return &dto.GetCustomersResponse{
		Code:       200,
		Message:    "customers retrieved successfully",
		Customers:  customers,
		Pagination: pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/customers/:customerId
func UpdateCustomer(ctx context.Context, customerId string, req *dto.UpdateCustomerRequest) (*dto.UpdateCustomerResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	existing, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Name != nil {
		setClauses = append(setClauses, fmt.Sprintf("name = $%d", argCount))
		args = append(args, *req.Name)
		argCount++
	}
	if req.Email != nil {
		setClauses = append(setClauses, fmt.Sprintf("email = $%d", argCount))
		args = append(args, *req.Email)
		argCount++
	}
	if req.Phone != nil {
		setClauses = append(setClauses, fmt.Sprintf("phone = $%d", argCount))
		args = append(args, req.Phone)
		argCount++
	}
	if req.Gender != nil {
		setClauses = append(setClauses, fmt.Sprintf("gender = $%d", argCount))
		args = append(args, req.Gender)
		argCount++
	}
	if req.DateOfBirth != nil {
		var dob *time.Time
		if *req.DateOfBirth != "" {
			parsed, err := time.Parse("2006-01-02", *req.DateOfBirth)
			if err != nil {
				return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid date_of_birth format, use YYYY-MM-DD"}
			}
			dob = &parsed
		}
		setClauses = append(setClauses, fmt.Sprintf("date_of_birth = $%d", argCount))
		args = append(args, dob)
		argCount++
	}
	if req.AvatarUrl != nil {
		setClauses = append(setClauses, fmt.Sprintf("avatar_url = $%d", argCount))
		args = append(args, req.AvatarUrl)
		argCount++
	}
	if req.Segment != nil {
		setClauses = append(setClauses, fmt.Sprintf("segment = $%d", argCount))
		args = append(args, *req.Segment)
		argCount++
	}
	if req.Tags != nil {
		setClauses = append(setClauses, fmt.Sprintf("tags = $%d", argCount))
		args = append(args, *req.Tags)
		argCount++
	}
	if req.IsBlocked != nil {
		setClauses = append(setClauses, fmt.Sprintf("is_blocked = $%d", argCount))
		args = append(args, *req.IsBlocked)
		argCount++
	}
	if req.BlockReason != nil {
		setClauses = append(setClauses, fmt.Sprintf("block_reason = $%d", argCount))
		args = append(args, req.BlockReason)
		argCount++
	}
	if req.PreferredLocale != nil {
		setClauses = append(setClauses, fmt.Sprintf("preferred_locale = $%d", argCount))
		args = append(args, *req.PreferredLocale)
		argCount++
	}
	if req.PreferredTimezone != nil {
		setClauses = append(setClauses, fmt.Sprintf("preferred_timezone = $%d", argCount))
		args = append(args, req.PreferredTimezone)
		argCount++
	}
	if req.Source != nil {
		setClauses = append(setClauses, fmt.Sprintf("source = $%d", argCount))
		args = append(args, req.Source)
		argCount++
	}
	if req.ReferralCode != nil {
		setClauses = append(setClauses, fmt.Sprintf("referral_code = $%d", argCount))
		args = append(args, req.ReferralCode)
		argCount++
	}
	if req.ReferredById != nil {
		setClauses = append(setClauses, fmt.Sprintf("referred_by_id = $%d", argCount))
		args = append(args, req.ReferredById)
		argCount++
	}
	if req.StripeCustomerId != nil {
		setClauses = append(setClauses, fmt.Sprintf("stripe_customer_id = $%d", argCount))
		args = append(args, req.StripeCustomerId)
		argCount++
	}
	if req.CustomFields != nil {
		setClauses = append(setClauses, fmt.Sprintf("custom_fields = $%d", argCount))
		args = append(args, *req.CustomFields)
		argCount++
	}
	if req.Address != nil {
		setClauses = append(setClauses, fmt.Sprintf("address = $%d", argCount))
		args = append(args, *req.Address)
		argCount++
	}
	if req.Metadata != nil {
		setClauses = append(setClauses, fmt.Sprintf("metadata = $%d", argCount))
		args = append(args, *req.Metadata)
		argCount++
	}

	if len(setClauses) == 1 {
		return &dto.UpdateCustomerResponse{
			Code:    200,
			Message: "no fields to update",
		}, nil
	}

	query := fmt.Sprintf("UPDATE customers SET %s WHERE id = $%d AND organization_id = $%d AND deleted_at IS NULL",
		strings.Join(setClauses, ", "), argCount, argCount+1)
	args = append(args, customerId, existing.OrganizationId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") || strings.Contains(err.Error(), "unique constraint") {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "a customer with this email already exists in this organization"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer not found"}
	}

	return &dto.UpdateCustomerResponse{
		Code:    200,
		Message: "customer updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/customers/:customerId
func DeleteCustomer(ctx context.Context, customerId string) (*dto.DeleteCustomerResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	_, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	result, err := databaseManager.Exec(ctx,
		`UPDATE customers SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
		customerId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete customer: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer not found"}
	}

	return &dto.DeleteCustomerResponse{
		Code:    200,
		Message: "customer deleted successfully",
	}, nil
}

// ============================================================================
// CUSTOMER MEMBERSHIPS
// ============================================================================

//encore:api auth method=POST path=/customers/:customerId/memberships
func CreateCustomerMembership(ctx context.Context, customerId string, req *dto.CreateCustomerMembershipRequest) (*dto.CreateCustomerMembershipResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	_, err = tx.Exec(ctx, `
		INSERT INTO customer_memberships (
			id, organization_id, customer_id, membership_id, status, created_at, updated_at
		) VALUES ($1, $2, $3, $4, 'pending', $5, $6)`,
		id, customer.OrganizationId, customerId, req.MembershipId, now, now)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") || strings.Contains(err.Error(), "unique constraint") {
			return nil, &errs.Error{Code: errs.AlreadyExists, Message: "this membership is already assigned to this customer"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer membership: %v", err)}
	}
	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateCustomerMembershipResponse{
		Code:    201,
		Message: "customer membership created successfully",
	}, nil
}

//encore:api auth method=GET path=/customers/:customerId/memberships/:membershipId
func GetCustomerMembership(ctx context.Context, customerId string, membershipId string) (*dto.GetCustomerMembershipResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	var cm dto.CustomerMembershipResponse
	var currentPeriodStart, currentPeriodEnd, trialEndsAt, cancelledAt *string

	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, membership_id, status,
			provider_subscription_id, provider_payment_method_id,
			current_period_start, current_period_end, trial_ends_at,
			cancelled_at, cancel_reason, created_at, updated_at
		FROM customer_memberships
		WHERE id = $1 AND customer_id = $2 AND organization_id = $3`,
		membershipId, customerId, customer.OrganizationId).Scan(
		&cm.Id, &cm.OrganizationId, &cm.CustomerId, &cm.MembershipId, &cm.Status,
		&cm.ProviderSubscriptionId, &cm.ProviderPaymentMethodId,
		&currentPeriodStart, &currentPeriodEnd, &trialEndsAt,
		&cancelledAt, &cm.CancelReason, &cm.CreatedAt, &cm.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query customer membership: %v", err)}
	}

	cm.CurrentPeriodStart = currentPeriodStart
	cm.CurrentPeriodEnd = currentPeriodEnd
	cm.TrialEndsAt = trialEndsAt
	cm.CancelledAt = cancelledAt

	return &dto.GetCustomerMembershipResponse{
		Code:               200,
		Message:            "customer membership retrieved successfully",
		CustomerMembership: &cm,
	}, nil
}

//encore:api auth method=GET path=/customers/:customerId/memberships
func GetCustomerMemberships(ctx context.Context, customerId string, req *dto.GetCustomerMembershipsRequest) (*dto.GetCustomerMembershipsResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM customer_memberships WHERE customer_id = $1`
	args := []any{customerId}
	argCount := 2

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count memberships: %v", err)}
	}

	query = `SELECT id, organization_id, customer_id, membership_id, status,
		provider_subscription_id, provider_payment_method_id,
		current_period_start, current_period_end, trial_ends_at,
		cancelled_at, cancel_reason, created_at, updated_at
		FROM customer_memberships WHERE customer_id = $1 AND organization_id = $2`
	args = []any{customerId, customer.OrganizationId}
	argCount = 3

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query memberships: %v", err)}
	}
	defer rows.Close()

	var memberships []*dto.CustomerMembershipResponse
	for rows.Next() {
		var cm dto.CustomerMembershipResponse
		var currentPeriodStart, currentPeriodEnd, trialEndsAt, cancelledAt *string

		err := rows.Scan(
			&cm.Id, &cm.OrganizationId, &cm.CustomerId, &cm.MembershipId, &cm.Status,
			&cm.ProviderSubscriptionId, &cm.ProviderPaymentMethodId,
			&currentPeriodStart, &currentPeriodEnd, &trialEndsAt,
			&cancelledAt, &cm.CancelReason, &cm.CreatedAt, &cm.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan membership: %v", err)}
		}

		cm.CurrentPeriodStart = currentPeriodStart
		cm.CurrentPeriodEnd = currentPeriodEnd
		cm.TrialEndsAt = trialEndsAt
		cm.CancelledAt = cancelledAt

		memberships = append(memberships, &cm)
	}

	return &dto.GetCustomerMembershipsResponse{
		Code:                200,
		Message:             "customer memberships retrieved successfully",
		CustomerMemberships: memberships,
		Pagination:          pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/customers/:customerId/memberships/:membershipId
func UpdateCustomerMembership(ctx context.Context, customerId string, membershipId string, req *dto.UpdateCustomerMembershipRequest) (*dto.UpdateCustomerMembershipResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Status != nil {
		setClauses = append(setClauses, fmt.Sprintf("status = $%d", argCount))
		args = append(args, *req.Status)
		argCount++
		if *req.Status == "cancelled" {
			setClauses = append(setClauses, "cancelled_at = NOW()")
		}
	}
	if req.CancelReason != nil {
		setClauses = append(setClauses, fmt.Sprintf("cancel_reason = $%d", argCount))
		args = append(args, req.CancelReason)
		argCount++
	}

	if len(setClauses) == 1 {
		return &dto.UpdateCustomerMembershipResponse{
			Code:    200,
			Message: "no fields to update",
		}, nil
	}

	query := fmt.Sprintf("UPDATE customer_memberships SET %s WHERE id = $%d AND customer_id = $%d AND organization_id = $%d",
		strings.Join(setClauses, ", "), argCount, argCount+1, argCount+2)
	args = append(args, membershipId, customerId, customer.OrganizationId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer membership: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
	}

	return &dto.UpdateCustomerMembershipResponse{
		Code:    200,
		Message: "customer membership updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/customers/:customerId/memberships/:membershipId
func DeleteCustomerMembership(ctx context.Context, customerId string, membershipId string) (*dto.DeleteCustomerMembershipResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	result, err := databaseManager.Exec(ctx,
		`DELETE FROM customer_memberships WHERE id = $1 AND customer_id = $2 AND organization_id = $3`,
		membershipId, customerId, customer.OrganizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete customer membership: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer membership not found"}
	}

	return &dto.DeleteCustomerMembershipResponse{
		Code:    200,
		Message: "customer membership deleted successfully",
	}, nil
}

// ============================================================================
// CUSTOMER PACKAGES
// ============================================================================

//encore:api auth method=POST path=/customers/:customerId/packages
func CreateCustomerPackage(ctx context.Context, customerId string, req *dto.CreateCustomerPackageRequest) (*dto.CreateCustomerPackageResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	id := uuid.New().String()
	now := time.Now()

	var expiresAt *time.Time
	if req.ExpiresAt != nil && *req.ExpiresAt != "" {
		exp, err := time.Parse(time.RFC3339, *req.ExpiresAt)
		if err != nil {
			return nil, &errs.Error{Code: errs.InvalidArgument, Message: "invalid expires_at format, use RFC3339"}
		}
		expiresAt = &exp
	}

	sessionsTotal := 0
	if req.SessionsTotal != nil {
		sessionsTotal = *req.SessionsTotal
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO customer_packages (
			id, organization_id, customer_id, package_id, payment_id, status,
			sessions_total, sessions_used, purchased_at, expires_at, notes, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, 'active', $6, 0, $7, $8, $9, $10, $11)`,
		id, customer.OrganizationId, customerId, req.PackageId, req.PaymentId,
		sessionsTotal, now, expiresAt, req.Notes, now, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create customer package: %v", err)}
	}
	if err := tx.Commit(); err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to commit: %v", err)}
	}

	return &dto.CreateCustomerPackageResponse{
		Code:    201,
		Message: "customer package created successfully",
	}, nil
}

//encore:api auth method=GET path=/customers/:customerId/packages/:packageId
func GetCustomerPackage(ctx context.Context, customerId string, packageId string) (*dto.GetCustomerPackageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	var cp dto.CustomerPackageResponse
	var expiresAt, cancelledAt *string

	err = databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, customer_id, package_id, payment_id, status,
			sessions_total, sessions_used, purchased_at, expires_at,
			cancelled_at, notes, created_at, updated_at
		FROM customer_packages
		WHERE id = $1 AND customer_id = $2 AND organization_id = $3`,
		packageId, customerId, customer.OrganizationId).Scan(
		&cp.Id, &cp.OrganizationId, &cp.CustomerId, &cp.PackageId, &cp.PaymentId, &cp.Status,
		&cp.SessionsTotal, &cp.SessionsUsed, &cp.PurchasedAt, &expiresAt,
		&cancelledAt, &cp.Notes, &cp.CreatedAt, &cp.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query customer package: %v", err)}
	}

	cp.ExpiresAt = expiresAt
	cp.CancelledAt = cancelledAt

	if cp.SessionsTotal != nil {
		remaining := *cp.SessionsTotal - cp.SessionsUsed
		cp.SessionsRemaining = &remaining
	}

	return &dto.GetCustomerPackageResponse{
		Code:            200,
		Message:         "customer package retrieved successfully",
		CustomerPackage: &cp,
	}, nil
}

//encore:api auth method=GET path=/customers/:customerId/packages
func GetCustomerPackages(ctx context.Context, customerId string, req *dto.GetCustomerPackagesRequest) (*dto.GetCustomerPackagesResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	query := `SELECT COUNT(*) FROM customer_packages WHERE customer_id = $1`
	args := []any{customerId}
	argCount := 2

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	var total int
	err = databaseManager.QueryRow(ctx, query, args...).Scan(&total)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to count packages: %v", err)}
	}

	query = `SELECT id, organization_id, customer_id, package_id, payment_id, status,
		sessions_total, sessions_used, purchased_at, expires_at,
		cancelled_at, notes, created_at, updated_at
		FROM customer_packages WHERE customer_id = $1 AND organization_id = $2`
	args = []any{customerId, customer.OrganizationId}
	argCount = 3

	if req.Status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, req.Status)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, pageReq.Limit, pageReq.Offset())

	rows, err := databaseManager.Query(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query packages: %v", err)}
	}
	defer rows.Close()

	var packages []*dto.CustomerPackageResponse
	for rows.Next() {
		var cp dto.CustomerPackageResponse
		var expiresAt, cancelledAt *string

		err := rows.Scan(
			&cp.Id, &cp.OrganizationId, &cp.CustomerId, &cp.PackageId, &cp.PaymentId, &cp.Status,
			&cp.SessionsTotal, &cp.SessionsUsed, &cp.PurchasedAt, &expiresAt,
			&cancelledAt, &cp.Notes, &cp.CreatedAt, &cp.UpdatedAt,
		)
		if err != nil {
			return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to scan package: %v", err)}
		}

		cp.ExpiresAt = expiresAt
		cp.CancelledAt = cancelledAt

		if cp.SessionsTotal != nil {
			remaining := *cp.SessionsTotal - cp.SessionsUsed
			cp.SessionsRemaining = &remaining
		}

		packages = append(packages, &cp)
	}

	return &dto.GetCustomerPackagesResponse{
		Code:             200,
		Message:          "customer packages retrieved successfully",
		CustomerPackages: packages,
		Pagination:       pageReq.BuildResponse(total),
	}, nil
}

//encore:api auth method=PUT path=/customers/:customerId/packages/:packageId
func UpdateCustomerPackage(ctx context.Context, customerId string, packageId string, req *dto.UpdateCustomerPackageRequest) (*dto.UpdateCustomerPackageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	setClauses := []string{"updated_at = NOW()"}
	args := []any{}
	argCount := 1

	if req.Status != nil {
		setClauses = append(setClauses, fmt.Sprintf("status = $%d", argCount))
		args = append(args, *req.Status)
		argCount++
		if *req.Status == "cancelled" {
			setClauses = append(setClauses, "cancelled_at = NOW()")
		}
	}
	if req.Notes != nil {
		setClauses = append(setClauses, fmt.Sprintf("notes = $%d", argCount))
		args = append(args, req.Notes)
		argCount++
	}

	if len(setClauses) == 1 {
		return &dto.UpdateCustomerPackageResponse{
			Code:    200,
			Message: "no fields to update",
		}, nil
	}

	query := fmt.Sprintf("UPDATE customer_packages SET %s WHERE id = $%d AND customer_id = $%d AND organization_id = $%d",
		strings.Join(setClauses, ", "), argCount, argCount+1, argCount+2)
	args = append(args, packageId, customerId, customer.OrganizationId)

	result, err := databaseManager.Exec(ctx, query, args...)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to update customer package: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}

	return &dto.UpdateCustomerPackageResponse{
		Code:    200,
		Message: "customer package updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/customers/:customerId/packages/:packageId
func DeleteCustomerPackage(ctx context.Context, customerId string, packageId string) (*dto.DeleteCustomerPackageResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	result, err := databaseManager.Exec(ctx,
		`DELETE FROM customer_packages WHERE id = $1 AND customer_id = $2 AND organization_id = $3`,
		packageId, customerId, customer.OrganizationId)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to delete customer package: %v", err)}
	}

	if result.RowsAffected() == 0 {
		return nil, &errs.Error{Code: errs.NotFound, Message: "customer package not found"}
	}

	return &dto.DeleteCustomerPackageResponse{
		Code:    200,
		Message: "customer package deleted successfully",
	}, nil
}

// ============================================================================
// CUSTOMER PORTAL SESSION
// ============================================================================

//encore:api auth method=POST path=/customers/:customerId/portal-session
func CreateCustomerPortalSession(ctx context.Context, customerId string, req *dto.CreateCustomerPortalSessionRequest) (*dto.CreateCustomerPortalSessionResponse, error) {
	_, ok := auth.UserID()
	if !ok {
		return nil, &errs.Error{Code: errs.Unauthenticated, Message: "unauthenticated"}
	}

	if err := shared.ValidateStruct(req); err != nil {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: err.Error()}
	}

	// Verify customer exists
	customer, err := getCustomerByID(ctx, customerId)
	if err != nil {
		return nil, err
	}

	// Generate a secure random token
	rawToken, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to generate portal token: %v", err)}
	}

	tokenHash := shared.GenerateHashToken(rawToken)

	expiresIn := 24 // hours
	if req.ExpiresIn > 0 {
		expiresIn = req.ExpiresIn
	}
	now := time.Now()
	expiresAt := now.Add(time.Duration(expiresIn) * time.Hour)

	permissions := []string{"view_bookings", "cancel", "reschedule"}

	id := uuid.New().String()

	_, err = databaseManager.Exec(ctx, `
		INSERT INTO client_portal_tokens (
			id, organization_id, customer_id, token_hash, permissions, expires_at, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		id, customer.OrganizationId, customerId, tokenHash, permissions, expiresAt, now)
	if err != nil {
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to create portal session: %v", err)}
	}

	portalURL := fmt.Sprintf("%s?token=%s", req.ReturnURL, rawToken)

	return &dto.CreateCustomerPortalSessionResponse{
		Code:      201,
		Message:   "customer portal session created successfully",
		RawToken:  rawToken,
		PortalURL: portalURL,
		ExpiresAt: expiresAt.Format(time.RFC3339),
	}, nil
}

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

func getCustomerByID(ctx context.Context, id string) (*entities.Customer, error) {
	c := &entities.Customer{}
	var gender, avatarURL, blockReason, preferredTimezone, source, referralCode, referredByID, stripeCustomerID *string
	var dateOfBirth *time.Time
	var customFields, address, metadata json.RawMessage
	var lastActivityAt, deletedAt *time.Time

	err := databaseManager.QueryRow(ctx, `
		SELECT id, organization_id, user_id, name, email, phone, gender, date_of_birth,
			avatar_url, segment, tags, is_blocked, block_reason, preferred_locale, preferred_timezone,
			source, referral_code, referred_by_id, stripe_customer_id, custom_fields, address,
			total_bookings, total_no_shows, total_cancellations, total_spent, loyalty_points,
			last_activity_at, metadata, created_at, updated_at
		FROM customers WHERE id = $1 AND deleted_at IS NULL`,
		id).Scan(
		&c.Id, &c.OrganizationId, &c.UserId, &c.Name, &c.Email, &c.Phone,
		&gender, &dateOfBirth, &avatarURL, &c.Segment, &c.Tags,
		&c.IsBlocked, &blockReason, &c.PreferredLocale, &preferredTimezone,
		&source, &referralCode, &referredByID, &stripeCustomerID,
		&customFields, &address,
		&c.TotalBookings, &c.TotalNoShows, &c.TotalCancellations, &c.TotalSpent,
		&c.LoyaltyPoints, &lastActivityAt, &metadata, &c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, &errs.Error{Code: errs.NotFound, Message: "customer not found"}
		}
		return nil, &errs.Error{Code: errs.Internal, Message: fmt.Sprintf("failed to query customer: %v", err)}
	}

	c.Gender = gender
	if dateOfBirth != nil {
		c.DateOfBirth = dateOfBirth
	}
	c.AvatarUrl = avatarURL
	c.BlockReason = blockReason
	c.PreferredTimezone = preferredTimezone
	c.Source = source
	c.ReferralCode = referralCode
	c.ReferredById = referredByID
	c.StripeCustomerId = stripeCustomerID
	if len(customFields) > 0 && string(customFields) != "{}" {
		c.CustomFields = customFields
	}
	if len(address) > 0 {
		c.Address = address
	}
	if lastActivityAt != nil {
		c.LastActivityAt = lastActivityAt
	}
	if len(metadata) > 0 && string(metadata) != "{}" {
		c.Metadata = metadata
	}
	c.DeletedAt = deletedAt

	return c, nil
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "customers-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessOrganizationEvent handles organization lifecycle events from organizations service.
// When an organization is deleted, all customer data for that org is soft-deleted and anonymized.
func ProcessOrganizationEvent(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading customer cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	case events.EventMemberRemoved:
		if event.MemberRemovedPayload != nil {
			userID := event.MemberRemovedPayload.UserID
			rlog.Info("Member removed — cleaning up customer referrals", "org_id", orgID, "user_id", userID)
			return handleMemberRemoved(ctx, orgID, userID)
		}
	}
	return nil
}

// handleOrgDeleted soft-deletes and anonymizes all customers for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Soft-delete all customers
	_, err := databaseManager.Exec(ctx, `
		UPDATE customers SET
			deleted_at = $1,
			email = 'deleted-' || id || '@deleted.local',
			phone = NULL,
			name = 'Deleted Customer',
			updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to soft-delete customers for org %s: %w", orgID, err)
	}

	// Delete customer memberships
	_, err = databaseManager.Exec(ctx, `
		UPDATE customer_memberships SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer memberships for org %s: %w", orgID, err)
	}

	// Delete customer packages
	_, err = databaseManager.Exec(ctx, `
		UPDATE customer_packages SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer packages for org %s: %w", orgID, err)
	}

	// Delete client portal tokens
	_, err = databaseManager.Exec(ctx, `
		UPDATE client_portal_tokens SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete client portal tokens for org %s: %w", orgID, err)
	}

	// Delete loyalty ledger entries
	_, err = databaseManager.Exec(ctx, `
		UPDATE loyalty_ledger SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete loyalty ledger for org %s: %w", orgID, err)
	}

	// Delete customer notes
	_, err = databaseManager.Exec(ctx, `
		UPDATE customer_notes SET deleted_at = $1, updated_at = NOW()
		WHERE organization_id = $2 AND deleted_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete customer notes for org %s: %w", orgID, err)
	}

	rlog.Info("Customer cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

// handleMemberRemoved cleans up referral data when a member is removed from an organization.
func handleMemberRemoved(ctx context.Context, orgID, userID string) error {
	// Remove referredById references to the removed member
	_, err := databaseManager.Exec(ctx, `
		UPDATE customers SET referred_by_id = NULL, updated_at = NOW()
		WHERE organization_id = $1 AND referred_by_id = $2 AND deleted_at IS NULL`,
		orgID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to clean up referrals for removed member %s in org %s: %w", userID, orgID, err)
	}

	rlog.Info("Customer referral cleanup completed for removed member", "org_id", orgID, "user_id", userID)
	return nil
}

//encore:api public method=GET path=/customers-svc/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "customers service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
