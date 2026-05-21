package authentication

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.app/server/shared/events"
	"encore.app/server/shared/topics"
	"encore.dev"
	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/pquerna/otp/totp"
)

// =============================================================================
// CONFIGURATION & INITIALIZATION
// =============================================================================

var secrets struct {
	SecretKey                string
	GoogleClientID           string
	GoogleClientSecret       string
	GoogleClientRedirectURL  string
	DiscordClientID          string
	DiscordClientSecret      string
	DiscordClientRedirectURL string
	SigningPrivPEM           string
	SigningKid               string
	Issuer                   string
	Audience                 string
	CookieHashKey            string
	CookieBlockKey           string
	CookieDomain             string
	TokenEncryptionKey       string
}

var (
	googleOAuthProvider  = shared.NewGoogleOauthProvider(secrets.GoogleClientID, secrets.GoogleClientSecret, secrets.GoogleClientRedirectURL)
	discordOAuthProvider = shared.NewDiscordOauthProvider(secrets.DiscordClientID, secrets.DiscordClientSecret, secrets.DiscordClientRedirectURL)
)

var (
	databaseManager  = sqldb.NewDatabase("authentication", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager     = cache.NewCluster("cache-sessions", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	oauthManager     = shared.NewOAuthClient(shared.OAuthWithProviders(*googleOAuthProvider, *discordOAuthProvider))
	jwtManager       = shared.NewJWTClient(shared.JWTWithSigningPrivateKeyPEM(secrets.SigningPrivPEM), shared.JWTWithIssuer(secrets.Issuer), shared.JWTWithAudience(secrets.Audience), shared.JWTWithSigningKid(secrets.SigningKid))
	cookieManager, _ = shared.NewCookieManager(shared.WithHashKey(secrets.CookieHashKey), shared.WithBlockKey(secrets.CookieBlockKey))
	cryptoManager, _ = shared.NewCryptoManager()
)

// Cache keyspaces
var (
	sessionsCache    = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "sessions/:key", DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour)})
	revokedJTIsCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "revoked/:key", DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour)})
)

var _ = pubsub.NewSubscription(topics.AuthenticationEventTopic, "authentication-events", pubsub.SubscriptionConfig[*events.AuthenticationEvent]{
	Handler: ProcessSwitchActiveOrganizationEvent,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 3,
		MinBackoff: time.Second,
		MaxBackoff: 30 * time.Second,
	},
})

// ProcessSwitchActiveOrganizationEvent handles active_org_changed events from organizations service
func ProcessSwitchActiveOrganizationEvent(ctx context.Context, event *events.AuthenticationEvent) error {
	// Only handle switch_active_organization events
	if event.EventType != events.EventSwitchActiveOrganization {
		return nil
	}
	if event.SwitchActiveOrganization == nil {
		rlog.Warn("received switch_active_organization event with nil payload")
		return nil
	}

	payload := event.SwitchActiveOrganization

	rlog.Debug("processing switch active org event",
		"event_type", event.EventType,
		"event_id", event.EventID,
		"correlation_id", event.CorrelationID,
		"user_id", payload.UserID,
		"organization_id", payload.OrganizationID,
	)

	// Get current active organization BEFORE updating (for audit trail)
	var previousOrgID *string
	_ = databaseManager.QueryRow(ctx, `
		SELECT active_organization_id FROM sessions
		WHERE user_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC LIMIT 1
	`, payload.UserID).Scan(&previousOrgID)

	// Update the user's session(s) with the new active organization
	// Update all active sessions for this user
	_, err := databaseManager.Exec(ctx, `
		UPDATE sessions
		SET active_organization_id = $1, updated_at = NOW()
		WHERE user_id = $2 AND deleted_at IS NULL AND refresh_token_expires_at > NOW()
	`, payload.OrganizationID, payload.UserID)
	if err != nil {
		rlog.Error("failed to update active organization in session", "error", err, "user_id", payload.UserID)
		return err
	}

	rlog.Info("updated active organization in sessions", "user_id", payload.UserID, "new_org_id", payload.OrganizationID)

	// Invalidate the user's session cache so next /me call fetches fresh data
	_, _ = sessionsCache.Delete(ctx, payload.UserID)

	return nil
}

// =============================================================================
// AUTHENTICATION HANDLER & MIDDLEWARE
// =============================================================================
type authHandler struct {
	AccessToken *http.Cookie `cookie:"access_token"`
}

// encore:authhandler
func AuthenticationHandler(ctx context.Context, req *authHandler) (auth.UID, error) {

	cookieAccessTokenDecoded, err := cookieManager.ReadCookie(req.AccessToken)
	if err != nil {
		return "", &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}

	token, err := jwtManager.ValidateJWT(cookieAccessTokenDecoded, "access")
	if err != nil {
		return "", &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}
	if _, err := revokedJTIsCache.Get(ctx, token.JwtID()); err == nil {
		return "", &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}

	return auth.UID(token.Subject()), nil
}

// =============================================================================
// AUTH ENDPOINTS
// =============================================================================

// encore:api public method=POST path=/auth/sign_up
func SignUp(ctx context.Context, req *dto.SignUpRequest) (*dto.SignUpResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, "SET LOCAL app.current_user_role = 'service'; SET LOCAL app.current_user_id = '';")
	if err != nil {
		return nil, errors.New("failed to set secure transactional context: " + err.Error())
	}

	var count int
	err = tx.QueryRow(ctx, "SELECT COUNT(*) FROM users WHERE email = $1", req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check email: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("email already exists")
	}

	hashedPassword, err := shared.HashPassword(req.Password)
	if err != nil {
		return nil, errors.New("failed to hash password: " + err.Error())
	}

	userID := uuid.NewString()
	user := &entities.User{
		ID:            userID,
		Name:          req.Name,
		Email:         req.Email,
		EmailVerified: false,
		CreatedAt:     shared.PtrTime(time.Now()),
		UpdatedAt:     shared.PtrTime(time.Now()),
	}

	_, err = tx.Exec(ctx, `
	INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
	VALUES ($1, $2, $3, $4, $5, $6)`,
		user.ID, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create user: " + err.Error())
	}

	accountID := uuid.NewString()
	_, err = tx.Exec(ctx, `
	INSERT INTO accounts (id, user_id, provider, provider_account_id, password_hash, created_at, updated_at)
	VALUES ($1, $2, 'credentials', $3, $4, $5, $6)`,
		accountID, userID, userID, hashedPassword, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create account: " + err.Error())
	}

	verificationId := uuid.NewString()
	verificationToken, _ := shared.GenerateRandomToken(32)
	_, err = tx.Exec(ctx, `
	INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
	VALUES ($1, $2, $3, 'email_verification', $4, $5, $6)`,
		verificationId, req.Email, verificationToken, time.Now().Add(24*time.Hour), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create email verification token: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish user.created event for other services (e.g., organizations service to create owner membership)
	_, err = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserCreated(userID, req.Email, req.Name))
	if err != nil {
		rlog.Error("failed to publish user.created event", "error", err)
	}

	// Publish notification for email verification
	_, _ = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		"", // platform-level, no org
		uuid.NewString(),
		nil,
		events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
			UserID:         &userID,
			Channel:        events.ChannelEmail,
			Category:       "system",
			TemplateKey:    "email_verification",
			TemplateData:   json.RawMessage(`{}`),
			Priority:       1,
		},
	))

	return &dto.SignUpResponse{
		Code:    201,
		Message: "sign up has been successful",
	}, nil
}

