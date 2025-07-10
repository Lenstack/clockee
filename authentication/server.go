package authentication

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"encore.app/authentication/dto"
	"encore.app/authentication/entities"
	"encore.app/authentication/utils"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/objects"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/pquerna/otp/totp"
	"github.com/stripe/stripe-go/v82"
	"github.com/stripe/stripe-go/v82/invoice"
	"github.com/stripe/stripe-go/webhook"
)

// Load secrets
var secrets struct {
	SecretKey           string
	StripeSecretKey     string
	StripeWebhookSecret string
}

// Database and cache initialization.
var (
	databaseManager = sqldb.NewDatabase("clockee", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("clockee", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	storageManager  = objects.NewBucket("clockee", objects.BucketConfig{Versioned: false})
)

// Sessions cache
var Sessions = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "sessions/:key",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

// Blacklist cache
var Blacklist = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "blacklist/:key",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

// PlanList is a container for a list of plans
type PlanList struct {
	Plans []*entities.Plan
}

// Plans cache
var Plans = cache.NewStructKeyspace[string, PlanList](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "plans/all_plans",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

// WebhookEvents cache
var WebhookEvents = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "webhook_events/:key",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

// WebhookIdempotence
func ensureWebhookIdempotence(ctx context.Context, eventID string) error {
	if _, err := WebhookEvents.Get(ctx, eventID); err == nil {
		return errors.New("webhook event already processed")
	}
	return WebhookEvents.Set(ctx, eventID, "processed")
}

// Stripe client initialization.
var stripeClient = stripe.NewClient(secrets.StripeSecretKey)

//encore:authhandler
func AuthenticationHandler(ctx context.Context, access_token string) (auth.UID, error) {
	// Validate the JWT token using the utils package
	payload, err := utils.ValidateJWT(access_token, secrets.SecretKey)
	if err != nil {
		return "", err
	}

	// Validate the JWT token type
	if payload.Type != utils.AccessToken {
		return "", errors.New("invalid token type")
	}

	// Check if token is blacklisted
	if _, err := Blacklist.Get(ctx, access_token); err == nil {
		return "", errors.New("token is blacklisted")
	}

	// Return the UserID as the auth.UID
	return auth.UID(payload.UserId), nil
}

//encore:api public method=POST path=/sign_up
func SignUp(ctx context.Context, req *dto.SignUpRequest) (*dto.SignUpResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check if email already exists
	var count int
	err = tx.QueryRow(ctx, "SELECT COUNT(*) FROM users WHERE email = $1", req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check email: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("email already exists")
	}

	// Hash password
	hashedPassword, err := utils.HashPassword(req.Password)
	if err != nil {
		return nil, errors.New("failed to hash password: " + err.Error())
	}

	// Insert user
	userID := uuid.New().String()
	user := &entities.User{
		Id:            userID,
		Name:          req.Name,
		Email:         req.Email,
		EmailVerified: false,
		CreatedAt:     utils.Ptr(time.Now()),
		UpdatedAt:     utils.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		user.Id, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create user: " + err.Error())
	}

	// Insert account
	accountID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO accounts (id, account_id, provider_id, user_id, password, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		accountID, accountID, "email", userID, hashedPassword, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create account: " + err.Error())
	}

	// Insert email verification token
	verificationId := uuid.New().String()
	verificationToken, _ := utils.GenerateRandomToken(32)
	_, err = tx.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationId, req.Email, verificationToken, time.Now().Add(24*time.Hour), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create email verification token: " + err.Error())
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.SignUpResponse{
		Code:    201,
		Message: "sign up has been successful",
	}, nil
}

//encore:api public method=POST path=/sign_in
func SignIn(ctx context.Context, req *dto.SignInRequest) (*dto.SignInResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Find user by email
	var user entities.User
	var account entities.Account
	err := databaseManager.QueryRow(ctx, `
		SELECT u.id, u.name, u.email, u.email_verified, a.password
		FROM users u
		JOIN accounts a ON u.id = a.user_id
		WHERE u.email = $1 AND a.provider_id = 'email'`,
		req.Email).Scan(&user.Id, &user.Name, &user.Email, &user.EmailVerified, &account.Password)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid email or password")
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	// Verify password
	if err = utils.ComparePassword(*account.Password, req.Password); err != nil {
		return nil, errors.New("invalid email or password")
	}

	// Check if user is banned
	if user.Banned != nil && *user.Banned {
		return nil, errors.New("user is banned")
	}

	// Check if email is verified
	if !user.EmailVerified {
		return nil, errors.New("email is not verified")
	}

	// Generate tokens
	accessToken, err := utils.GenerateJWT(user.Id, secrets.SecretKey, utils.AccessToken, 15*time.Minute)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := utils.GenerateJWT(user.Id, secrets.SecretKey, utils.RefreshToken, 30*24*time.Hour)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}

	// Store session in cache
	sessionID := uuid.New().String()
	session := &entities.Session{
		Id:                    sessionID,
		UserId:                user.Id,
		AccessToken:           accessToken,
		RefreshToken:          refreshToken,
		AccessTokenExpiresAt:  utils.Ptr(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: utils.Ptr(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             utils.Ptr(time.Now()),
		UpdatedAt:             utils.Ptr(time.Now()),
	}
	err = Sessions.Set(ctx, sessionID, session.UserId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	// Insert session in database
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO sessions (id, user_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		session.Id, session.UserId, session.AccessToken, session.RefreshToken, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}
	return &dto.SignInResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(15 * time.Minute).Unix(),
	}, nil
}

//encore:api auth method=POST path=/sign_out
func SignOut(ctx context.Context, req *dto.SignOutRequest) (*dto.SignOutResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// UserId to string
	userIDStr := string(userID)

	// Blacklist tokens
	err := Blacklist.Set(ctx, req.AccessToken, userIDStr)
	if err != nil {
		return nil, errors.New("failed to blacklist access token: " + err.Error())
	}
	err = Blacklist.Set(ctx, req.RefreshToken, userIDStr)
	if err != nil {
		return nil, errors.New("failed to blacklist refresh token: " + err.Error())
	}

	// Delete session from database
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM sessions WHERE access_token = $1 OR refresh_token = $2`,
		req.AccessToken, req.RefreshToken)
	if err != nil {
		return nil, errors.New("failed to delete session: " + err.Error())
	}
	return &dto.SignOutResponse{
		Code:    200,
		Message: "sign out has been successful",
	}, nil
}

//encore:api auth method=POST path=/me
func Me(ctx context.Context) (*dto.MeResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized: no valid authentication token provided")
	}
	userIDStr := string(userID)

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	// Fetch user and session in a single query
	var user entities.User
	var session entities.Session
	err = tx.QueryRow(ctx, `
        SELECT 
            u.id, u.name, u.email, u.email_verified, u.image, u.role, 
            u.banned, u.ban_reason, u.ban_expires, u.two_factor_enabled, 
            u.stripe_customer_id, u.created_at, u.updated_at,
            s.id, s.user_id, s.access_token, s.refresh_token, s.ip_address, 
            s.user_agent, s.impersonated_by, s.active_organization_id, 
            s.access_token_expires_at, s.refresh_token_expires_at, s.created_at, s.updated_at
        FROM users u
        LEFT JOIN sessions s ON u.id = s.user_id
        WHERE u.id = $1
        ORDER BY s.created_at DESC
        LIMIT 1`, userIDStr).Scan(
		&user.Id, &user.Name, &user.Email, &user.EmailVerified, &user.Image, &user.Role,
		&user.Banned, &user.BanReason, &user.BanExpires, &user.TwoFactorEnabled,
		&user.StripeCustomerId, &user.CreatedAt, &user.UpdatedAt,
		&session.Id, &session.UserId, &session.AccessToken, &session.RefreshToken,
		&session.IpAddress, &session.UserAgent, &session.ImpersonatedBy,
		&session.ActiveOrganizationId, &session.AccessTokenExpiresAt,
		&session.RefreshTokenExpiresAt, &session.CreatedAt, &session.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user or session not found")
		}
		return nil, fmt.Errorf("failed to fetch user and session: %w", err)
	}

	// Check if user is banned
	if user.Banned != nil && *user.Banned {
		banReason := "no reason provided"
		if user.BanReason != nil {
			banReason = *user.BanReason
		}
		return nil, fmt.Errorf("user is banned: %s", banReason)
	}

	// Check session expiration
	if session.AccessTokenExpiresAt.Before(time.Now()) {
		return nil, errors.New("session has expired")
	}

	// Fetch subscription if active organization exists
	var subscription *entities.Subscription
	if session.ActiveOrganizationId != nil {
		subscription = &entities.Subscription{}
		err = tx.QueryRow(ctx, `
            SELECT id, organization_id, plan_id, reference_id, stripe_customer_id, 
                   stripe_subscription_id, status, period_start, period_end, 
                   cancel_at_period_end, seats, created_at, updated_at
            FROM subscriptions 
            WHERE organization_id = $1 
            ORDER BY created_at DESC 
            LIMIT 1`, *session.ActiveOrganizationId).Scan(
			&subscription.Id, &subscription.OrganizationId, &subscription.PlanId,
			&subscription.ReferenceId, &subscription.StripeCustomerId,
			&subscription.StripeSubscriptionId, &subscription.Status,
			&subscription.PeriodStart, &subscription.PeriodEnd,
			&subscription.CancelAtPeriodEnd, &subscription.Seats,
			&subscription.CreatedAt, &subscription.UpdatedAt,
		)
		if err != nil {
			if err != sqldb.ErrNoRows {
				return nil, fmt.Errorf("failed to fetch subscription: %w", err)
			}
			// No subscription found; set to nil
			subscription = nil
		}
	}

	// Update cache with sessionID as key
	if session.Id != "" {
		err = Sessions.Set(ctx, session.Id, userIDStr)
		if err != nil {
			rlog.Error("failed to cache session", "session_id", session.Id, "error", err)
		}
	}

	// Log session and subscription details
	rlog.Info("fetched user data", "user_id", userIDStr, "session_id", session.Id)
	if subscription != nil {
		rlog.Info("fetched subscription", "subscription_id", subscription.Id)
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return &dto.MeResponse{
		Code:         200,
		Message:      "user data retrieved successfully",
		User:         &user,
		Session:      &session,
		Subscription: subscription,
	}, nil
}

//encore:api auth method=POST path=/refresh_token
func RefreshToken(ctx context.Context, req *dto.RefreshTokenRequest) (*dto.RefreshTokenResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	// Validate refresh token
	payload, err := utils.ValidateJWT(req.RefreshToken, secrets.SecretKey)
	if err != nil {
		return nil, errors.New("invalid refresh token: " + err.Error())
	}
	if payload.Type != utils.RefreshToken {
		return nil, errors.New("invalid token type")
	}

	// Check if token is blacklisted
	if _, err = Blacklist.Get(ctx, req.RefreshToken); err == nil {
		return nil, errors.New("refresh token is blacklisted")
	}

	// Verify session exists
	var session entities.Session
	err = databaseManager.QueryRow(ctx, `
		SELECT id, user_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at
		FROM sessions WHERE refresh_token = $1`, req.RefreshToken).Scan(
		&session.Id, &session.UserId, &session.AccessToken, &session.RefreshToken,
		&session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid refresh token")
		}
		return nil, errors.New("failed to fetch session: " + err.Error())
	}

	// Generate new tokens
	accessToken, err := utils.GenerateJWT(session.UserId, secrets.SecretKey, utils.AccessToken, 15*time.Minute)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	newRefreshToken, err := utils.GenerateJWT(session.UserId, secrets.SecretKey, utils.RefreshToken, 30*24*time.Hour)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}

	// Update session in database
	_, err = databaseManager.Exec(ctx, `
		UPDATE sessions SET access_token = $1, refresh_token = $2, access_token_expires_at = $3, refresh_token_expires_at = $4, updated_at = $5
		WHERE id = $6`,
		accessToken, newRefreshToken, time.Now().Add(15*time.Minute), time.Now().Add(30*24*time.Hour), time.Now(), session.Id)
	if err != nil {
		return nil, errors.New("failed to update session: " + err.Error())
	}

	// Update cache
	err = Sessions.Set(ctx, session.Id, session.UserId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	return &dto.RefreshTokenResponse{
		AccessToken:  accessToken,
		RefreshToken: newRefreshToken,
		ExpiresAt:    time.Now().Add(15 * time.Minute).Unix(),
	}, nil
}

//encore:api public method=POST path=/forget-password
func ForgetPassword(ctx context.Context, req *dto.ForgetPasswordRequest) (*dto.ForgetPasswordResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify user exists
	var userID string
	err := databaseManager.QueryRow(ctx, `
		SELECT id FROM users WHERE email = $1`, req.Email).Scan(&userID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			// Return success to avoid leaking user existence
			return &dto.ForgetPasswordResponse{
				Code:    200,
				Message: "reset password link sent successfully",
			}, nil
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	// Verify user has a password-based account
	var count int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM accounts WHERE user_id = $1 AND provider_id = $2`,
		userID, "email").Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check account: " + err.Error())
	}
	if count == 0 {
		// Return success to avoid leaking account details
		return &dto.ForgetPasswordResponse{
			Code:    200,
			Message: "reset password link sent successfully",
		}, nil
	}

	// Generate reset token
	token, err := utils.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate reset token: " + err.Error())
	}

	// Insert reset token into verifications
	verificationID := uuid.New().String()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	// TODO: Send reset password email (out of scope, simulate with log)
	// log.Printf("Reset password link sent to %s: %s", req.Email, token)
	rlog.Info("Reset password link sent to %s: %s", req.Email, token)

	return &dto.ForgetPasswordResponse{
		Code:    200,
		Message: "reset password link sent successfully",
	}, nil
}

//encore:api public method=POST path=/reset-password
func ResetPassword(ctx context.Context, req *dto.ResetPasswordRequest) (*dto.ResetPasswordResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify reset token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, value, expires_at
		FROM verifications WHERE value = $1`, req.Token).Scan(
		&verification.Id, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid reset token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	// Check expiration
	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("reset token has expired")
	}

	// Find user by email
	var userID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM users WHERE email = $1`, verification.Identifier).Scan(&userID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user not found")
		}
		return nil, errors.New("failed to fetch user: " + err.Error())
	}

	// Verify user has a email-based account
	var accountID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM accounts WHERE user_id = $1 AND provider_id = $2`,
		userID, "email").Scan(&accountID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no email-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	// Hash new password
	hashedPassword, err := utils.HashPassword(req.Password)
	if err != nil {
		return nil, errors.New("failed to hash password: " + err.Error())
	}

	// Update password
	_, err = tx.Exec(ctx, `
		UPDATE accounts SET password = $1, updated_at = $2 WHERE id = $3`,
		hashedPassword, time.Now(), accountID)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	// Delete verification token
	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.ResetPasswordResponse{
		Code:    200,
		Message: "password reset successfully",
	}, nil
}

//encore:api auth method=POST path=/change-password
func ChangePassword(ctx context.Context, req *dto.ChangePasswordRequest) (*dto.ChangePasswordResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Find email-based account
	var account entities.Account
	err = tx.QueryRow(ctx, `
		SELECT id, user_id, provider_id, password
		FROM accounts WHERE user_id = $1 AND provider_id = $2`,
		userID, "email").Scan(&account.Id, &account.UserId, &account.ProviderId, &account.Password)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no password-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	// Verify current password
	if err = utils.ComparePassword(*account.Password, req.CurrentPassword); err != nil {
		return nil, errors.New("current password is incorrect")
	}

	// Hash new password
	hashedPassword, err := utils.HashPassword(req.NewPassword)
	if err != nil {
		return nil, errors.New("failed to hash new password: " + err.Error())
	}

	// Update password
	_, err = tx.Exec(ctx, `
		UPDATE accounts SET password = $1, updated_at = $2 WHERE id = $3`,
		hashedPassword, time.Now(), account.Id)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.ChangePasswordResponse{
		Code:    200,
		Message: "password changed successfully",
	}, nil
}

//encore:api public method=POST path=/sign_in/magic-link
func SignInMagicLink(ctx context.Context, req *dto.SignInMagicLinkRequest) (*dto.SignInMagicLinkResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Generate verification token
	token, err := utils.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate verification token: " + err.Error())
	}

	// Insert verification token
	verificationID := uuid.New().String()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	// TODO: Send magic link email (out of scope, simulate with log)
	// log.Printf("Magic link sent to %s: %s", req.Email, token)
	rlog.Info("Magic link sent to %s: %s", req.Email, token)

	return &dto.SignInMagicLinkResponse{
		Code:    200,
		Message: "magic link has been sent",
	}, nil
}

//encore:api public method=POST path=/magic-link/verify
func MagicLinkVerify(ctx context.Context, req *dto.MagicLinkVerifyRequest) (*dto.MagicLinkVerifyResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, value, expires_at
		FROM verifications WHERE value = $1`, req.Token).Scan(
		&verification.Id, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid verification token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	// Check expiration
	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	// Check if user exists
	var user entities.User
	err = tx.QueryRow(ctx, `
		SELECT id, name, email, email_verified, image, role, banned, ban_reason, ban_expires, two_factor_enabled, stripe_customer_id, created_at, updated_at
		FROM users WHERE email = $1`, verification.Identifier).Scan(
		&user.Id, &user.Name, &user.Email, &user.EmailVerified, &user.Image, &user.Role,
		&user.Banned, &user.BanReason, &user.BanExpires, &user.TwoFactorEnabled, &user.StripeCustomerId, &user.CreatedAt, &user.UpdatedAt)
	if err != nil {

		// Create new user
		userID := uuid.New().String()
		user = entities.User{
			Id:            userID,
			Email:         verification.Identifier,
			EmailVerified: true, // Verified by magic link
			CreatedAt:     utils.Ptr(time.Now()),
			UpdatedAt:     utils.Ptr(time.Now()),
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)`,
			user.Id, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to create user: " + err.Error())
		}

		// Create account (no password for magic link)
		accountID := uuid.New().String()
		account := entities.Account{
			Id:         accountID,
			AccountId:  accountID,
			ProviderId: "magic_link",
			UserId:     userID,
			CreatedAt:  utils.Ptr(time.Now()),
			UpdatedAt:  utils.Ptr(time.Now()),
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO accounts (id, account_id, provider_id, user_id, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)`,
			account.Id, account.AccountId, account.ProviderId, account.UserId, account.CreatedAt, account.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to create account: " + err.Error())
		}
	}

	// Check if user is banned
	if user.Banned != nil && *user.Banned {
		return nil, errors.New("user is banned")
	}

	// Delete verification token to prevent reuse
	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	// Generate tokens
	accessToken, err := utils.GenerateJWT(user.Id, secrets.SecretKey, utils.AccessToken, 15*time.Minute)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := utils.GenerateJWT(user.Id, secrets.SecretKey, utils.RefreshToken, 30*24*time.Hour)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}

	// Store session
	sessionID := uuid.New().String()
	session := &entities.Session{
		Id:                    sessionID,
		UserId:                user.Id,
		AccessToken:           accessToken,
		RefreshToken:          refreshToken,
		AccessTokenExpiresAt:  utils.Ptr(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: utils.Ptr(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             utils.Ptr(time.Now()),
		UpdatedAt:             utils.Ptr(time.Now()),
	}
	err = Sessions.Set(ctx, sessionID, session.UserId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO sessions (id, user_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		session.Id, session.UserId, session.AccessToken, session.RefreshToken,
		session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.MagicLinkVerifyResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(15 * time.Minute).Unix(),
	}, nil
}

//encore:api public method=POST path=/sign_in/social
func SignInSocial(ctx context.Context, req *dto.SignInSocialRequest) (*dto.SignInSocialResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=GET path=/organizations
func GetOrganizations(ctx context.Context) (*dto.GetOrganizationsResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Fetch organizations from members
	rows, err := databaseManager.Query(ctx, `
		SELECT o.id, o.name, o.slug, o.image, o.metadata, o.created_at, o.updated_at
		FROM organizations o
		JOIN members m ON o.id = m.organization_id
		WHERE m.user_id = $1`, userID)
	if err != nil {
		return nil, errors.New("failed to fetch organizations: " + err.Error())
	}
	defer rows.Close()

	organizations := []*entities.Organization{}
	for rows.Next() {
		var org entities.Organization
		err := rows.Scan(&org.Id, &org.Name, &org.Slug, &org.Image, &org.Metadata, &org.CreatedAt, &org.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan organization: " + err.Error())
		}
		organizations = append(organizations, &org)
	}
	return &dto.GetOrganizationsResponse{
		Code:          200,
		Message:       "organizations has been retrieved",
		Organizations: organizations,
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId
func GetOrganization(ctx context.Context, organizationId string) (*dto.GetOrganizationResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify membership
	var count int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Fetch organization
	var org entities.Organization
	err = databaseManager.QueryRow(ctx, `
		SELECT id, name, slug, image, metadata, created_at, updated_at
		FROM organizations WHERE id = $1`, organizationId).Scan(
		&org.Id, &org.Name, &org.Slug, &org.Image, &org.Metadata, &org.CreatedAt, &org.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("organization not found")
		}
		return nil, errors.New("failed to fetch organization: " + err.Error())
	}

	return &dto.GetOrganizationResponse{Organization: &org}, nil
}

//encore:api auth method=POST path=/organizations
func CreateOrganization(ctx context.Context, req *dto.CreateOrganizationRequest) (*dto.CreateOrganizationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check if slug exists
	var count int
	err = tx.QueryRow(ctx, "SELECT COUNT(*) FROM organizations WHERE slug = $1", req.Slug).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check slug: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("slug already exists")
	}

	// Insert organization
	orgID := uuid.New().String()
	org := &entities.Organization{
		Id:        orgID,
		Name:      req.Name,
		Slug:      req.Slug,
		CreatedAt: utils.Ptr(time.Now()),
		UpdatedAt: utils.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO organizations (id, name, slug, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5)`,
		org.Id, org.Name, org.Slug, org.CreatedAt, org.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create organization: " + err.Error())
	}

	// Insert member
	memberID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO members (id, organization_id, user_id, role, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		memberID, orgID, userID, "owner", time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateOrganizationResponse{
		Code:    201,
		Message: "organization has been created successfully",
	}, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId
func UpdateOrganization(ctx context.Context, organizationId string, req *dto.UpdateOrganizationRequest) (*dto.UpdateOrganizationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" {
		return nil, errors.New("only admins can update organizations")
	}

	// Check if slug is unique (if provided)
	if req.Slug != "" {
		var count int
		err = tx.QueryRow(ctx, `
			SELECT COUNT(*) FROM organizations WHERE slug = $1 AND id != $2`,
			req.Slug, organizationId).Scan(&count)
		if err != nil {
			return nil, errors.New("failed to check slug: " + err.Error())
		}
		if count > 0 {
			return nil, errors.New("slug already exists")
		}
	}

	// Update organization
	org := &entities.Organization{
		Id:        organizationId,
		Name:      req.Name,
		Slug:      req.Slug,
		Image:     req.Image,
		Metadata:  req.Metadata,
		UpdatedAt: utils.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
		UPDATE organizations SET name = $1, slug = $2, image = $3, metadata = $4, updated_at = $5
		WHERE id = $6`,
		org.Name, org.Slug, org.Image, org.Metadata, org.UpdatedAt, org.Id)
	if err != nil {
		return nil, errors.New("failed to update organization: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.UpdateOrganizationResponse{
		Code:    200,
		Message: "organization has been updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId
func DeleteOrganization(ctx context.Context, organizationId string) (*dto.DeleteOrganizationResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" {
		return nil, errors.New("only admins can delete organizations")
	}

	// Delete organization (cascades to members and invitations)
	_, err = tx.Exec(ctx, `DELETE FROM organizations WHERE id = $1`, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete organization: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DeleteOrganizationResponse{
		Code:    200,
		Message: "organization has been deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invitations
func GetInvitations(ctx context.Context, organizationId string) (*dto.GetInvitationsResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify user is admin
	var role string
	err := databaseManager.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" {
		return nil, errors.New("only admins can view invitations")
	}

	// Fetch invitations
	rows, err := databaseManager.Query(ctx, `
		SELECT id, organization_id, inviter_id, email, role, status, expires_at, created_at, updated_at
		FROM invitations WHERE organization_id = $1`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch invitations: " + err.Error())
	}
	defer rows.Close()

	invitations := []*entities.Invitation{}
	for rows.Next() {
		var inv entities.Invitation
		err := rows.Scan(&inv.Id, &inv.OrganizationId, &inv.InviterId, &inv.Email, &inv.Role,
			&inv.Status, &inv.ExpiresAt, &inv.CreatedAt, &inv.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan invitation: " + err.Error())
		}
		invitations = append(invitations, &inv)
	}

	return &dto.GetInvitationsResponse{Invitations: invitations}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/invitations
func CreateInvitation(ctx context.Context, organizationId string, req *dto.CreateInvitationRequest) (*dto.CreateInvitationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin of organization
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can create invitations")
	}

	// Check if email is already a member
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members m
		JOIN users u ON m.user_id = u.id
		WHERE m.organization_id = $1 AND u.email = $2`,
		organizationId, req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check membership: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("user is already a member")
	}

	// Insert invitation
	invitationID := uuid.New().String()
	invitation := &entities.Invitation{
		Id:             invitationID,
		OrganizationId: organizationId,
		InviterId:      string(userID),
		Email:          req.Email,
		Role:           &req.Role,
		Status:         "pending",
		ExpiresAt:      utils.Ptr(time.Now().Add(7 * 24 * time.Hour)),
		CreatedAt:      utils.Ptr(time.Now()),
		UpdatedAt:      utils.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO invitations (id, organization_id, inviter_id, email, role, status, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		invitation.Id, invitation.OrganizationId, invitation.InviterId, invitation.Email, invitation.Role, invitation.Status, invitation.ExpiresAt, invitation.CreatedAt, invitation.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create invitation: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// TODO: Send invitation email (out of scope for this implementation)

	return &dto.CreateInvitationResponse{Invitation: invitation}, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/accept
func AcceptInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.AcceptInvitationResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Fetch invitation
	var invitation entities.Invitation
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, inviter_id, email, role, status, expires_at
		FROM invitations WHERE id = $1 AND organization_id = $2`,
		invitationId, organizationId).Scan(
		&invitation.Id, &invitation.OrganizationId, &invitation.InviterId, &invitation.Email,
		&invitation.Role, &invitation.Status, &invitation.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	// Verify invitation
	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}
	if invitation.ExpiresAt != nil && invitation.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation has expired")
	}

	// Verify user email matches invitation
	var userEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userID).Scan(&userEmail)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	// Check if user is already a member
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check membership: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("user is already a member")
	}

	// Update invitation status
	_, err = tx.Exec(ctx, `
		UPDATE invitations SET status = $1, updated_at = $2 WHERE id = $3`,
		"accepted", time.Now(), invitationId)
	if err != nil {
		return nil, errors.New("failed to update invitation: " + err.Error())
	}

	// Insert member
	memberID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO members (id, organization_id, user_id, role, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		memberID, organizationId, userID, *invitation.Role, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.AcceptInvitationResponse{
		Code:    200,
		Message: "invitation has been accepted",
	}, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/cancel
func CancelInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.CancelInvitationResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" {
		return nil, errors.New("only admins can cancel invitations")
	}

	// Verify invitation exists and is pending
	var status string
	err = tx.QueryRow(ctx, `
		SELECT status FROM invitations WHERE id = $1 AND organization_id = $2`,
		invitationId, organizationId).Scan(&status)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}
	if status != "pending" {
		return nil, errors.New("invitation is not pending")
	}

	// Update invitation status
	_, err = tx.Exec(ctx, `
		UPDATE invitations SET status = $1, updated_at = $2 WHERE id = $3`,
		"canceled", time.Now(), invitationId)
	if err != nil {
		return nil, errors.New("failed to cancel invitation: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CancelInvitationResponse{
		Code:    200,
		Message: "invitation has been canceled",
	}, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/reject
func RejectInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.RejectInvitationResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify invitation and user email
	var invitation entities.Invitation
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, inviter_id, email, status, expires_at
		FROM invitations WHERE id = $1 AND organization_id = $2`,
		invitationId, organizationId).Scan(
		&invitation.Id, &invitation.OrganizationId, &invitation.InviterId, &invitation.Email,
		&invitation.Status, &invitation.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	// Check invitation status
	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}
	if invitation.ExpiresAt != nil && invitation.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation has expired")
	}

	// Verify user email
	var userEmail string
	err = tx.QueryRow(ctx, `SELECT email FROM users WHERE id = $1`, userID).Scan(&userEmail)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	// Update invitation status
	_, err = tx.Exec(ctx, `
		UPDATE invitations SET status = $1, updated_at = $2 WHERE id = $3`,
		"rejected", time.Now(), invitationId)
	if err != nil {
		return nil, errors.New("failed to reject invitation: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.RejectInvitationResponse{
		Code:    200,
		Message: "invitation has been rejected",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/members
func GetMembers(ctx context.Context, organizationId string) (*dto.GetMembersResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify membership
	var count int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Fetch members
	rows, err := databaseManager.Query(ctx, `
		SELECT m.id, m.organization_id, m.user_id, m.role, m.created_at, m.updated_at, u.name, u.email
		FROM members m
		JOIN users u ON m.user_id = u.id
		WHERE m.organization_id = $1`, organizationId)
	if err != nil {
		return nil, errors.New("failed to fetch members: " + err.Error())
	}
	defer rows.Close()

	members := []*entities.Member{}
	for rows.Next() {
		var member entities.Member
		var name, email string
		err := rows.Scan(&member.Id, &member.OrganizationId, &member.UserId, &member.Role,
			&member.CreatedAt, &member.UpdatedAt, &name, &email)
		if err != nil {
			return nil, errors.New("failed to scan member: " + err.Error())
		}
		members = append(members, &entities.Member{
			Id:             member.Id,
			OrganizationId: member.OrganizationId,
			UserId:         member.UserId,
			Role:           member.Role,
			CreatedAt:      member.CreatedAt,
			UpdatedAt:      member.UpdatedAt,
		})
	}

	return &dto.GetMembersResponse{
		Code:    200,
		Message: "members fetched successfully",
		Members: members,
	}, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/members/:memberId
func DeleteMember(ctx context.Context, organizationId string, memberId string) (*dto.DeleteMemberResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins can delete members")
	}

	// Verify member exists
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE id = $1 AND organization_id = $2`,
		memberId, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify member: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("member not found")
	}

	// Prevent self-deletion
	var memberUserID string
	err = tx.QueryRow(ctx, `SELECT user_id FROM members WHERE id = $1`, memberId).Scan(&memberUserID)
	if err != nil {
		return nil, errors.New("failed to fetch member: " + err.Error())
	}
	if memberUserID == string(userID) {
		return nil, errors.New("cannot delete yourself")
	}

	// Delete member
	_, err = tx.Exec(ctx, `DELETE FROM members WHERE id = $1`, memberId)
	if err != nil {
		return nil, errors.New("failed to delete member: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DeleteMemberResponse{
		Code:    200,
		Message: "member deleted successfully",
	}, nil
}

//encore:api auth method=PATCH path=/organizations/:organizationId/members/:memberId/role
func UpdateMemberRole(ctx context.Context, organizationId string, memberId string, req *dto.UpdateMemberRoleRequest) (*dto.UpdateMemberRoleResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" {
		return nil, errors.New("only admins can update member roles")
	}

	// Verify member exists
	var member entities.Member
	err = tx.QueryRow(ctx, `
		SELECT id, organization_id, user_id, role, created_at, updated_at
		FROM members WHERE id = $1 AND organization_id = $2`,
		memberId, organizationId).Scan(
		&member.Id, &member.OrganizationId, &member.UserId, &member.Role, &member.CreatedAt, &member.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("member not found")
		}
		return nil, errors.New("failed to fetch member: " + err.Error())
	}

	// Update member role
	member.Role = req.Role
	member.UpdatedAt = utils.Ptr(time.Now())
	_, err = tx.Exec(ctx, `
		UPDATE members SET role = $1, updated_at = $2 WHERE id = $3`,
		member.Role, member.UpdatedAt, member.Id)
	if err != nil {
		return nil, errors.New("failed to update member role: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.UpdateMemberRoleResponse{Member: &member}, nil
}

//encore:api auth method=POST path=/switch-organization
func SwitchOrganization(ctx context.Context, req *dto.SwitchOrganizationRequest) (*dto.SwitchOrganizationResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify membership
	var count int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, req.OrganizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// Update active organization in sessions
	_, err = databaseManager.Exec(ctx, `
		UPDATE sessions SET active_organization_id = $1, updated_at = $2 WHERE user_id = $3`,
		req.OrganizationId, time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to switch organization: " + err.Error())
	}

	return &dto.SwitchOrganizationResponse{
		Code:    200,
		Message: "organization switched successfully",
	}, nil
}

//encore:api public method=POST path=/send-email-verification
func SendEmailVerification(ctx context.Context, req *dto.SendEmailVerificationRequest) (*dto.SendEmailVerificationResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Verify email is registered
	var count int
	err := databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM users WHERE email = $1`,
		req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify email: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("email not registered")
	}

	// Verify email is not already verified
	var verified bool
	err = databaseManager.QueryRow(ctx, `
		SELECT email_verified FROM users WHERE email = $1`,
		req.Email).Scan(&verified)
	if err != nil {
		return nil, errors.New("failed to verify email: " + err.Error())
	}
	if verified {
		return nil, errors.New("email already verified")
	}

	// Check if a verification token already exists and is not expired
	var existingCount bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM verifications WHERE identifier = $1 AND expires_at > $2)`,
		req.Email, time.Now()).Scan(&existingCount)
	if err != nil {
		return nil, errors.New("failed to check existing verifications: " + err.Error())
	}
	if existingCount {
		return nil, errors.New("verification token already exists")
	}

	// Generate verification token
	token, err := utils.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate verification token: " + err.Error())
	}

	// Insert verification token
	verificationID := uuid.New().String()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	// TODO: Send verification email (out of scope, simulate with log)
	// log.Printf("Verification email sent to %s: %s", req.Email, token)
	rlog.Info("Verification email sent to %s: %s", req.Email, token)

	return &dto.SendEmailVerificationResponse{
		Code:    200,
		Message: "verification email sent successfully",
	}, nil
}

//encore:api public method=POST path=/verify-email
func VerifyEmail(ctx context.Context, req *dto.VerifyEmailRequest) (*dto.VerifyEmailResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, value, expires_at
		FROM verifications WHERE value = $1`, req.Token).Scan(
		&verification.Id, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid verification token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	// Check expiration
	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	// Update user email_verified
	_, err = tx.Exec(ctx, `
		UPDATE users SET email_verified = $1, updated_at = $2 WHERE email = $3`,
		true, time.Now(), verification.Identifier)
	if err != nil {
		return nil, errors.New("failed to verify email: " + err.Error())
	}

	// Delete verification token
	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.VerifyEmailResponse{
		Code:    200,
		Message: "email verified successfully",
	}, nil
}

//encore:api auth method=GET path=/sessions
func GetSessions(ctx context.Context) (*dto.GetSessionsResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Fetch sessions
	rows, err := databaseManager.Query(ctx, `
		SELECT id, user_id, access_token, refresh_token, ip_address, user_agent, impersonated_by, active_organization_id, access_token_expires_at, refresh_token_expires_at, created_at, updated_at
		FROM sessions WHERE user_id = $1`, userID)
	if err != nil {
		return nil, errors.New("failed to fetch sessions: " + err.Error())
	}
	defer rows.Close()

	sessions := []*entities.Session{}
	for rows.Next() {
		var session entities.Session
		err := rows.Scan(&session.Id, &session.UserId, &session.AccessToken, &session.RefreshToken,
			&session.IpAddress, &session.UserAgent, &session.ImpersonatedBy, &session.ActiveOrganizationId,
			&session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt, &session.CreatedAt, &session.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan session: " + err.Error())
		}
		sessions = append(sessions, &session)
	}

	return &dto.GetSessionsResponse{
		Code:     200,
		Message:  "sessions fetched successfully",
		Sessions: sessions,
	}, nil
}

//encore:api auth method=DELETE path=/sessions/:sessionId
func DeleteSession(ctx context.Context, sessionId string) (*dto.DeleteSessionResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify session belongs to user
	var sessionUserID string
	err := databaseManager.QueryRow(ctx, `
		SELECT user_id FROM sessions WHERE id = $1`, sessionId).Scan(&sessionUserID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("session not found")
		}
		return nil, errors.New("failed to verify session: " + err.Error())
	}
	if sessionUserID != string(userID) {
		return nil, errors.New("session not owned by user")
	}

	// Blacklist tokens
	var accessToken, refreshToken string
	err = databaseManager.QueryRow(ctx, `
		SELECT access_token, refresh_token FROM sessions WHERE id = $1`, sessionId).Scan(&accessToken, &refreshToken)
	if err != nil {
		return nil, errors.New("failed to fetch tokens: " + err.Error())
	}
	err = Blacklist.Set(ctx, accessToken, string(userID))
	if err != nil {
		return nil, errors.New("failed to blacklist access token: " + err.Error())
	}
	err = Blacklist.Set(ctx, refreshToken, string(userID))
	if err != nil {
		return nil, errors.New("failed to blacklist refresh token: " + err.Error())
	}

	// Delete session
	_, err = databaseManager.Exec(ctx, `DELETE FROM sessions WHERE id = $1`, sessionId)
	if err != nil {
		return nil, errors.New("failed to delete session: " + err.Error())
	}

	return &dto.DeleteSessionResponse{
		Code:    200,
		Message: "session deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/two-factor/enable
func EnableTwoFactor(ctx context.Context, req *dto.EnableTwoFactorRequest) (*dto.EnableTwoFactorResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check if 2FA is already enabled
	var count int
	err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM two_factor WHERE user_id = $1`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("2FA already enabled")
	}

	// Generate TOTP secret
	secret, err := totp.Generate(totp.GenerateOpts{
		Issuer:      "Clockee",
		AccountName: string(userID),
	})
	if err != nil {
		return nil, errors.New("failed to generate TOTP secret: " + err.Error())
	}

	// Verify provided code
	if !totp.Validate(req.Code, secret.Secret()) {
		return nil, errors.New("invalid TOTP code")
	}

	// Generate backup codes
	backupCodes := make([]string, 8)
	for i := range backupCodes {
		code, genErr := utils.GenerateRandomToken(8)
		if genErr != nil {
			return nil, errors.New("failed to generate backup code: " + genErr.Error())
		}
		backupCodes[i] = code
	}

	// Store 2FA details
	twoFactorID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO two_factor (id, user_id, secret, backup_codes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		twoFactorID, userID, secret.Secret(), strings.Join(backupCodes, ","), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to enable 2FA: " + err.Error())
	}

	// Update user
	_, err = tx.Exec(ctx, `UPDATE users SET two_factor_enabled = $1, updated_at = $2 WHERE id = $3`,
		true, time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.EnableTwoFactorResponse{
		Code:        200,
		Message:     "2FA enabled successfully",
		Secret:      secret.Secret(),
		BackupCodes: backupCodes,
	}, nil
}

//encore:api auth method=POST path=/two-factor/disable
func DisableTwoFactor(ctx context.Context) (*dto.DisableTwoFactorResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check if 2FA is enabled
	var count int
	err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM two_factor WHERE user_id = $1`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("2FA not enabled")
	}

	// Delete 2FA details
	_, err = tx.Exec(ctx, `DELETE FROM two_factor WHERE user_id = $1`, userID)
	if err != nil {
		return nil, errors.New("failed to disable 2FA: " + err.Error())
	}

	// Update user
	_, err = tx.Exec(ctx, `UPDATE users SET two_factor_enabled = $1, updated_at = $2 WHERE id = $3`,
		false, time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DisableTwoFactorResponse{
		Code:    200,
		Message: "2FA disabled successfully",
	}, nil
}

//encore:api auth method=POST path=/two-factor/verify
func VerifyTwoFactor(ctx context.Context, req *dto.VerifyTwoFactorRequest) (*dto.VerifyTwoFactorResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Fetch 2FA details
	var twoFactor entities.TwoFactor
	err := databaseManager.QueryRow(ctx, `
		SELECT id, user_id, secret, backup_codes
		FROM two_factor WHERE user_id = $1`, userID).Scan(
		&twoFactor.Id, &twoFactor.UserId, &twoFactor.Secret, &twoFactor.BackupCodes)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA not enabled")
		}
		return nil, errors.New("failed to fetch 2FA details: " + err.Error())
	}

	// Verify TOTP code or backup code
	if !totp.Validate(req.Code, twoFactor.Secret) {
		backupCodes := strings.Split(twoFactor.BackupCodes, ",")
		codeFound := false
		for i, code := range backupCodes {
			if code == req.Code {
				backupCodes = append(backupCodes[:i], backupCodes[i+1:]...)
				codeFound = true
				_, err = databaseManager.Exec(ctx, `
					UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE id = $3`,
					strings.Join(backupCodes, ","), time.Now(), twoFactor.Id)
				if err != nil {
					return nil, errors.New("failed to update backup codes: " + err.Error())
				}
				break
			}
		}
		if !codeFound {
			return nil, errors.New("invalid 2FA code")
		}
	}

	return &dto.VerifyTwoFactorResponse{
		Code:    200,
		Message: "2FA code verified successfully",
	}, nil
}

//encore:api auth method=POST path=/two-factor/backup-codes
func GenerateBackupCodes(ctx context.Context) (*dto.GenerateBackupCodesResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Check if 2FA is enabled
	var twoFactorID string
	err := databaseManager.QueryRow(ctx, `SELECT id FROM two_factor WHERE user_id = $1`, userID).Scan(&twoFactorID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA not enabled")
		}
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}

	// Generate new backup codes
	backupCodes := make([]string, 8)
	for i := range backupCodes {
		code, genErr := utils.GenerateRandomToken(8)
		if genErr != nil {
			return nil, errors.New("failed to generate backup code: " + genErr.Error())
		}
		backupCodes[i] = code
	}

	// Update backup codes
	_, err = databaseManager.Exec(ctx, `
		UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE id = $3`,
		strings.Join(backupCodes, ","), time.Now(), twoFactorID)
	if err != nil {
		return nil, errors.New("failed to update backup codes: " + err.Error())
	}

	return &dto.GenerateBackupCodesResponse{
		Code:        200,
		Message:     "Backup codes generated successfully",
		BackupCodes: backupCodes,
	}, nil
}

//encore:api auth method=GET path=/plans
func GetPlans(ctx context.Context) (*dto.GetPlansResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Check cache first
	cachedPlans, err := Plans.Get(ctx, "all_plans")
	if err == nil && cachedPlans.Plans != nil {
		return &dto.GetPlansResponse{
			Code:    200,
			Message: "plans retrieved successfully from cache",
			Plans:   cachedPlans.Plans,
		}, nil
	}
	if err != nil {
		rlog.Error("failed to fetch plans from cache", "error", err)
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has admin/owner role
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members 
		WHERE user_id = $1 AND role IN ('admin', 'owner')`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not an admin or owner of any organization")
	}

	// Get all plans
	rows, err := tx.Query(ctx, `
		SELECT id, price_id, name, description, limits, free_trial_days, created_at, updated_at
		FROM plans`)
	if err != nil {
		return nil, errors.New("failed to fetch plans: " + err.Error())
	}
	defer rows.Close()

	var plans []*entities.Plan
	for rows.Next() {
		var plan entities.Plan
		err = rows.Scan(
			&plan.Id,
			&plan.PriceId,
			&plan.Name,
			&plan.Description,
			&plan.Limits,
			&plan.FreeTrialDays,
			&plan.CreatedAt,
			&plan.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan plan: " + err.Error())
		}
		plans = append(plans, &plan)
	}
	if err = rows.Err(); err != nil {
		return nil, errors.New("error iterating plans: " + err.Error())
	}

	// Store in cache
	err = Plans.Set(ctx, "all_plans", PlanList{Plans: plans})
	if err != nil {
		rlog.Error("failed to cache plans", "error", err)
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetPlansResponse{
		Code:    200,
		Message: "plans retrieved successfully",
		Plans:   plans,
	}, nil
}

//encore:api private method=POST path=/plans
func CreatePlan(ctx context.Context, req *dto.CreatePlanRequest) (*dto.CreatePlanResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user has admin/owner role
	var count int
	err = tx.QueryRow(ctx, `
        SELECT COUNT(*) FROM members 
        WHERE user_id = $1 AND role IN ('admin', 'owner')`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not an admin or owner of any organization")
	}

	// Create new plan
	now := time.Now()
	newPlan := &entities.Plan{
		Id:            uuid.New().String(),
		PriceId:       req.PriceId,
		Name:          req.Name,
		Description:   req.Description,
		Limits:        req.Limits,
		FreeTrialDays: req.FreeTrialDays,
		CreatedAt:     &now,
		UpdatedAt:     &now,
	}

	// Insert into database
	err = tx.QueryRow(ctx, `
        INSERT INTO plans (id, price_id, name, description, limits, free_trial_days, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id`, newPlan.Id, newPlan.PriceId, newPlan.Name, newPlan.Description,
		newPlan.Limits, newPlan.FreeTrialDays, newPlan.CreatedAt, newPlan.UpdatedAt).Scan(&newPlan.Id)
	if err != nil {
		return nil, errors.New("failed to create plan: " + err.Error())
	}

	// Invalidate cache
	_, err = Plans.Delete(ctx, "all_plans")
	if err != nil {
		rlog.Error("failed to invalidate plans cache", "error", err)
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreatePlanResponse{
		Code:    201,
		Message: "plan created successfully",
		Plan:    newPlan,
	}, nil
}

//encore:api auth method=GET path=/subscription
func GetSubscription(ctx context.Context) (*dto.GetSubscriptionResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Fetch active organization and verify membership
	var activeOrganizationID string
	var role string
	err = tx.QueryRow(ctx, `
		SELECT s.active_organization_id, m.role
		FROM sessions s
		JOIN members m ON s.active_organization_id = m.organization_id
		WHERE s.user_id = $1 AND m.user_id = $1 AND s.active_organization_id IS NOT NULL`,
		userID).Scan(&activeOrganizationID, &role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no active organization found or user is not a member")
		}
		return nil, errors.New("failed to fetch active organization: " + err.Error())
	}

	// Verify user is admin or owner
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can view subscriptions")
	}

	// Fetch subscription and plan details
	var subscription entities.Subscription
	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT 
			s.id, s.organization_id, s.plan_id, s.reference_id, s.stripe_customer_id, 
			s.stripe_subscription_id, s.status, s.period_start, s.period_end, 
			s.cancel_at_period_end, s.seats, s.created_at, s.updated_at,
			p.id, p.price_id, p.name, p.description, p.limits, p.free_trial_days, 
			p.created_at, p.updated_at
		FROM subscriptions s
		JOIN plans p ON s.plan_id = p.id
		WHERE s.organization_id = $1`,
		activeOrganizationID).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId, &subscription.ReferenceId,
		&subscription.StripeCustomerId, &subscription.StripeSubscriptionId, &subscription.Status,
		&subscription.PeriodStart, &subscription.PeriodEnd, &subscription.CancelAtPeriodEnd,
		&subscription.Seats, &subscription.CreatedAt, &subscription.UpdatedAt,
		&plan.Id, &plan.PriceId, &plan.Name, &plan.Description, &plan.Limits,
		&plan.FreeTrialDays, &plan.CreatedAt, &plan.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the active organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetSubscriptionResponse{
		Code:         200,
		Message:      "subscription retrieved successfully",
		Subscription: &subscription,
		Plan:         &plan,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/checkout
func CreateCheckoutSession(ctx context.Context, organizationId string, req *dto.CreateCheckoutSessionRequest) (*dto.CreateCheckoutSessionResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
		SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can create subscriptions")
	}

	// Fetch plan
	var plan entities.Plan
	err = tx.QueryRow(ctx, `
		SELECT id, price_id, name, description, limits, free_trial_days, created_at, updated_at
		FROM plans WHERE id = $1`, req.PlanId).Scan(
		&plan.Id, &plan.PriceId, &plan.Name, &plan.Description, &plan.Limits, &plan.FreeTrialDays, &plan.CreatedAt, &plan.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("plan not found")
		}
		return nil, errors.New("failed to fetch plan: " + err.Error())
	}

	// Count organization members
	var memberCount int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM members WHERE organization_id = $1`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if memberCount > req.Seats {
		return nil, errors.New("seat count must be at least equal to the number of members")
	}

	// Fetch user’s stripe_customer_id
	var user entities.User
	err = tx.QueryRow(ctx, `
		SELECT id, stripe_customer_id, email, name FROM users WHERE id = $1`, userID).Scan(
		&user.Id, &user.StripeCustomerId, &user.Email, &user.Name)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}

	// Create Stripe customer if not exists
	var stripeCustomerId string
	if user.StripeCustomerId == nil || *user.StripeCustomerId == "" {
		customerParams := &stripe.CustomerCreateParams{
			Email: stripe.String(user.Email),
			Name:  stripe.String(user.Name),
		}
		customer, stripeCustomerErr := stripeClient.V1Customers.Create(ctx, customerParams)
		if stripeCustomerErr != nil {
			return nil, errors.New("failed to create Stripe customer: " + stripeCustomerErr.Error())
		}
		stripeCustomerId = customer.ID

		// Update user with stripe_customer_id
		_, err = tx.Exec(ctx, `
			UPDATE users SET stripe_customer_id = $1, updated_at = $2 WHERE id = $3`,
			stripeCustomerId, time.Now(), user.Id)
		if err != nil {
			return nil, errors.New("failed to update user: " + err.Error())
		}
	} else {
		stripeCustomerId = *user.StripeCustomerId
	}

	// Create Checkout session
	checkoutParams := &stripe.CheckoutSessionCreateParams{
		Customer: stripe.String(stripeCustomerId),
		Mode:     stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		LineItems: []*stripe.CheckoutSessionCreateLineItemParams{
			{
				Price:    stripe.String(plan.PriceId),
				Quantity: stripe.Int64(1),
			},
		},
		SuccessURL: stripe.String(req.SuccessURL),
		CancelURL:  stripe.String(req.CancelURL),
		Metadata: map[string]string{
			"organization_id": organizationId,
			"plan_id":         plan.Id,
		},
	}
	if plan.FreeTrialDays != nil && *plan.FreeTrialDays > 0 {
		checkoutParams.SubscriptionData = &stripe.CheckoutSessionCreateSubscriptionDataParams{
			TrialPeriodDays: stripe.Int64(int64(*plan.FreeTrialDays)),
		}
	}
	checkoutSession, err := stripeClient.V1CheckoutSessions.Create(ctx, checkoutParams)
	if err != nil {
		return nil, errors.New("failed to create Checkout session: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateCheckoutSessionResponse{
		Code:        200,
		Message:     "checkout session created successfully",
		RedirectURL: checkoutSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/portal
func CreateCustomerPortalSession(ctx context.Context, organizationId string, req *dto.CreateCustomerPortalSessionRequest) (*dto.CreateCustomerPortalSessionResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can access the customer portal")
	}

	// Fetch user's stripe_customer_id
	var stripeCustomerId string
	err = tx.QueryRow(ctx, `
        SELECT stripe_customer_id FROM users WHERE id = $1`, userID).Scan(&stripeCustomerId)
	if err != nil {
		return nil, errors.New("failed to fetch user: " + err.Error())
	}
	if stripeCustomerId == "" {
		return nil, errors.New("user is not associated with a Stripe customer")
	}

	// Set default return_url if not provided
	returnURL := req.ReturnURL
	if returnURL == "" {
		returnURL = "https://your-app.com/dashboard" // Replace with your default URL
	}

	// Create Stripe Customer Portal session
	portalParams := &stripe.BillingPortalSessionCreateParams{
		Customer:  stripe.String(stripeCustomerId),
		ReturnURL: stripe.String(returnURL),
	}
	portalSession, err := stripeClient.V1BillingPortalSessions.Create(ctx, portalParams)
	if err != nil {
		return nil, errors.New("failed to create customer portal session: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateCustomerPortalSessionResponse{
		Code:        200,
		Message:     "customer portal session created successfully",
		RedirectURL: portalSession.URL,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/refund
func CreateRefund(ctx context.Context, organizationId string, req *dto.RefundRequest) (*dto.RefundResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can process refunds")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, organization_id, stripe_subscription_id
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.StripeSubscriptionId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Create refund in Stripe
	refundParams := &stripe.RefundCreateParams{
		PaymentIntent: stripe.String(req.PaymentIntentId),
		Amount:        stripe.Int64(int64(req.Amount)),
	}
	if req.Reason != nil {
		refundParams.Reason = stripe.String(*req.Reason)
	}
	stripeRefund, err := stripeClient.V1Refunds.Create(ctx, refundParams)
	if err != nil {
		return nil, errors.New("failed to create refund in Stripe: " + err.Error())
	}

	// Insert refund into database
	refundID := uuid.New().String()
	refund := &entities.Refund{
		Id:                    refundID,
		OrganizationId:        organizationId,
		SubscriptionId:        subscription.Id,
		StripeRefundedId:      stripeRefund.ID,
		StripePaymentIntentId: req.PaymentIntentId,
		Amount:                int(stripeRefund.Amount),
		Currency:              string(stripeRefund.Currency),
		Status:                string(stripeRefund.Status),
		Reason:                req.Reason,
		CreatedAt:             utils.Ptr(time.Now()),
		UpdatedAt:             utils.Ptr(time.Now()),
	}
	_, err = tx.Exec(ctx, `
        INSERT INTO refunds (
            id, organization_id, subscription_id, stripe_refunded_id, stripe_payment_intent_id,
            amount, currency, status, reason, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		refund.Id, refund.OrganizationId, refund.SubscriptionId, refund.StripeRefundedId,
		refund.StripePaymentIntentId, refund.Amount, refund.Currency, refund.Status,
		refund.Reason, refund.CreatedAt, refund.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create refund: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("refund processed", "refund_id", refund.Id, "subscription_id", subscription.Id)
	return &dto.RefundResponse{
		Code:    200,
		Message: "refund processed successfully",
		Refund:  refund,
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions
func UpdateSubscription(ctx context.Context, organizationId string, req *dto.UpdateSubscriptionRequest) (*dto.UpdateSubscriptionResponse, error) {
	// Validate request
	if err := utils.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update subscriptions")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, organization_id, plan_id, stripe_subscription_id, seats
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.OrganizationId, &subscription.PlanId,
		&subscription.StripeSubscriptionId, &subscription.Seats)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Fetch new plan (if updating plan)
	var newPlan entities.Plan
	if req.PlanId != "" && req.PlanId != subscription.PlanId {
		err = tx.QueryRow(ctx, `
            SELECT id, price_id FROM plans WHERE id = $1`, req.PlanId).Scan(
			&newPlan.Id, &newPlan.PriceId)
		if err != nil {
			if err == sqldb.ErrNoRows {
				return nil, errors.New("plan not found")
			}
			return nil, errors.New("failed to fetch plan: " + err.Error())
		}
	}

	// Validate seats
	var memberCount int
	err = tx.QueryRow(ctx, `
        SELECT COUNT(*) FROM members WHERE organization_id = $1`, organizationId).Scan(&memberCount)
	if err != nil {
		return nil, errors.New("failed to count members: " + err.Error())
	}
	if req.Seats < memberCount {
		return nil, errors.New("seat count must be at least equal to the number of members")
	}

	// Update subscription in Stripe
	subscriptionParams := &stripe.SubscriptionUpdateParams{
		CancelAtPeriodEnd: stripe.Bool(false), // Reset cancellation
		Items: []*stripe.SubscriptionUpdateItemParams{
			{
				ID:       subscription.StripeSubscriptionId, //
				Quantity: stripe.Int64(int64(req.Seats)),
			},
		},
	}
	if req.PlanId != "" && req.PlanId != subscription.PlanId {
		subscriptionParams.Items[0].Price = stripe.String(newPlan.PriceId)
	}
	stripeSubscription, err := stripeClient.V1Subscriptions.Update(ctx, *subscription.StripeSubscriptionId, subscriptionParams)
	if err != nil {
		return nil, errors.New("failed to update subscription in Stripe: " + err.Error())
	}

	// Update subscription in database
	_, err = tx.Exec(ctx, `
        UPDATE subscriptions SET
            plan_id = $1, seats = $2, status = $3, period_start = $4, period_end = $5,
            cancel_at_period_end = $6, updated_at = $7
        WHERE id = $8`,
		newPlan.Id, req.Seats, string(stripeSubscription.Status),
		time.Unix(stripeSubscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(stripeSubscription.Items.Data[0].CurrentPeriodEnd, 0),
		stripeSubscription.CancelAtPeriodEnd, time.Now(), subscription.Id)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription updated", "subscription_id", subscription.Id, "organization_id", organizationId)
	return &dto.UpdateSubscriptionResponse{
		Code:    200,
		Message: "subscription updated successfully",
	}, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/subscriptions/cancel
func CancelSubscription(ctx context.Context, organizationId string) (*dto.CancelSubscriptionResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can cancel subscriptions")
	}

	// Fetch subscription
	var subscription entities.Subscription
	err = tx.QueryRow(ctx, `
        SELECT id, stripe_subscription_id, status
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&subscription.Id, &subscription.StripeSubscriptionId, &subscription.Status)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Check if already canceled
	if *subscription.Status == "canceled" {
		return nil, errors.New("subscription is already canceled")
	}

	// Cancel subscription in Stripe
	stripeSubscription, err := stripeClient.V1Subscriptions.Update(ctx, *subscription.StripeSubscriptionId, &stripe.SubscriptionUpdateParams{
		CancelAtPeriodEnd: stripe.Bool(true),
	})
	if err != nil {
		return nil, errors.New("failed to cancel subscription in Stripe: " + err.Error())
	}

	// Update subscription in database
	_, err = tx.Exec(ctx, `
        UPDATE subscriptions SET
            status = $1, cancel_at_period_end = $2, updated_at = $3
        WHERE id = $4`,
		string(stripeSubscription.Status), stripeSubscription.CancelAtPeriodEnd, time.Now(), subscription.Id)
	if err != nil {
		return nil, errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription canceled", "subscription_id", subscription.Id, "organization_id", organizationId)
	return &dto.CancelSubscriptionResponse{
		Code:    200,
		Message: "subscription canceled successfully",
	}, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invoices
func GetInvoices(ctx context.Context, organizationId string) (*dto.GetInvoicesResponse, error) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Start transaction
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Verify user is admin/owner
	var role string
	err = tx.QueryRow(ctx, `
        SELECT role FROM members WHERE user_id = $1 AND organization_id = $2`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can view invoices")
	}

	// Fetch subscription
	var stripeCustomerId, stripeSubscriptionId string
	err = tx.QueryRow(ctx, `
        SELECT stripe_customer_id, stripe_subscription_id
        FROM subscriptions WHERE organization_id = $1`, organizationId).Scan(
		&stripeCustomerId, &stripeSubscriptionId)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no subscription found for the organization")
		}
		return nil, errors.New("failed to fetch subscription: " + err.Error())
	}

	// Fetch invoices from Stripe
	params := &stripe.InvoiceListParams{
		Customer:     stripe.String(stripeCustomerId),
		Subscription: stripe.String(stripeSubscriptionId),
	}
	invoices := invoice.List(params)

	// Map Stripe invoices to entities
	var invoiceEntities []*entities.Invoice
	for invoices.Next() {
		invoice := invoices.Invoice()
		invoiceEntities = append(invoiceEntities, &entities.Invoice{
			Id:          invoice.ID,
			Number:      invoice.Number,
			AmountDue:   int(invoice.AmountDue),
			AmountPaid:  int(invoice.AmountPaid),
			Currency:    string(invoice.Currency),
			Status:      string(invoice.Status),
			InvoiceURL:  invoice.HostedInvoiceURL,
			PDFURL:      invoice.InvoicePDF,
			PeriodStart: time.Unix(invoice.PeriodStart, 0),
			PeriodEnd:   time.Unix(invoice.PeriodEnd, 0),
			CreatedAt:   time.Unix(invoice.Created, 0),
		})
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.GetInvoicesResponse{
		Code:     200,
		Message:  "invoices retrieved successfully",
		Invoices: invoiceEntities,
	}, nil
}

//encore:api public raw method=POST path=/stripe/webhook
func StripeWebhook(w http.ResponseWriter, req *http.Request) {
	const MaxBodyBytes = int64(65536)
	req.Body = http.MaxBytesReader(w, req.Body, MaxBodyBytes)

	// Read the request body
	body, err := io.ReadAll(req.Body)
	if err != nil {
		rlog.Error("failed to read webhook body", "error", err)
		http.Error(w, "Failed to read webhook body", http.StatusBadRequest)
		return
	}

	// Verify the webhook signature
	event, err := webhook.ConstructEvent(body, req.Header.Get("Stripe-Signature"), secrets.StripeWebhookSecret)
	if err != nil {
		rlog.Error("failed to verify webhook signature", "error", err)
		http.Error(w, "Webhook signature verification failed", http.StatusBadRequest)
		return
	}

	// Ensure idempotence
	if err := ensureWebhookIdempotence(req.Context(), event.ID); err != nil {
		rlog.Info("webhook already processed", "event_id", event.ID)
		w.WriteHeader(http.StatusOK)
		return
	}

	// Handle specific Stripe events
	ctx := req.Context()
	switch event.Type {
	case "checkout.session.completed":
		var checkoutSession stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &checkoutSession); err != nil {
			rlog.Error("failed to parse checkout.session.completed event", "error", err)
			http.Error(w, "Failed to parse checkout session event", http.StatusBadRequest)
			return
		}
		if err := handleCheckoutSessionCompleted(ctx, &checkoutSession); err != nil {
			rlog.Error("failed to handle checkout.session.completed", "error", err)
			http.Error(w, "Failed to process checkout session completion", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.created":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.created event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionCreated(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.created", "error", err)
			http.Error(w, "Failed to process subscription creation", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.updated":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.updated event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionUpdated(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.updated", "error", err)
			http.Error(w, "Failed to process subscription update", http.StatusInternalServerError)
			return
		}

	case "customer.subscription.deleted":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.deleted event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}
		if err := handleSubscriptionDeleted(ctx, &subscription); err != nil {
			rlog.Error("failed to handle subscription.deleted", "error", err)
			http.Error(w, "Failed to process subscription deletion", http.StatusInternalServerError)
			return
		}

	case "invoice.paid":
		var invoice stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &invoice); err != nil {
			rlog.Error("failed to parse invoice.paid event", "error", err)
			http.Error(w, "Failed to parse invoice event", http.StatusBadRequest)
			return
		}

	case "invoice.payment_failed":
		var invoice stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &invoice); err != nil {
			rlog.Error("failed to parse invoice.payment_failed event", "error", err)
			http.Error(w, "Failed to parse invoice event", http.StatusBadRequest)
			return
		}

	case "customer.subscription.trial_will_end":
		var subscription stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &subscription); err != nil {
			rlog.Error("failed to parse subscription.trial_will_end event", "error", err)
			http.Error(w, "Failed to parse subscription event", http.StatusBadRequest)
			return
		}

	default:
		rlog.Info("unhandled event type", "type", event.Type)
	}

	// Respond with success
	w.WriteHeader(http.StatusOK)
}