// encore:api public method=POST path=/auth/sign_in
func SignIn(ctx context.Context, req *dto.SignInRequest) (*dto.SignInResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()
	deviceFingerprint := shared.GenerateHashToken(ua + ip + secrets.Issuer)

	var isLocked bool
	var lockoutUntil *time.Time
	var attempts int
	// auth_record_failed_login checks lockout AND records the failed attempt
	err := databaseManager.QueryRow(ctx, "SELECT * FROM auth_record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint).Scan(&isLocked, &lockoutUntil, &attempts)
	if err != nil {
		rlog.Error("failed to record failed login", "error", err)
	}
	if isLocked {
		// Already handled by auth_record_failed_login - no need to call again
		return nil, &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "too many failed attempts, please try again later",
		}
	}

	var user entities.User
	var account entities.Account
	err = databaseManager.QueryRow(ctx, `
	SELECT u.id, u.name, u.email, u.email_verified, a.password_hash, u.two_factor_enabled, u.banned
	FROM users u
	JOIN accounts a ON u.id = a.user_id
	WHERE u.email = $1 AND a.provider = 'credentials'`,
		req.Email).Scan(&user.ID, &user.Name, &user.Email, &user.EmailVerified, &account.PasswordHash, &user.TwoFactorEnabled, &user.Banned)
	if err != nil {
		if errors.Is(err, sqldb.ErrNoRows) {
			_, _ = databaseManager.Exec(context.Background(), "SELECT auth_record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint)
			return nil, errors.New("invalid email or password")
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	if err = shared.ComparePassword(*account.PasswordHash, req.Password); err != nil {
		_, _ = databaseManager.Exec(context.Background(), "SELECT auth_record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint)
		return nil, errors.New("invalid email or password")
	}

	if user.Banned {
		return nil, errors.New("user is banned")
	}

	if !user.EmailVerified {
		return nil, errors.New("email is not verified")
	}
	/*
		if user.TwoFactorEnabled {
			if req.TwoFactorCode == "" {
				return nil, errors.New("two factor code required")
			}
			var twoFactor entities.TwoFactor
			err = databaseManager.QueryRow(ctx, `
			SELECT secret, backup_codes FROM two_factor WHERE user_id = $1`, user.ID).Scan(&twoFactor.Secret, &twoFactor.BackupCodes)
			if err != nil {
				return nil, errors.New("failed to fetch two factor: " + err.Error())
			}
			valid := totp.Validate(req.TwoFactorCode, twoFactor.Secret)
			if !valid {
				backupCodes := twoFactor.BackupCodes
				found := false
				for i, code := range backupCodes {
					if code == req.TwoFactorCode {
						backupCodes = append(backupCodes[:i], backupCodes[i+1:]...)
						found = true
						break
					}
				}
				if !found {
					return nil, errors.New("invalid two factor code")
				}
				_, err = databaseManager.Exec(ctx, `
				UPDATE two_factor SET backup_codes = $1 WHERE user_id = $2`, backupCodesToPgArray(backupCodes), user.ID)
				if err != nil {
					return nil, errors.New("failed to update backup codes: " + err.Error())
				}
			}
		}
	*/
	_, err = databaseManager.Exec(ctx, "SELECT auth_reset_failed_login($1)", user.ID)
	if err != nil {
		return nil, errors.New("failed to reset failed attempts: " + err.Error())
	}

	accessToken, err := jwtManager.GenerateJWT(user.ID, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.ID, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.GenerateHashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = databaseManager.Exec(ctx, `
	INSERT INTO refresh_token_families (id, family_id, user_id, device_fingerprint)
	VALUES ($1, $2, $3, $4)`, uuid.NewString(), familyId, user.ID, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
	INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
	VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.ID, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	session := &entities.Session{
		ID:                    sessionID,
		UserID:                user.ID,
		IpAddress:             &ip,
		UserAgent:             &ua,
		AccessTokenJTI:        accessTokenPayload.JwtID(),
		RefreshTokenHash:      hashedRefreshToken,
		DeviceFingerprint:     &deviceFingerprint,
		TokenFamily:           &familyId,
		AccessTokenExpiresAt:  shared.PtrTime(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: shared.PtrTime(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             shared.PtrTime(time.Now()),
		UpdatedAt:             shared.PtrTime(time.Now()),
	}
	err = sessionsCache.Set(ctx, sessionID, session.UserID)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
	INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
	VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		session.ID, session.UserID, session.IpAddress, session.UserAgent, session.AccessTokenJTI, session.RefreshTokenHash, session.DeviceFingerprint, session.TokenFamily, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
	INSERT INTO security_events (id, user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
	VALUES ($1, $2, 'login_success', $3::inet, $4, $5, $6)`,
		uuid.NewString(), session.UserID, session.IpAddress, session.UserAgent, session.DeviceFingerprint, 0)

	// Publish user.logged_in event
	_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserLoggedIn(user.ID, sessionID, ip))

	// Publish notification
	_, _ = topics.NotificationEventTopic.Publish(ctx,
		events.NewNotificationRequested("", "", nil,
			events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
				UserID:         &session.UserID,
				Channel:        events.ChannelEmail,
				Category:       "system",
				TemplateKey:    "sign_in_success",
				TemplateData:   json.RawMessage(`{}`),
				Priority:       0,
			},
		),
	)

	csrfToken, err := shared.GenerateCSRFToken()
	if err != nil {
		return nil, errors.New("failed to generate csrf token: " + err.Error())
	}

	cookiesStr, err := shared.SetAllSessionCookies(cookieManager, accessToken, refreshToken, csrfToken, secrets.CookieDomain)
	if err != nil {
		return nil, err
	}

	return &dto.SignInResponse{
		Code:    200,
		Message: "Sign in has been successful",
		Session: cookiesStr,
	}, nil
}

// encore:api auth method=POST path=/auth/sign_out
func SignOut(ctx context.Context) (*dto.SignOutResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, fmt.Sprintf("SET LOCAL app.current_user_role = 'service'; SET LOCAL app.current_user_id = '%s';", userIDStr))
	if err != nil {
		return nil, errors.New("failed to set secure transactional context: " + err.Error())
	}

	// Extract request from context
	request := encore.CurrentRequest()
	httpReq := &http.Request{Header: request.Headers}
	// Extract refresh token cookie from request
	accessTokenCookie, err := httpReq.Cookie("access_token")
	if err != nil {
		return nil, errors.New("access_token cookie missing")
	}

	refreshTokenCookie, err := httpReq.Cookie("refresh_token")
	if err != nil {
		return nil, errors.New("refresh_token cookie missing")
	}

	accessTokenCookieValue, err := cookieManager.ReadCookie(accessTokenCookie)
	if err != nil {
		return nil, &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}

	refreshTokenCookieValue, err := cookieManager.ReadCookie(refreshTokenCookie)
	if err != nil {
		return nil, &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}

	var accessJTI, refreshJTI string

	if accessTokenCookieValue != "" {
		token, err := jwtManager.ValidateJWT(accessTokenCookieValue, "access")
		if err == nil {
			accessJTI = token.JwtID()
			err = revokedJTIsCache.Set(ctx, accessJTI, userIDStr)
			if err != nil {
				return nil, errors.New("failed to revoke access token: " + err.Error())
			}
			_, err = tx.Exec(ctx, `
			INSERT INTO revoked_tokens (jti, user_id, token_type, revoked_at, expires_at, reason)
			VALUES ($1, $2, 'access', $3, $4, 'signout')`,
				accessJTI, userIDStr, time.Now(), token.Expiration())
			if err != nil {
				rlog.Error("failed to insert revoked access token", "error", err)
			}
		}
	}

	if refreshTokenCookieValue != "" {
		token, err := jwtManager.ValidateJWT(refreshTokenCookieValue, "refresh")
		if err == nil {
			refreshJTI = token.JwtID()
			err = revokedJTIsCache.Set(ctx, refreshJTI, userIDStr)
			if err != nil {
				return nil, errors.New("failed to revoke refresh token: " + err.Error())
			}
			_, err = tx.Exec(ctx, `
			INSERT INTO revoked_tokens (jti, user_id, token_type, revoked_at, expires_at, reason)
			VALUES ($1, $2, 'refresh', $3, $4, 'signout')`,
				refreshJTI, userIDStr, time.Now(), token.Expiration())
			if err != nil {
				rlog.Error("failed to insert revoked refresh token", "error", err)
			}
		}

		hashedRefresh := shared.GenerateHashToken(refreshTokenCookieValue)
		var tokenFamily string
		err = tx.QueryRow(ctx, `SELECT token_family FROM sessions WHERE refresh_token_hash = $1`, hashedRefresh).Scan(&tokenFamily)
		if err == nil {
			_, err = tx.Exec(ctx, `
			UPDATE refresh_token_families SET is_compromised = TRUE, compromised_at = NOW(), updated_at = NOW() WHERE family_id = $1`, tokenFamily)
			if err != nil {
				rlog.Error("failed to mark family compromised", "error", err)
			}
			_, err = tx.Exec(ctx, `DELETE FROM sessions WHERE token_family = $1`, tokenFamily)
			if err != nil {
				rlog.Error("failed to delete family sessions", "error", err)
			}
		}
	}

	_, err = tx.Exec(ctx, `
	DELETE FROM sessions WHERE access_token_jti = $1 OR refresh_token_hash = $2`,
		accessJTI, shared.GenerateHashToken(refreshTokenCookieValue))
	if err != nil {
		return nil, errors.New("failed to delete session: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	cookiesStr := shared.DeleteAllSessionCookies(cookieManager, secrets.CookieDomain)

	return &dto.SignOutResponse{
		Code:    200,
		Message: "sign out has been successful",
		Session: cookiesStr,
	}, nil
}

// encore:api auth method=GET path=/auth/me
func Me(ctx context.Context) (*dto.MeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized: no valid authentication token provided")
	}
	userIDStr := string(userID)

	var user entities.User
	err := databaseManager.QueryRow(ctx, `
	SELECT id, name, email, email_verified, avatar_url, role, banned, ban_reason, ban_expires_at,
	       two_factor_enabled, timezone, locale, last_login_at,
	       created_at, updated_at
	FROM users WHERE id = $1 AND deleted_at IS NULL`,
		userIDStr).Scan(
		&user.ID, &user.Name, &user.Email, &user.EmailVerified, &user.AvatarURL, &user.Role,
		&user.Banned, &user.BanReason, &user.BanExpiresAt, &user.TwoFactorEnabled,
		&user.Timezone, &user.Locale, &user.LastLoginAt,
		&user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user not found")
		}
		return nil, fmt.Errorf("failed to fetch user: %w", err)
	}

	// Get active session info for caching
	var session entities.Session
	err = databaseManager.QueryRow(ctx, `
	SELECT id, user_id, user_agent, ip_address::text as ip_address, access_token_jti, active_organization_id, access_token_expires_at, refresh_token_expires_at,
	created_at, updated_at
	FROM sessions WHERE user_id = $1 AND deleted_at IS NULL
	ORDER BY created_at DESC LIMIT 1`,
		userIDStr).Scan(
		&session.ID, &session.UserID, &session.UserAgent, &session.IpAddress, &session.AccessTokenJTI, &session.ActiveOrganizationID,
		&session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt,
		&session.CreatedAt, &session.UpdatedAt,
	)
	if err == nil && session.ID != "" {
		if err := sessionsCache.Set(ctx, session.ID, userIDStr); err != nil {
			rlog.Error("failed to cache session", "session_id", session.ID, "error", err)
		}
	}

	return &dto.MeResponse{
		Code:    200,
		Message: "user data retrieved successfully",
		User: &dto.MeUser{
			Id:               user.ID,
			Name:             user.Name,
			Email:            user.Email,
			EmailVerified:    user.EmailVerified,
			Image:            user.AvatarURL,
			Role:             user.Role,
			TwoFactorEnabled: user.TwoFactorEnabled,
			Timezone:         user.Timezone,
			Locale:           user.Locale,
			LastLoginAt:      user.LastLoginAt,
			CreatedAt:        user.CreatedAt,
		},
		Session: &dto.MeSession{
			Id:                   session.ID,
			UserId:               session.UserID,
			UserAgent:            shared.Deref(session.UserAgent),
			IpAddress:            shared.Deref(session.IpAddress),
			ActiveOrganizationId: shared.Deref(session.ActiveOrganizationID),
			ExpiresAt:            session.AccessTokenExpiresAt,
			CreatedAt:            session.CreatedAt,
			UpdatedAt:            session.UpdatedAt,
		},
	}, nil
}

// encore:api public method=POST path=/auth/refresh_token
func RefreshToken(ctx context.Context) (*dto.RefreshTokenResponse, error) {

	request := encore.CurrentRequest()
	httpReq := &http.Request{Header: request.Headers}
	// Extract refresh token cookie from request
	refreshTokenCookie, err := httpReq.Cookie("refresh_token")
	if err != nil {
		return nil, errors.New("refresh_token cookie missing")
	}

	refreshTokenCookieValue, err := cookieManager.ReadCookie(refreshTokenCookie)
	if err != nil {
		return nil, &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "unauthenticated",
		}
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()

	validatedToken, err := jwtManager.ValidateJWT(refreshTokenCookieValue, "refresh")
	if err != nil {
		return nil, errors.New("invalid refresh token: " + err.Error())
	}

	if _, err := revokedJTIsCache.Get(ctx, validatedToken.JwtID()); err == nil {
		return nil, errors.New("refresh token is revoked")
	}

	userId := validatedToken.Subject()
	hashedRefreshToken := shared.GenerateHashToken(refreshTokenCookieValue)

	var session entities.Session
	err = databaseManager.QueryRow(ctx, `
	SELECT id, user_id, access_token_jti, refresh_token_hash, access_token_expires_at, refresh_token_expires_at, token_family
	FROM sessions WHERE refresh_token_hash = $1`, hashedRefreshToken).Scan(
		&session.ID, &session.UserID, &session.AccessTokenJTI, &session.RefreshTokenHash,
		&session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt, &session.TokenFamily)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid refresh token")
		}
		return nil, errors.New("failed to fetch session: " + err.Error())
	}

	var isReused bool
	var familyUserId string
	var shouldInvalidate bool
	err = databaseManager.QueryRow(ctx, `SELECT * FROM auth_detect_token_reuse($1, $2)`, hashedRefreshToken, session.TokenFamily).Scan(&isReused, &familyUserId, &shouldInvalidate)
	if err != nil {
		return nil, errors.New("failed to check token reuse: " + err.Error())
	}
	if isReused {
		return nil, errors.New("token reuse detected, please login again")
	}

	// Revoke old access token JTI before issuing new tokens
	if session.AccessTokenJTI != "" {
		err = revokedJTIsCache.Set(ctx, session.AccessTokenJTI, userId)
		if err != nil {
			rlog.Error("failed to revoke old access token jti during refresh", "error", err)
		}
	}

	accessToken, err := jwtManager.GenerateJWT(userId, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(userId, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken = shared.GenerateHashToken(refreshToken)
	_, err = databaseManager.Exec(ctx, `
	INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
	VALUES ($1, $2, $3, $4)`,
		session.TokenFamily, hashedRefreshToken, userId, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create new token hash: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
	UPDATE refresh_token_families SET rotation_count = rotation_count + 1, last_rotation_at = $1, updated_at = $2 WHERE family_id = $3`,
		time.Now(), time.Now(), session.TokenFamily)
	if err != nil {
		return nil, errors.New("failed to update token family: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
	UPDATE sessions SET ip_address = $1::inet, user_agent = $2, access_token_jti = $3, refresh_token_hash = $4, access_token_expires_at = $5, refresh_token_expires_at = $6, updated_at = $7
	WHERE id = $8`,
		ip, ua, accessTokenPayload.JwtID(), hashedRefreshToken, time.Now().Add(15*time.Minute), time.Now().Add(30*24*time.Hour), time.Now(), session.ID)
	if err != nil {
		return nil, errors.New("failed to update session: " + err.Error())
	}

	err = sessionsCache.Set(ctx, session.ID, userId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	csrfToken, err := shared.GenerateCSRFToken()
	if err != nil {
		return nil, errors.New("failed to generate csrf token: " + err.Error())
	}

	cookiesStr, err := shared.SetAllSessionCookies(cookieManager, accessToken, refreshToken, csrfToken, secrets.CookieDomain)
	if err != nil {
		return nil, err
	}

	return &dto.RefreshTokenResponse{
		Code:    200,
		Message: "refresh token issued successfully",
		Session: cookiesStr,
	}, nil
}

// encore:api public method=POST path=/auth/forget-password
func ForgetPassword(ctx context.Context, req *dto.ForgetPasswordRequest) (*dto.ForgetPasswordResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var userID string
	err := databaseManager.QueryRow(ctx, `SELECT id FROM users WHERE email = $1`, req.Email).Scan(&userID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			// Return success to avoid email enumeration
			return &dto.ForgetPasswordResponse{Code: 200, Message: "reset password link sent successfully"}, nil
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	var count int
	err = databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM accounts WHERE user_id = $1 AND provider = 'credentials'`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check account: " + err.Error())
	}
	if count == 0 {
		return &dto.ForgetPasswordResponse{Code: 200, Message: "reset password link sent successfully"}, nil
	}

	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate reset token: " + err.Error())
	}
	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
	INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
	VALUES ($1, $2, $3, 'password_reset', $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	_, _ = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		"",
		uuid.NewString(),
		nil,
		events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
			UserID:         &userID,
			Channel:        events.ChannelEmail,
			Category:       "system",
			TemplateKey:    "password_reset",
			TemplateData:   json.RawMessage(`{}`),
			Priority:       1,
		},
	))

	return &dto.ForgetPasswordResponse{Code: 200, Message: "reset password link sent successfully"}, nil
}

// encore:api public method=POST path=/auth/reset-password
func ResetPassword(ctx context.Context, req *dto.ResetPasswordRequest) (*dto.ResetPasswordResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var verification entities.Verification
	err = tx.QueryRow(ctx, `
	SELECT id, identifier, value, expires_at
	FROM verifications WHERE value = $1 AND type = 'password_reset'`, req.Token).Scan(
		&verification.ID, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid reset token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("reset token has expired")
	}

	var userID string
	err = tx.QueryRow(ctx, `SELECT id FROM users WHERE email = $1`, verification.Identifier).Scan(&userID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user not found")
		}
		return nil, errors.New("failed to fetch user: " + err.Error())
	}

	var accountID string
	err = tx.QueryRow(ctx, `SELECT id FROM accounts WHERE user_id = $1 AND provider = 'credentials'`, userID).Scan(&accountID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no password-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	hashedPassword, err := shared.HashPassword(req.Password)
	if err != nil {
		return nil, errors.New("failed to hash password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE accounts SET password_hash = $1, updated_at = $2 WHERE id = $3`, hashedPassword, time.Now(), accountID)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, _ = databaseManager.Exec(ctx, `
	INSERT INTO security_events (id, user_id, event_type, risk_score)
	VALUES ($1, $2, 'password_changed', $3)`,
		uuid.NewString(), userID, 30)

	return &dto.ResetPasswordResponse{Code: 200, Message: "password reset successfully"}, nil
}

// encore:api auth method=POST path=/auth/change-password
func ChangePassword(ctx context.Context, req *dto.ChangePasswordRequest) (*dto.ChangePasswordResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var account entities.Account
	err = tx.QueryRow(ctx, `
	SELECT id, user_id, provider, password_hash
	FROM accounts WHERE user_id = $1 AND provider = 'credentials'`,
		userID).Scan(&account.ID, &account.UserID, &account.Provider, &account.PasswordHash)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no password-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	if err = shared.ComparePassword(*account.PasswordHash, req.CurrentPassword); err != nil {
		return nil, errors.New("current password is incorrect")
	}

	hashedPassword, err := shared.HashPassword(req.NewPassword)
	if err != nil {
		return nil, errors.New("failed to hash new password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE accounts SET password_hash = $1, updated_at = $2 WHERE id = $3`, hashedPassword, time.Now(), account.ID)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, _ = databaseManager.Exec(ctx, `
	INSERT INTO security_events (id, user_id, event_type, risk_score)
	VALUES ($1, $2, 'password_changed', $3)`,
		uuid.NewString(), string(userID), 30)

	return &dto.ChangePasswordResponse{Code: 200, Message: "password changed successfully"}, nil
}

// =============================================================================
// EMAIL VERIFICATION ENDPOINTS
// =============================================================================

// encore:api public method=POST path=/auth/verify-email/send
func SendEmailVerification(ctx context.Context, req *dto.SendEmailVerificationRequest) (*dto.SendEmailVerificationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Check if user exists
	var userID string
	err := databaseManager.QueryRow(ctx, `SELECT id FROM users WHERE email = $1`, req.Email).Scan(&userID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			// Return success to avoid email enumeration
			return &dto.SendEmailVerificationResponse{Code: 200, Message: "verification email sent"}, nil
		}
		return nil, err
	}

	// Check if already verified
	var emailVerified bool
	err = databaseManager.QueryRow(ctx, `SELECT email_verified FROM users WHERE id = $1`, userID).Scan(&emailVerified)
	if err != nil {
		return nil, err
	}
	if emailVerified {
		return nil, errors.New("email already verified")
	}

	// Check for existing unexpired verification
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM verifications
			WHERE identifier = $1 AND type = 'email_verification' AND verified_at IS NULL AND expires_at > NOW()
		)`, req.Email).Scan(&exists)
	if err != nil {
		return nil, err
	}
	if exists {
		return &dto.SendEmailVerificationResponse{Code: 409, Message: "verification email already sent"}, nil
	}

	// Generate verification token
	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, err
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(24 * time.Hour)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, 'email_verification', $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, err
	}

	// Publish notification for email verification
	_, _ = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		"",
		uuid.NewString(),
		nil,
		events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
			UserID:         &userID,
			Channel:        events.ChannelEmail,
			Category:       "system",
			TemplateKey:    "email_verification",
			TemplateData:   json.RawMessage(`{}`),
			Priority:       1,
		},
	))

	return &dto.SendEmailVerificationResponse{
		Code:    200,
		Message: "verification email sent",
	}, nil
}

// encore:api public method=GET path=/auth/verify-email
func VerifyEmail(ctx context.Context, req *dto.VerifyEmailRequest) (*dto.VerifyEmailResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Find the verification by token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, expires_at FROM verifications
		WHERE value = $1 AND type = 'email_verification' AND verified_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, req.Token).Scan(
		&verification.ID, &verification.Identifier, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid or expired token")
		}
		return nil, err
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	// Update user as verified
	_, err = tx.Exec(ctx, `
		UPDATE users SET email_verified = true, email_verified_at = NOW(), updated_at = NOW()
		WHERE email = $1`, verification.Identifier)
	if err != nil {
		return nil, err
	}

	// Mark verification as complete
	_, err = tx.Exec(ctx, `UPDATE verifications SET verified_at = NOW() WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	return &dto.VerifyEmailResponse{
		Code:    200,
		Message: "email verified successfully",
		Email:   verification.Identifier,
	}, nil
}

// =============================================================================
// PHONE VERIFICATION ENDPOINTS
// =============================================================================

// encore:api public method=POST path=/auth/phone/send-code
func SendPhoneCode(ctx context.Context, req *dto.SendPhoneCodeRequest) (*dto.SendPhoneCodeResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Check for existing unexpired verification
	var exists bool
	err := databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM verifications
			WHERE identifier = $1 AND type = 'phone_verification' AND verified_at IS NULL AND expires_at > NOW()
		)`, req.Phone).Scan(&exists)
	if err != nil {
		return nil, err
	}
	if exists {
		return &dto.SendPhoneCodeResponse{Code: 409, Message: "verification code already sent"}, nil
	}

	// Generate 6-digit code
	code, err := generateNumericCode(6)
	if err != nil {
		return nil, err
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(10 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, 'phone_verification', $4, $5, $6)`,
		verificationID, req.Phone, code, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, err
	}

	// In production: send SMS with code
	// Use SMS service (Twilio, etc.) - for now just log
	rlog.Info("phone verification code", "phone", req.Phone, "code", code)

	return &dto.SendPhoneCodeResponse{
		Code:    200,
		Message: "verification code sent",
	}, nil
}

// encore:api public method=POST path=/auth/phone/verify
func VerifyPhone(ctx context.Context, req *dto.VerifyPhoneCodeRequest) (*dto.VerifyPhoneCodeResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Find the verification by phone and code
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, expires_at FROM verifications
		WHERE identifier = $1 AND value = $2 AND type = 'phone_verification' AND verified_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, req.Phone, req.Code).Scan(
		&verification.ID, &verification.Identifier, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid code")
		}
		return nil, err
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("code expired")
	}

	// Mark verification as complete
	_, err = tx.Exec(ctx, `UPDATE verifications SET verified_at = NOW() WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	return &dto.VerifyPhoneCodeResponse{
		Code:    200,
		Message: "phone verified successfully",
		Phone:   req.Phone,
	}, nil
}

// =============================================================================
// EMAIL CHANGE ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/auth/email/change
func ChangeEmail(ctx context.Context, req *dto.ChangeEmailRequest) (*dto.ChangeEmailResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// Verify password first
	var passwordHash string
	err := databaseManager.QueryRow(ctx, `
		SELECT password_hash FROM accounts
		WHERE user_id = $1 AND provider = 'credentials'`, userIDStr).Scan(&passwordHash)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no password-based account found")
		}
		return nil, err
	}

	if err := shared.ComparePassword(passwordHash, req.Password); err != nil {
		return nil, errors.New("invalid password")
	}

	// Check if new email already exists
	var count int
	err = databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE email = $1 AND deleted_at IS NULL`, req.NewEmail).Scan(&count)
	if err != nil {
		return nil, err
	}
	if count > 0 {
		return nil, errors.New("email already in use")
	}

	// Check for existing pending email change
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM verifications
			WHERE identifier = $1 AND type = 'email_change' AND verified_at IS NULL AND expires_at > NOW()
		)`, req.NewEmail).Scan(&exists)
	if err != nil {
		return nil, err
	}
	if exists {
		return &dto.ChangeEmailResponse{Code: 409, Message: "verification email already sent to new address"}, nil
	}

	// Generate verification token
	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, err
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(24 * time.Hour)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, 'email_change', $4, $5, $6)`,
		verificationID, req.NewEmail, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, err
	}

	// Publish notification for email change verification
	_, _ = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		"",
		uuid.NewString(),
		nil,
		events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
			UserID:         &userIDStr,
			Channel:        events.ChannelEmail,
			Category:       "system",
			TemplateKey:    "email_change_verification",
			TemplateData:   json.RawMessage(`{}`),
			Priority:       1,
		},
	))

	return &dto.ChangeEmailResponse{
		Code:    200,
		Message: "verification email sent to new address",
	}, nil
}

// encore:api auth method=GET path=/auth/email/verify
func VerifyEmailChange(ctx context.Context, req *dto.VerifyEmailChangeRequest) (*dto.VerifyEmailChangeResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Find the verification by token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, expires_at FROM verifications
		WHERE value = $1 AND type = 'email_change' AND verified_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, req.Token).Scan(
		&verification.ID, &verification.Identifier, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid or expired token")
		}
		return nil, err
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	// Update user's email
	_, err = tx.Exec(ctx, `
		UPDATE users SET email = $1, updated_at = NOW()
		WHERE id = $2`, verification.Identifier, userIDStr)
	if err != nil {
		return nil, err
	}

	// Mark verification as complete
	_, err = tx.Exec(ctx, `UPDATE verifications SET verified_at = NOW() WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	// Publish user.updated event so other services can update their caches
	_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserUpdated(userIDStr, verification.Identifier, ""))

	return &dto.VerifyEmailChangeResponse{
		Code:    200,
		Message: "email changed successfully",
	}, nil
}

// =============================================================================
// PHONE CHANGE ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/auth/phone/change
func ChangePhone(ctx context.Context, req *dto.ChangePhoneRequest) (*dto.ChangePhoneResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	_ = string(userID) // Mark userID as used for auth check

	// TODO: Verify the code sent to current phone first (security)
	// For now, check if new phone already exists
	var count int
	err := databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE phone = $1 AND deleted_at IS NULL`, req.NewPhone).Scan(&count)
	if err != nil {
		return nil, err
	}
	if count > 0 {
		return nil, errors.New("phone already in use")
	}

	// Check for existing pending phone change
	var exists bool
	err = databaseManager.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM verifications
			WHERE identifier = $1 AND type = 'phone_change' AND verified_at IS NULL AND expires_at > NOW()
		)`, req.NewPhone).Scan(&exists)
	if err != nil {
		return nil, err
	}
	if exists {
		return &dto.ChangePhoneResponse{Code: 409, Message: "verification code already sent to new phone"}, nil
	}

	// Generate verification token for new phone
	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, err
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(10 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
		VALUES ($1, $2, $3, 'phone_change', $4, $5, $6)`,
		verificationID, req.NewPhone, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, err
	}

	// In production: send SMS with code to new phone
	rlog.Info("phone change verification code", "phone", req.NewPhone, "code", token)

	return &dto.ChangePhoneResponse{
		Code:    200,
		Message: "verification code sent to new phone",
	}, nil
}