// handleCheckoutSessionCompleted processes the checkout.session.completed event
func handleCheckoutSessionCompleted(ctx context.Context, checkoutSession *stripe.CheckoutSession) error {
	// Verify that the checkout session is for a subscription
	if checkoutSession.Mode != stripe.CheckoutSessionModeSubscription || checkoutSession.Subscription == nil {
		rlog.Info("ignoring non-subscription checkout session", "session_id", checkoutSession.ID)
		return nil
	}

	// Fetch the subscription details
	subscription, err := stripeClient.V1Subscriptions.Retrieve(ctx, checkoutSession.Subscription.ID, nil)
	if err != nil {
		return errors.New("failed to fetch subscription: " + err.Error())
	}

	if len(subscription.Items.Data) == 0 {
		return errors.New("no subscription items found")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Fetch plan by price_id
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return errors.New("plan not found")
		}
		return errors.New("failed to fetch plan: " + err.Error())
	}

	organizationID, ok := checkoutSession.Metadata["organization_id"]
	if !ok {
		return errors.New("organization_id not found in checkout session metadata")
	}

	// Check if subscription already exists to avoid duplicates
	var count int
	err = tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM subscriptions WHERE stripe_subscription_id = $1`, subscription.ID).Scan(&count)
	if err != nil {
		return errors.New("failed to check subscription existence: " + err.Error())
	}
	if count > 0 {
		rlog.Info("subscription already exists", "subscription_id", subscription.ID)
		return nil // Idempotent: skip if already processed
	}

	// Insert subscription
	subscriptionID := uuid.New().String()
	referenceID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO subscriptions (
			id, organization_id, plan_id, reference_id, stripe_customer_id, stripe_subscription_id, 
			status, period_start, period_end, cancel_at_period_end, seats, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		subscriptionID, organizationID, planID, referenceID, subscription.Customer.ID, subscription.ID,
		string(subscription.Status), time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0), subscription.CancelAtPeriodEnd,
		subscription.Items.Data[0].Quantity, time.Now(), time.Now())
	if err != nil {
		return errors.New("failed to create subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription created from checkout session", "subscription_id", subscription.ID, "session_id", checkoutSession.ID)
	return nil
}

// handleSubscriptionCreated processes the customer.subscription.created event
func handleSubscriptionCreated(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Fetch plan by price_id
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return errors.New("plan not found")
		}
		return errors.New("failed to fetch plan: " + err.Error())
	}

	// Insert subscription
	subscriptionID := uuid.New().String()
	referenceID := uuid.New().String()
	_, err = tx.Exec(ctx, `
		INSERT INTO subscriptions (
			id, organization_id, plan_id, reference_id, stripe_customer_id, stripe_subscription_id, 
			status, period_start, period_end, cancel_at_period_end, seats, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		subscriptionID, subscription.Metadata["organization_id"], planID, referenceID, subscription.Customer.ID, subscription.ID,
		string(subscription.Status), time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0), subscription.CancelAtPeriodEnd,
		subscription.Items.Data[0].Quantity, time.Now(), time.Now())
	if err != nil {
		return errors.New("failed to create subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription created", "subscription_id", subscription.ID)
	return nil
}