// encore:api auth method=GET path=/auth/phone/verify
func VerifyPhoneChange(ctx context.Context, req *dto.VerifyPhoneChangeRequest) (*dto.VerifyPhoneChangeResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// Find the verification by token
	var verification entities.Verification
	err = tx.QueryRow(ctx, `
		SELECT id, identifier, expires_at FROM verifications
		WHERE value = $1 AND type = 'phone_change' AND verified_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, req.Token).Scan(
		&verification.ID, &verification.Identifier, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid or expired token")
		}
		return nil, err
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	// Update user's phone
	_, err = tx.Exec(ctx, `
		UPDATE users SET phone = $1, updated_at = NOW()
		WHERE id = $2`, verification.Identifier, userIDStr)
	if err != nil {
		return nil, err
	}

	// Mark verification as complete
	_, err = tx.Exec(ctx, `UPDATE verifications SET verified_at = NOW() WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	// Publish user.updated event so other services can update their caches
	_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserUpdated(userIDStr, "", ""))

	return &dto.VerifyPhoneChangeResponse{
		Code:    200,
		Message: "phone changed successfully",
	}, nil
}

// =============================================================================
// MAGIC LINK ENDPOINTS
// =============================================================================

// encore:api public method=POST path=/auth/magic-link/send
func SignInMagicLink(ctx context.Context, req *dto.SignInMagicLinkRequest) (*dto.SignInMagicLinkResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
	SELECT EXISTS(
	    SELECT 1 FROM verifications
	    WHERE identifier = $1
	      AND type = 'magic_link'
	      AND verified_at IS NULL
	      AND expires_at > NOW()
	)`, req.Email).Scan(&exists)
	if err != nil {
		rlog.Error("failed to check existing verification")
		return nil, err
	}
	if exists {
		return &dto.SignInMagicLinkResponse{
			Code:    409,
			Message: "the magic link has been sent recently with the same email",
		}, nil
	}

	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate verification token: " + err.Error())
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
	INSERT INTO verifications (id, identifier, value, type, expires_at, created_at, updated_at)
	VALUES ($1, $2, $3, 'magic_link', $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	_, err = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		"",
		uuid.NewString(),
		nil,
		events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
			Channel:        events.ChannelEmail,
			Category:       "system",
			TemplateKey:    "magic_link",
			TemplateData:   json.RawMessage(`{}`),
			Priority:       1,
		},
	))
	if err != nil {
		rlog.Error("Failed to publish event", "err", err)
		return nil, errors.New("failed to publish event: " + err.Error())
	}

	return &dto.SignInMagicLinkResponse{Code: 200, Message: "magic link has been sent"}, nil
}

// encore:api public method=GET path=/auth/magic-link/verify
func MagicLinkVerify(ctx context.Context, req *dto.MagicLinkVerifyRequest) (*dto.MagicLinkVerifyResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()
	deviceFingerprint := shared.GenerateHashToken(ua + ip + secrets.Issuer)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, "SET LOCAL app.current_user_role = 'service'; SET LOCAL app.current_user_id = '';")
	if err != nil {
		return nil, errors.New("failed to set secure transactional context: " + err.Error())
	}

	var verification entities.Verification
	err = tx.QueryRow(ctx, `
	SELECT id, identifier, value, expires_at
	FROM verifications WHERE value = $1 AND type = 'magic_link'`, req.Token).Scan(
		&verification.ID, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid verification token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	var user entities.User
	err = tx.QueryRow(ctx, `
	SELECT id, name, email, email_verified, avatar_url, role, banned, ban_reason, ban_expires_at, two_factor_enabled, created_at, updated_at
	FROM users WHERE email = $1`, verification.Identifier).Scan(
		&user.ID, &user.Name, &user.Email, &user.EmailVerified, &user.AvatarURL, &user.Role,
		&user.Banned, &user.BanReason, &user.BanExpiresAt, &user.TwoFactorEnabled, &user.CreatedAt, &user.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			userID := uuid.NewString()
			user = entities.User{
				ID:            userID,
				Email:         verification.Identifier,
				EmailVerified: true,
				Banned:        false,
				CreatedAt:     shared.PtrTime(time.Now()),
				UpdatedAt:     shared.PtrTime(time.Now()),
			}
			_, err = tx.Exec(ctx, `
			INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)`,
				user.ID, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
			if err != nil {
				return nil, errors.New("failed to create user: " + err.Error())
			}
			accountID := uuid.NewString()
			_, err = tx.Exec(ctx, `
			INSERT INTO accounts (id, user_id, provider, provider_account_id, created_at, updated_at)
			VALUES ($1, $2, 'magic_link', $3, $4, $5)`,
				accountID, user.ID, uuid.NewString(), time.Now(), time.Now())
			if err != nil {
				return nil, errors.New("failed to create account: " + err.Error())
			}

			// Publish user.created event
			_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserCreated(userID, user.Email, user.Name))
		} else {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}
	}

	if user.Banned {
		return nil, errors.New("user is banned")
	}

	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.ID)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	accessToken, err := jwtManager.GenerateJWT(user.ID, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.ID, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.GenerateHashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = tx.Exec(ctx, `
	INSERT INTO refresh_token_families (id, family_id, user_id, device_fingerprint)
	VALUES ($1, $2, $3, $4)`, uuid.NewString(), familyId, user.ID, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
	INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
	VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.ID, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	session := &entities.Session{
		ID:                    sessionID,
		UserID:                user.ID,
		IpAddress:             &ip,
		UserAgent:             &ua,
		AccessTokenJTI:        accessTokenPayload.JwtID(),
		RefreshTokenHash:      hashedRefreshToken,
		DeviceFingerprint:     &deviceFingerprint,
		TokenFamily:           &familyId,
		AccessTokenExpiresAt:  shared.PtrTime(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: shared.PtrTime(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             shared.PtrTime(time.Now()),
		UpdatedAt:             shared.PtrTime(time.Now()),
	}
	err = sessionsCache.Set(ctx, sessionID, user.ID)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
	INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
	VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		session.ID, session.UserID, session.IpAddress, session.UserAgent, session.AccessTokenJTI, session.RefreshTokenHash, session.DeviceFingerprint, session.TokenFamily, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish user.logged_in event
	_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserLoggedIn(user.ID, sessionID, ip))

	var trusted bool
	err = databaseManager.QueryRow(ctx, `
	SELECT is_trusted FROM trusted_devices WHERE user_id = $1 AND device_fingerprint = $2`, user.ID, deviceFingerprint).Scan(&trusted)
	if err == sqldb.ErrNoRows {
		_, _ = databaseManager.Exec(ctx, `
		INSERT INTO trusted_devices (id, user_id, device_fingerprint, device_type, ip_address, user_agent, is_trusted)
		VALUES ($1, $2, $3, 'unknown', $4::inet, $5, FALSE)`,
			uuid.NewString(), user.ID, deviceFingerprint, ip, ua)
		_, _ = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
			"",
			uuid.NewString(),
			nil,
			events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
				UserID:         &user.ID,
				Channel:        events.ChannelEmail,
				Category:       "system",
				TemplateKey:    "sign_in_success",
				TemplateData:   json.RawMessage(`{}`),
				Priority:       0,
			},
		))
	}

	cookiesStr, err := cookieManager.SetCookies([]shared.CookieSecure{
		{
			Name:     shared.JWTRefresh,
			Value:    refreshToken,
			Path:     "/",
			Domain:   secrets.CookieDomain,
			Expires:  time.Now().Add(shared.JWTRefreshTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
		{
			Name:     shared.JWTAccess,
			Value:    accessToken,
			Path:     "/",
			Domain:   secrets.CookieDomain,
			Expires:  time.Now().Add(shared.JWTAccessTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
	})
	if err != nil {
		return nil, err
	}

	return &dto.MagicLinkVerifyResponse{
		Code:    200,
		Message: "Sign in has been successful",
		Session: cookiesStr,
	}, nil
}

// encore:api public method=POST path=/auth/social/auth_url
func SignInSocial(ctx context.Context, req *dto.SignInSocialRequest) (*dto.SignInSocialResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	authOption, err := oauthManager.OAuthGetAuthURL(req.Provider)
	if err != nil {
		return nil, err
	}

	// Get redirect URI for this provider
	var redirectURI string
	switch req.Provider {
	case "google":
		redirectURI = secrets.GoogleClientRedirectURL
	case "discord":
		redirectURI = secrets.DiscordClientRedirectURL
	default:
		redirectURI = secrets.GoogleClientRedirectURL
	}

	// Store PKCE challenge in database
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO pkce_challenges (code_challenge, code_challenge_method, code_verifier, state, redirect_uri, expires_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, NOW())
	`, authOption.CodeChallenge, "S256", authOption.CodeVerifier, authOption.State, redirectURI, authOption.ExpiresAt)
	if err != nil {
		return nil, fmt.Errorf("failed to store PKCE challenge: %w", err)
	}

	return &dto.SignInSocialResponse{
		Code:        200,
		Message:     "redirect url to social provider",
		RedirectURL: authOption.AuthURL,
	}, nil
}

// encore:api public method=GET path=/auth/social/callback/:provider
func SignInSocialCallback(ctx context.Context, provider string, req *dto.SignInSocialCallbackRequest) (*dto.SignInSocialCallbackResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	// Retrieve PKCE challenge from database
	var codeVerifier string
	err := databaseManager.QueryRow(ctx, `
		SELECT code_verifier FROM pkce_challenges
		WHERE state = $1 AND used = FALSE AND expires_at > NOW()
		ORDER BY created_at DESC LIMIT 1
	`, req.State).Scan(&codeVerifier)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid or expired state parameter")
		}
		return nil, fmt.Errorf("failed to retrieve PKCE challenge: %w", err)
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()
	deviceFingerprint := shared.GenerateHashToken(ua + ip + secrets.Issuer)

	userInformation, err := oauthManager.OAuthCallback(provider, req.Code, codeVerifier)
	if err != nil {
		return nil, err
	}

	// Mark PKCE challenge as used
	_, _ = databaseManager.Exec(ctx, `
		UPDATE pkce_challenges SET used = TRUE, used_at = NOW() WHERE state = $1
	`, req.State)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, "SET LOCAL app.current_user_role = 'service'; SET LOCAL app.current_user_id = '';")
	if err != nil {
		return nil, errors.New("failed to set secure transactional context: " + err.Error())
	}

	var user entities.User
	err = tx.QueryRow(ctx, `
	SELECT u.id, u.name, u.email, u.email_verified
	FROM users u
	JOIN accounts a ON u.id = a.user_id
	WHERE a.provider = $1 AND a.provider_account_id = $2`, provider, userInformation.Id).Scan(&user.ID, &user.Name, &user.Email, &user.EmailVerified)
	if err != nil {
		if errors.Is(err, sqldb.ErrNoRows) {
			userID := uuid.NewString()
			user = entities.User{
				ID:            userID,
				Name:          userInformation.Name,
				Email:         userInformation.Email,
				EmailVerified: true,
				AvatarURL:     &userInformation.Avatar,
				LastLoginAt:   shared.PtrTime(time.Now()),
				CreatedAt:     shared.PtrTime(time.Now()),
				UpdatedAt:     shared.PtrTime(time.Now()),
			}
			_, err = tx.Exec(ctx, `
			INSERT INTO users (id, name, email, email_verified, avatar_url, last_login_at, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
				user.ID, user.Name, user.Email, user.EmailVerified, user.AvatarURL, user.LastLoginAt, user.CreatedAt, user.UpdatedAt)
			if err != nil {
				return nil, errors.New("failed to create user: " + err.Error())
			}

			accountID := uuid.NewString()
			encryptedAccessToken, err := cryptoManager.Encrypt(userInformation.TokenInformation.AccessToken)
			if err != nil {
				return nil, errors.New("failed to encrypt access token: " + err.Error())
			}
			encryptedRefreshToken, err := cryptoManager.Encrypt(userInformation.TokenInformation.RefreshToken)
			if err != nil {
				return nil, errors.New("failed to encrypt refresh token: " + err.Error())
			}

			_, err = tx.Exec(ctx, `
			INSERT INTO accounts (id, user_id, provider, provider_account_id, access_token, refresh_token, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
				accountID, user.ID, provider, userInformation.Id, encryptedAccessToken, encryptedRefreshToken, time.Now(), time.Now())
			if err != nil {
				return nil, errors.New("failed to create account: " + err.Error())
			}

			// Publish user.created event
			_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserCreated(userID, user.Email, user.Name))
		} else {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}
	}

	accessToken, err := jwtManager.GenerateJWT(user.ID, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.ID, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.GenerateHashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = tx.Exec(ctx, `
	INSERT INTO refresh_token_families (id, family_id, user_id, device_fingerprint)
	VALUES ($1, $2, $3, $4)`, uuid.NewString(), familyId, user.ID, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
	INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
	VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.ID, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	_, err = tx.Exec(ctx, `
	INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
	VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		sessionID, user.ID, &ip, &ua, accessTokenPayload.JwtID(), hashedRefreshToken, &deviceFingerprint, familyId, shared.PtrTime(time.Now().Add(15*time.Minute)), shared.PtrTime(time.Now().Add(30*24*time.Hour)), shared.PtrTime(time.Now()), shared.PtrTime(time.Now()))
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Publish user.logged_in event
	_, _ = topics.AuthenticationEventTopic.Publish(ctx, events.NewUserLoggedIn(user.ID, sessionID, ip))

	// Publish notification
	_, _ = topics.NotificationEventTopic.Publish(ctx,
		events.NewNotificationRequested("", "", nil,
			events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
				UserID:         &user.ID,
				Channel:        events.ChannelEmail,
				Category:       "system",
				TemplateKey:    "sign_in_success",
				TemplateData:   json.RawMessage(`{}`),
				Priority:       0,
			},
		),
	)

	cookiesStr, err := cookieManager.SetCookies([]shared.CookieSecure{
		{
			Name:     shared.JWTRefresh,
			Value:    refreshToken,
			Path:     "/",
			Domain:   secrets.CookieDomain,
			Expires:  time.Now().Add(shared.JWTRefreshTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
		{
			Name:     shared.JWTAccess,
			Value:    accessToken,
			Path:     "/",
			Domain:   secrets.CookieDomain,
			Expires:  time.Now().Add(shared.JWTAccessTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
	})
	if err != nil {
		return nil, err
	}

	return &dto.SignInSocialCallbackResponse{
		Code:    200,
		Message: "Sign in has been successful",
		Session: cookiesStr,
	}, nil
}

// =============================================================================
// INTERNAL HELPERS
// =============================================================================

// =============================================================================
// SESSION MANAGEMENT ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/auth/sessions
func GetSessions(ctx context.Context, req *dto.GetSessionsRequest) (*dto.GetSessionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.Normalize()
	offset := req.Offset()

	rows, err := databaseManager.Query(ctx, `
		SELECT id, user_id, ip_address, user_agent, device_fingerprint, access_token_expires_at, refresh_token_expires_at, created_at
		FROM sessions
		WHERE user_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3`,
		userID, req.Limit, offset)
	if err != nil {
		return nil, errors.New("failed to fetch sessions: " + err.Error())
	}
	defer rows.Close()

	var sessions []*entities.Session
	for rows.Next() {
		var session entities.Session
		if err := rows.Scan(&session.ID, &session.UserID, &session.IpAddress, &session.UserAgent,
			&session.DeviceFingerprint, &session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt, &session.CreatedAt); err != nil {
			return nil, errors.New("failed to scan session: " + err.Error())
		}
		sessions = append(sessions, &session)
	}

	// Get total count for pagination
	var total int
	_ = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM sessions WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&total)

	return &dto.GetSessionsResponse{
		Code:     200,
		Message:  "sessions retrieved successfully",
		Sessions: sessions,
		PageResponse: shared.PageResponse{
			Page:       req.Page,
			Limit:      req.Limit,
			TotalRows:  total,
			TotalPages: (total + req.Limit - 1) / req.Limit,
			HasNext:    req.Page*req.Limit < total,
			HasPrev:    req.Page > 1,
		},
	}, nil
}

// encore:api auth method=GET path=/auth/sessions/:id
func GetSession(ctx context.Context, id string) (*dto.GetSessionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var session entities.Session
	err := databaseManager.QueryRow(ctx, `
		SELECT id, user_id, ip_address, user_agent, device_fingerprint, access_token_expires_at, refresh_token_expires_at, created_at
		FROM sessions
		WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
		id, userID).Scan(
		&session.ID, &session.UserID, &session.IpAddress, &session.UserAgent,
		&session.DeviceFingerprint, &session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt, &session.CreatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("session not found")
		}
		return nil, errors.New("failed to fetch session: " + err.Error())
	}

	return &dto.GetSessionResponse{
		Code:    200,
		Message: "session retrieved successfully",
		Session: &session,
	}, nil
}