// handleSubscriptionUpdated processes the customer.subscription.updated event
func handleSubscriptionUpdated(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Fetch plan by price_id
	var planID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM plans WHERE price_id = $1`, subscription.Items.Data[0].Price.ID).Scan(&planID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return errors.New("plan not found")
		}
		return errors.New("failed to fetch plan: " + err.Error())
	}

	// Update subscription
	_, err = tx.Exec(ctx, `
		UPDATE subscriptions SET
			plan_id = $1, status = $2, period_start = $3, period_end = $4, 
			cancel_at_period_end = $5, seats = $6, updated_at = $7
		WHERE stripe_subscription_id = $8`,
		planID, string(subscription.Status), time.Unix(subscription.Items.Data[0].CurrentPeriodStart, 0),
		time.Unix(subscription.Items.Data[0].CurrentPeriodEnd, 0), subscription.CancelAtPeriodEnd,
		subscription.Items.Data[0].Quantity, time.Now(), subscription.ID)
	if err != nil {
		return errors.New("failed to update subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription updated", "subscription_id", subscription.ID)
	return nil
}

// handleSubscriptionDeleted processes the customer.subscription.deleted event
func handleSubscriptionDeleted(ctx context.Context, subscription *stripe.Subscription) error {
	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Delete subscription
	_, err = tx.Exec(ctx, `
		DELETE FROM subscriptions WHERE stripe_subscription_id = $1`, subscription.ID)
	if err != nil {
		return errors.New("failed to delete subscription: " + err.Error())
	}

	// Commit transaction
	if err := tx.Commit(); err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	rlog.Info("subscription deleted", "subscription_id", subscription.ID)
	return nil
}