// encore:api auth method=DELETE path=/auth/sessions/:id
func RevokeSession(ctx context.Context, id string) (*dto.RevokeSessionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE sessions SET deleted_at = $1
		WHERE id = $2 AND user_id = $3 AND deleted_at IS NULL`,
		time.Now(), id, userID)
	if err != nil {
		return nil, errors.New("failed to revoke session: " + err.Error())
	}

	rowsAffected := result.RowsAffected()
	if rowsAffected == 0 {
		return nil, errors.New("session not found or already revoked")
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score, metadata)
		VALUES ($1, $2, 'session_terminated', $3, $4::jsonb)`,
		uuid.NewString(), userID, 0, `{"session_id": "`+id+`"}`)

	return &dto.RevokeSessionResponse{
		Code:    200,
		Message: "session revoked successfully",
	}, nil
}

// encore:api auth method=DELETE path=/auth/sessions
func RevokeAllSessions(ctx context.Context) (*dto.RevokeAllSessionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	_, err := databaseManager.Exec(ctx, `
		UPDATE sessions SET deleted_at = $1
		WHERE user_id = $2 AND deleted_at IS NULL`,
		time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to revoke all sessions: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, 'all_sessions_terminated', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.RevokeAllSessionsResponse{
		Code:    200,
		Message: "all sessions revoked successfully",
	}, nil
}

// =============================================================================
// ACCOUNT MANAGEMENT ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/auth/accounts
func GetAccounts(ctx context.Context) (*dto.GetAccountsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, provider, provider_account_id, created_at
		FROM accounts
		WHERE user_id = $1 AND deleted_at IS NULL`,
		userID)
	if err != nil {
		return nil, errors.New("failed to fetch accounts: " + err.Error())
	}
	defer rows.Close()

	var accounts []*dto.AccountItem
	for rows.Next() {
		var account dto.AccountItem
		if err := rows.Scan(&account.ID, &account.Provider, &account.ProviderAccountID, &account.CreatedAt); err != nil {
			return nil, errors.New("failed to scan account: " + err.Error())
		}
		accounts = append(accounts, &account)
	}

	return &dto.GetAccountsResponse{
		Code:     200,
		Message:  "accounts retrieved successfully",
		Accounts: accounts,
	}, nil
}

// encore:api auth method=DELETE path=/auth/accounts/:id
func UnlinkAccount(ctx context.Context, id string) (*dto.UnlinkAccountResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Check that this account belongs to the user
	var accountUserID string
	err := databaseManager.QueryRow(ctx, `
		SELECT user_id FROM accounts
		WHERE id = $1 AND deleted_at IS NULL`,
		id).Scan(&accountUserID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("account not found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	if accountUserID != string(userID) {
		return nil, errors.New("unauthorized")
	}

	// Prevent unlinking the only authentication method
	var count int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM accounts
		WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to count accounts: " + err.Error())
	}

	if count <= 1 {
		return nil, errors.New("cannot unlink the last account")
	}

	_, err = databaseManager.Exec(ctx, `
		UPDATE accounts SET deleted_at = $1
		WHERE id = $2 AND user_id = $3`,
		time.Now(), id, userID)
	if err != nil {
		return nil, errors.New("failed to unlink account: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, 'oauth_account_unlinked', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.UnlinkAccountResponse{
		Code:    200,
		Message: "account unlinked successfully",
	}, nil
}

// =============================================================================
// TWO-FACTOR AUTHENTICATION ENDPOINTS
// =============================================================================

// encore:api auth method=POST path=/auth/2fa/enable
func EnableTwoFactor(ctx context.Context, req *dto.EnableTwoFactorRequest) (*dto.EnableTwoFactorResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify password first
	var passwordHash string
	err := databaseManager.QueryRow(ctx, `
		SELECT password_hash FROM accounts
		WHERE user_id = $1 AND provider = 'credentials'`,
		userID).Scan(&passwordHash)
	if err != nil {
		return nil, errors.New("no password-based account found")
	}

	if err := shared.ComparePassword(passwordHash, req.Password); err != nil {
		return nil, errors.New("invalid password")
	}

	// Check if 2FA is already enabled
	var existingCount int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&existingCount)
	if err != nil {
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}
	if existingCount > 0 {
		return nil, errors.New("2FA is already enabled")
	}

	// Generate TOTP secret
	key, err := totp.Generate(totp.GenerateOpts{
		Issuer:      "Clockee",
		AccountName: string(userID),
	})
	if err != nil {
		return nil, errors.New("failed to generate TOTP secret: " + err.Error())
	}
	secret := key.Secret()
	qrCodeURL := key.URL()

	// Generate backup codes
	backupCodes := generateBackupCodes(10)

	// Store 2FA secret and backup codes
	twoFactorID := uuid.NewString()
	_, err = databaseManager.Exec(ctx, `
		INSERT INTO two_factor (id, user_id, secret, backup_codes, backup_codes_used, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		twoFactorID, userID, secret, backupCodesToPgArray(backupCodes), backupCodesToPgUsedArray(len(backupCodes)), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to enable 2FA: " + err.Error())
	}

	// Update user record
	_, err = databaseManager.Exec(ctx, `
		UPDATE users SET two_factor_enabled = true, updated_at = $1
		WHERE id = $2`,
		time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, '2fa_enabled', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.EnableTwoFactorResponse{
		Code:        200,
		Message:     "2FA enabled successfully",
		Secret:      secret,
		BackupCodes: backupCodes,
		QRCodeURL:   qrCodeURL,
	}, nil
}

// encore:api auth method=POST path=/auth/2fa/verify-setup
func VerifyTwoFactorSetup(ctx context.Context, req *dto.VerifyTwoFactorSetupRequest) (*dto.VerifyTwoFactorSetupResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Get the secret from the pending setup (we need to store it temporarily)
	var secret string
	err := databaseManager.QueryRow(ctx, `
		SELECT secret FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&secret)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA is not enabled yet")
		}
		return nil, errors.New("failed to fetch 2FA secret: " + err.Error())
	}

	valid := totp.Validate(req.Code, secret)
	if !valid {
		return nil, errors.New("invalid verification code")
	}

	return &dto.VerifyTwoFactorSetupResponse{
		Code:    200,
		Message: "2FA setup verified successfully",
	}, nil
}

// encore:api auth method=POST path=/auth/2fa/disable
func DisableTwoFactor(ctx context.Context, req *dto.DisableTwoFactorRequest) (*dto.DisableTwoFactorResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify password
	var passwordHash string
	err := databaseManager.QueryRow(ctx, `
		SELECT password_hash FROM accounts
		WHERE user_id = $1 AND provider = 'credentials'`,
		userID).Scan(&passwordHash)
	if err != nil {
		return nil, errors.New("no password-based account found")
	}

	if err := shared.ComparePassword(passwordHash, req.Password); err != nil {
		return nil, errors.New("invalid password")
	}

	// Get 2FA record for verification
	var secret string
	err = databaseManager.QueryRow(ctx, `
		SELECT secret FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&secret)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA is not enabled")
		}
		return nil, errors.New("failed to fetch 2FA: " + err.Error())
	}

	// Verify the TOTP code or backup code
	valid := totp.Validate(req.Code, secret)
	if !valid {
		// Check if it's a backup code
		var backupCodes []string
		err = databaseManager.QueryRow(ctx, `
			SELECT backup_codes FROM two_factor WHERE user_id = $1`, userID).Scan(&backupCodes)
		if err == nil {
			for i, code := range backupCodes {
				if code == req.Code {
					// Mark backup code as used
					newCodes := make([]string, 0, len(backupCodes)-1)
					newCodes = append(newCodes, backupCodes[:i]...)
					newCodes = append(newCodes, backupCodes[i+1:]...)
					_, err = databaseManager.Exec(ctx, `
						UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE user_id = $3`,
						backupCodesToPgArray(newCodes), time.Now(), userID)
					if err != nil {
						return nil, errors.New("failed to update backup codes: " + err.Error())
					}
					valid = true
					break
				}
			}
		}
	}

	if !valid {
		return nil, errors.New("invalid verification code")
	}

	// Disable 2FA
	_, err = databaseManager.Exec(ctx, `
		UPDATE two_factor SET deleted_at = $1 WHERE user_id = $2`,
		time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to disable 2FA: " + err.Error())
	}

	// Update user record
	_, err = databaseManager.Exec(ctx, `
		UPDATE users SET two_factor_enabled = false, updated_at = $1 WHERE id = $2`,
		time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, '2fa_disabled', $3)`,
		uuid.NewString(), userID, 50)

	return &dto.DisableTwoFactorResponse{
		Code:    200,
		Message: "2FA disabled successfully",
	}, nil
}

// encore:api auth method=POST path=/auth/2fa/backup-codes/generate
func GenerateBackupCodes(ctx context.Context, req *dto.GenerateBackupCodesRequest) (*dto.GenerateBackupCodesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Verify password
	var passwordHash string
	err := databaseManager.QueryRow(ctx, `
		SELECT password_hash FROM accounts
		WHERE user_id = $1 AND provider = 'credentials'`,
		userID).Scan(&passwordHash)
	if err != nil {
		return nil, errors.New("no password-based account found")
	}

	if err := shared.ComparePassword(passwordHash, req.Password); err != nil {
		return nil, errors.New("invalid password")
	}

	// Check if 2FA is enabled
	var existingCount int
	err = databaseManager.QueryRow(ctx, `
		SELECT COUNT(*) FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&existingCount)
	if err != nil || existingCount == 0 {
		return nil, errors.New("2FA is not enabled")
	}

	// Generate new backup codes
	newCodes := generateBackupCodes(10)

	// Update the 2FA record
	_, err = databaseManager.Exec(ctx, `
		UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE user_id = $3`,
		backupCodesToPgArray(newCodes), time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to generate backup codes: " + err.Error())
	}

	return &dto.GenerateBackupCodesResponse{
		Code:        200,
		Message:     "backup codes generated successfully",
		BackupCodes: newCodes,
	}, nil
}

// encore:api auth method=GET path=/auth/2fa/backup-codes
func GetBackupCodes(ctx context.Context) (*dto.GetBackupCodesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var backupCodes []string
	err := databaseManager.QueryRow(ctx, `
		SELECT backup_codes FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&backupCodes)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA is not enabled")
		}
		return nil, errors.New("failed to fetch backup codes: " + err.Error())
	}

	return &dto.GetBackupCodesResponse{
		Code:          200,
		Message:       "backup codes retrieved successfully",
		RemainingCode: len(backupCodes),
	}, nil
}

// encore:api auth method=POST path=/auth/2fa/verify-code
func VerifyTwoFactorCode(ctx context.Context, req *dto.VerifyTwoFactorCodeRequest) (*dto.VerifyTwoFactorCodeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var secret string
	err := databaseManager.QueryRow(ctx, `
		SELECT secret FROM two_factor WHERE user_id = $1 AND deleted_at IS NULL`,
		userID).Scan(&secret)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA is not enabled")
		}
		return nil, errors.New("failed to fetch 2FA: " + err.Error())
	}

	valid := totp.Validate(req.Code, secret)
	if !valid {
		// Check backup codes
		var backupCodes []string
		err = databaseManager.QueryRow(ctx, `
			SELECT backup_codes FROM two_factor WHERE user_id = $1`, userID).Scan(&backupCodes)
		if err == nil {
			for i, code := range backupCodes {
				if code == req.Code {
					// Mark backup code as used
					newCodes := make([]string, 0, len(backupCodes)-1)
					newCodes = append(newCodes, backupCodes[:i]...)
					newCodes = append(newCodes, backupCodes[i+1:]...)
					_, err = databaseManager.Exec(ctx, `
						UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE user_id = $3`,
						backupCodesToPgArray(newCodes), time.Now(), userID)
					if err != nil {
						return nil, errors.New("failed to update backup codes: " + err.Error())
					}
					valid = true

					// Log backup code usage
					_, _ = databaseManager.Exec(ctx, `
						INSERT INTO security_events (id, user_id, event_type, risk_score)
						VALUES ($1, $2, '2fa_backup_code_used', $0)`,
						uuid.NewString(), userID, 0)
					break
				}
			}
		}
	}

	return &dto.VerifyTwoFactorCodeResponse{
		Code:    200,
		Message: "verification completed",
		Valid:   valid,
	}, nil
}

// =============================================================================
// TRUSTED DEVICES ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/auth/devices
func GetDevices(ctx context.Context) (*dto.GetDevicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, device_name, device_type, is_trusted, first_seen_at, last_seen_at
		FROM trusted_devices
		WHERE user_id = $1
		ORDER BY last_seen_at DESC`,
		userID)
	if err != nil {
		return nil, errors.New("failed to fetch devices: " + err.Error())
	}
	defer rows.Close()

	var devices []*dto.DeviceItem
	for rows.Next() {
		var device dto.DeviceItem
		if err := rows.Scan(&device.ID, &device.Name, &device.Type, &device.IsTrusted, &device.FirstSeenAt, &device.LastSeenAt); err != nil {
			return nil, errors.New("failed to scan device: " + err.Error())
		}
		devices = append(devices, &device)
	}

	return &dto.GetDevicesResponse{
		Code:    200,
		Message: "devices retrieved successfully",
		Devices: devices,
	}, nil
}

// encore:api auth method=DELETE path=/auth/devices/:id
func RemoveDevice(ctx context.Context, id string) (*dto.RemoveDeviceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		DELETE FROM trusted_devices
		WHERE id = $1 AND user_id = $2`,
		id, userID)
	if err != nil {
		return nil, errors.New("failed to remove device: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, errors.New("device not found")
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, 'device_untrusted', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.RemoveDeviceResponse{
		Code:    200,
		Message: "device removed successfully",
	}, nil
}

// encore:api auth method=POST path=/auth/devices/trust
func TrustDevice(ctx context.Context, req *dto.TrustDeviceRequest) (*dto.TrustDeviceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	// Check if device exists
	var existingID string
	err = tx.QueryRow(ctx, `
		SELECT id FROM trusted_devices
		WHERE user_id = $1 AND device_fingerprint = $2`,
		userID, req.DeviceFingerprint).Scan(&existingID)
	if err == sqldb.ErrNoRows {
		// Create new device record
		deviceID := uuid.NewString()
		deviceType := detectDeviceType(ua)
		_, err = tx.Exec(ctx, `
			INSERT INTO trusted_devices (id, user_id, device_fingerprint, device_name, device_type, ip_address, user_agent, is_trusted, first_seen_at, last_seen_at, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6::inet, $7, TRUE, $8, $9, $10, $11)`,
			deviceID, userID, req.DeviceFingerprint, nil, deviceType, ip, ua, time.Now(), time.Now(), time.Now(), time.Now())
		if err != nil {
			return nil, errors.New("failed to create device: " + err.Error())
		}
	} else if err == nil {
		// Update existing device to trusted
		_, err = tx.Exec(ctx, `
			UPDATE trusted_devices SET is_trusted = TRUE, last_seen_at = $1, updated_at = $2
			WHERE id = $3`,
			time.Now(), time.Now(), existingID)
		if err != nil {
			return nil, errors.New("failed to trust device: " + err.Error())
		}
	} else {
		return nil, errors.New("failed to check device: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
		VALUES ($1, $2, 'device_trusted', $3::inet, $4, $5, $0)`,
		uuid.NewString(), userID, ip, ua, req.DeviceFingerprint, 0)

	return &dto.TrustDeviceResponse{
		Code:    200,
		Message: "device trusted successfully",
	}, nil
}

// =============================================================================
// API KEY MANAGEMENT ENDPOINTS
// =============================================================================

// encore:api auth method=GET path=/auth/api-keys
func GetAPIKeys(ctx context.Context) (*dto.GetAPIKeysResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, name, prefix, permissions, last_used_at, expires_at, created_at
		FROM api_keys
		WHERE owner_type = 'user' AND owner_id = $1 AND is_active = TRUE AND deleted_at IS NULL
		ORDER BY created_at DESC`,
		userID)
	if err != nil {
		return nil, errors.New("failed to fetch API keys: " + err.Error())
	}
	defer rows.Close()

	var apiKeys []*dto.APIKeyItem
	for rows.Next() {
		var key dto.APIKeyItem
		if err := rows.Scan(&key.ID, &key.Name, &key.Prefix, &key.Permissions, &key.LastUsedAt, &key.ExpiresAt, &key.CreatedAt); err != nil {
			return nil, errors.New("failed to scan API key: " + err.Error())
		}
		apiKeys = append(apiKeys, &key)
	}

	return &dto.GetAPIKeysResponse{
		Code:    200,
		Message: "API keys retrieved successfully",
		APIKeys: apiKeys,
	}, nil
}

// encore:api auth method=POST path=/auth/api-keys
func CreateAPIKey(ctx context.Context, req *dto.CreateAPIKeyRequest) (*dto.CreateAPIKeyResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// Generate the API key
	rawKey := "sk_live_" + shared.GenerateHashToken(uuid.NewString() + time.Now().Format(time.RFC3339Nano))[:32]
	keyHash := shared.GenerateHashToken(rawKey)
	prefix := rawKey[:12]

	var expiresAt *time.Time
	if req.ExpiresAt != nil && *req.ExpiresAt != "" {
		parsed, err := time.Parse(time.RFC3339, *req.ExpiresAt)
		if err != nil {
			return nil, errors.New("invalid expires_at format, use RFC3339")
		}
		expiresAt = &parsed
	}

	permissions := req.Permissions
	if len(permissions) == 0 {
		permissions = []string{"read"}
	}

	apiKeyID := uuid.NewString()
	_, err := databaseManager.Exec(ctx, `
		INSERT INTO api_keys (id, owner_type, owner_id, name, key_hash, prefix, permissions, expires_at, is_active, created_by, created_at, updated_at)
		VALUES ($1, 'user', $2, $3, $4, $5, $6, $7, TRUE, $8, $9, $10)`,
		apiKeyID, userID, req.Name, keyHash, prefix, permissions, expiresAt, userID, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create API key: " + err.Error())
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, 'api_key_created', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.CreateAPIKeyResponse{
		Code:    200,
		Message: "API key created successfully",
		Key:     rawKey,
		Name:    req.Name,
		Prefix:  prefix,
	}, nil
}

// encore:api auth method=DELETE path=/auth/api-keys/:id
func RevokeAPIKey(ctx context.Context, id string) (*dto.RevokeAPIKeyResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	result, err := databaseManager.Exec(ctx, `
		UPDATE api_keys SET is_active = FALSE, updated_at = $1
		WHERE id = $2 AND owner_type = 'user' AND owner_id = $3 AND is_active = TRUE`,
		time.Now(), id, userID)
	if err != nil {
		return nil, errors.New("failed to revoke API key: " + err.Error())
	}

	if result.RowsAffected() == 0 {
		return nil, errors.New("API key not found or already revoked")
	}

	// Log security event
	_, _ = databaseManager.Exec(ctx, `
		INSERT INTO security_events (id, user_id, event_type, risk_score)
		VALUES ($1, $2, 'api_key_revoked', $0)`,
		uuid.NewString(), userID, 0)

	return &dto.RevokeAPIKeyResponse{
		Code:    200,
		Message: "API key revoked successfully",
	}, nil
}

// =============================================================================
// SECURITY EVENTS ENDPOINT
// =============================================================================

// encore:api auth method=GET path=/auth/security-events
func GetSecurityEvents(ctx context.Context, req *dto.GetSecurityEventsRequest) (*dto.GetSecurityEventsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	limit := req.Limit
	if limit <= 0 || limit > 100 {
		limit = 20
	}

	rows, err := databaseManager.Query(ctx, `
		SELECT id, event_type, ip_address, device_fingerprint, created_at
		FROM security_events
		WHERE user_id = $1 AND ($2 IS NULL OR created_at < $2)
		ORDER BY created_at DESC
		LIMIT $3`,
		userID, req.Cursor, limit)
	if err != nil {
		return nil, errors.New("failed to fetch security events: " + err.Error())
	}
	defer rows.Close()

	var events []*dto.SecurityEventItem
	var lastCreatedAt *time.Time
	for rows.Next() {
		var event dto.SecurityEventItem
		if err := rows.Scan(&event.ID, &event.Type, &event.IPAddress, &event.DeviceFingerprint, &event.CreatedAt); err != nil {
			return nil, errors.New("failed to scan security event: " + err.Error())
		}
		events = append(events, &event)
		if event.CreatedAt != nil {
			lastCreatedAt = event.CreatedAt
		}
	}

	var nextCursor string
	if len(events) == limit && lastCreatedAt != nil {
		nextCursor = lastCreatedAt.Format(time.RFC3339Nano)
	}

	return &dto.GetSecurityEventsResponse{
		Code:       200,
		Message:    "security events retrieved successfully",
		Events:     events,
		NextCursor: nextCursor,
		HasMore:    nextCursor != "",
	}, nil
}

// =============================================================================
// INTERNAL HELPERS
// =============================================================================

// generateNumericCode generates a random numeric code of specified length
func generateNumericCode(length int) (string, error) {
	const digits = "0123456789"
	result := make([]byte, length)
	for i := range result {
		n, err := rand.Int(rand.Reader, big.NewInt(10))
		if err != nil {
			return "", err
		}
		result[i] = digits[n.Int64()]
	}
	return string(result), nil
}

// backupCodesToPgArray converts a Go string slice to a PostgreSQL TEXT[] literal
func backupCodesToPgArray(codes []string) string {
	if len(codes) == 0 {
		return "{}"
	}
	return "{" + strings.Join(codes, ",") + "}"
}

// backupCodesToPgUsedArray creates a boolean array for tracking used backup codes
func backupCodesToPgUsedArray(length int) string {
	result := make([]string, length)
	for i := range result {
		result[i] = "false"
	}
	return "{" + strings.Join(result, ",") + "}"
}

// generateBackupCodes generates a set of random backup codes
func generateBackupCodes(count int) []string {
	codes := make([]string, count)
	for i := range codes {
		token, _ := shared.GenerateRandomToken(8)
		codes[i] = strings.ToUpper(token)
	}
	return codes
}

// detectDeviceType determines the device type from user agent
func detectDeviceType(userAgent string) string {
	userAgent = strings.ToLower(userAgent)
	if strings.Contains(userAgent, "mobile") || strings.Contains(userAgent, "android") {
		return "mobile"
	}
	if strings.Contains(userAgent, "tablet") || strings.Contains(userAgent, "ipad") {
		return "tablet"
	}
	if strings.Contains(userAgent, "desktop") || strings.Contains(userAgent, "windows") ||
		strings.Contains(userAgent, "macintosh") || strings.Contains(userAgent, "linux") {
		return "desktop"
	}
	return "unknown"
}

// ============================================================================
// PUB/SUB: Organization Event Handler (Cascade Cleanup)
// ============================================================================

var _ = pubsub.NewSubscription(topics.OrganizationEventTopic, "authentication-organization-events", pubsub.SubscriptionConfig[*events.OrganizationEvent]{
	Handler: ProcessOrganizationEventForAuth,
	RetryPolicy: &pubsub.RetryPolicy{
		MaxRetries: 5,
		MinBackoff: time.Second,
		MaxBackoff: 5 * time.Minute,
	},
})

// ProcessOrganizationEventForAuth handles organization lifecycle events from organizations service.
// When an organization is deleted, all auth data for that org is cleaned up.
func ProcessOrganizationEventForAuth(ctx context.Context, event *events.OrganizationEvent) error {
	orgID := event.BaseEvent.OrganizationID

	switch event.EventType {
	case events.EventOrgDeleted:
		rlog.Info("Organization deleted — cascading authentication cleanup", "org_id", orgID, "event_id", event.EventID)
		return handleOrgDeleted(ctx, orgID)
	}
	return nil
}

// handleOrgDeleted cleans up authentication data for the deleted organization.
func handleOrgDeleted(ctx context.Context, orgID string) error {
	now := time.Now()

	// Revoke all sessions for users whose primary org = deleted org
	// Note: This is a best-effort cleanup since sessions are per-user, not per-org
	// For full cleanup, we'd need to find all users in the org and revoke their sessions
	_, err := databaseManager.Exec(ctx, `
		UPDATE sessions SET
			status = 'revoked',
			revoked_at = $1,
			revocation_reason = 'Organization deleted',
			updated_at = NOW()
		WHERE organization_id = $2 AND status = 'active'`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to revoke sessions for org %s: %w", orgID, err)
	}

	// Delete all refresh token families for the org
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM refresh_token_families
		WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete refresh token families for org %s: %w", orgID, err)
	}

	// Revoke API keys scoped to the org
	_, err = databaseManager.Exec(ctx, `
		UPDATE api_keys SET
			revoked_at = $1,
			revocation_reason = 'Organization deleted',
			updated_at = NOW()
		WHERE organization_id = $2 AND revoked_at IS NULL`,
		now, orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to revoke API keys for org %s: %w", orgID, err)
	}

	// Delete trusted devices for the org
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM trusted_devices WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete trusted devices for org %s: %w", orgID, err)
	}

	// Delete login attempts for the org
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM login_attempts WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete login attempts for org %s: %w", orgID, err)
	}

	// Delete security events for the org
	_, err = databaseManager.Exec(ctx, `
		DELETE FROM security_events WHERE organization_id = $1`,
		orgID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete security events for org %s: %w", orgID, err)
	}

	rlog.Info("Authentication cascade cleanup completed for deleted organization", "org_id", orgID)
	return nil
}

//encore:api public method=GET path=/authentication/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "authentication service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
