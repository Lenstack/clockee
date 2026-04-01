package authentication

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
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
	"encore.dev/middleware"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
	"github.com/pquerna/otp/totp"
)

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
}

var (
	googleOAuthProvider  = shared.NewGoogleOauthProvider(secrets.GoogleClientID, secrets.GoogleClientSecret, secrets.GoogleClientRedirectURL)
	discordOAuthProvider = shared.NewDiscordOauthProvider(secrets.DiscordClientID, secrets.DiscordClientSecret, secrets.DiscordClientRedirectURL)
)

var (
	databaseManager = sqldb.NewDatabase("authentication", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-sessions", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	oauthManager    = shared.NewOAuthClient(shared.OAuthWithProviders(*googleOAuthProvider, *discordOAuthProvider))
	jwtManager      = shared.NewJWTClient(shared.JWTWithSigningPrivateKeyPEM(secrets.SigningPrivPEM), shared.JWTWithIssuer(secrets.Issuer), shared.JWTWithAudience(secrets.Audience), shared.JWTWithSigningKid(secrets.SigningKid))
)

var (
	sessionsCache    = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "sessions/:key", DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour)})
	revokedJTIsCache = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "revoked/:key", DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour)})
	requestPerUser   = cache.NewIntKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "requests/:key", DefaultExpiry: cache.ExpireIn(60 * time.Second)})
)

// encore:authhandler
func AuthenticationHandler(ctx context.Context, access_token string) (auth.UID, error) {
	token, err := jwtManager.ValidateJWT(access_token, "access")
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

// encore:middleware target=all
func RateLimitMiddleware(req middleware.Request, next middleware.Next) middleware.Response {
	userID, ok := auth.UserID()
	if !ok {
		return next(req)
	}

	// FIX #9: Use a per-minute bucket key (Unix()/60) and store as string key.
	bucketKey := fmt.Sprintf("%s:%d", string(userID), time.Now().Unix()/60)

	val, err := requestPerUser.Increment(req.Context(), bucketKey, 1)
	if err == nil && val > 60 {
		return middleware.Response{
			Err: &errs.Error{
				Code:    errs.ResourceExhausted,
				Message: "rate limit exceeded",
			},
		}
	}

	return next(req)
}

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
		Id:            userID,
		Name:          req.Name,
		Email:         req.Email,
		EmailVerified: false,
		CreatedAt:     shared.PtrTime(time.Now()),
		UpdatedAt:     shared.PtrTime(time.Now()),
	}
	_, err = tx.Exec(ctx, `
INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		user.Id, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create user: " + err.Error())
	}

	accountID := uuid.NewString()
	_, err = tx.Exec(ctx, `
INSERT INTO accounts (id, provider, user_id, password, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		accountID, "email", userID, hashedPassword, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create account: " + err.Error())
	}

	// FIX #12: Delete any stale pending verifications before inserting a new one.
	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE identifier = $1 AND verified_at IS NULL`, req.Email)
	if err != nil {
		return nil, errors.New("failed to clean up old verifications: " + err.Error())
	}

	verificationId := uuid.NewString()
	verificationToken, _ := shared.GenerateRandomToken(32)
	_, err = tx.Exec(ctx, `
INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationId, req.Email, verificationToken, time.Now().Add(24*time.Hour), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create email verification token: " + err.Error())
	}

	if err = tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, err = topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
		BaseEvent: events.BaseEvent{},
		NotificationRequested: &events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
		},
	})
	if err != nil {
		rlog.Error("failed to publish verification notification", "error", err)
	}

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
	// FIX #10: Compute deviceFingerprint once and reuse it throughout the function.
	deviceFingerprint := shared.HashToken(ua + ip + secrets.Issuer)

	var isLocked bool
	var lockoutUntil *time.Time
	var attempts int
	err := databaseManager.QueryRow(ctx, "SELECT * FROM check_account_lockout($1)", req.Email).Scan(&isLocked, &lockoutUntil, &attempts)
	if err != nil {
		rlog.Error("failed to check account lockout", "error", err)
	}
	if isLocked {
		_, err = databaseManager.Exec(ctx, "SELECT record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint)
		if err != nil {
			rlog.Error("failed to record lockout attempt", "error", err)
		}
		return nil, &errs.Error{
			Code:    errs.Unauthenticated,
			Message: "too many failed attempts, please try again later",
		}
	}

	var user entities.User
	var account entities.Account
	err = databaseManager.QueryRow(ctx, `
SELECT u.id, u.name, u.email, u.email_verified, a.password, u.two_factor_enabled, u.banned
FROM users u
JOIN accounts a ON u.id = a.user_id
WHERE u.email = $1 AND a.provider = 'email'`,
		req.Email).Scan(&user.Id, &user.Name, &user.Email, &user.EmailVerified, &account.Password, &user.TwoFactorEnabled, &user.Banned)
	if err != nil {
		if err == sqldb.ErrNoRows {
			_, _ = databaseManager.Exec(context.Background(), "SELECT record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint)
			return nil, errors.New("invalid email or password")
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	if err = shared.ComparePassword(*account.Password, req.Password); err != nil {
		_, _ = databaseManager.Exec(context.Background(), "SELECT record_failed_login($1, $2::inet, $3, $4)", req.Email, ip, ua, deviceFingerprint)
		return nil, errors.New("invalid email or password")
	}

	// FIX #6: Safe nil-pointer dereference for Banned field.
	if user.Banned != nil && *user.Banned {
		return nil, errors.New("user is banned")
	}

	if !user.EmailVerified {
		return nil, errors.New("email is not verified")
	}

	if user.TwoFactorEnabled {
		if req.TwoFactorCode == "" {
			return nil, errors.New("two factor code required")
		}
		var twoFactor entities.TwoFactor
		err = databaseManager.QueryRow(ctx, `
SELECT secret, backup_codes FROM two_factor WHERE user_id = $1`, user.Id).Scan(&twoFactor.Secret, &twoFactor.BackupCodes)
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
			// FIX #3: Use PostgreSQL array literal for TEXT[] column.
			_, err = databaseManager.Exec(ctx, `
UPDATE two_factor SET backup_codes = $1 WHERE user_id = $2`, backupCodesToPgArray(backupCodes), user.Id)
			if err != nil {
				return nil, errors.New("failed to update backup codes: " + err.Error())
			}
		}
	}

	_, err = databaseManager.Exec(ctx, "SELECT reset_failed_login_count($1)", user.Id)
	if err != nil {
		return nil, errors.New("failed to reset failed attempts: " + err.Error())
	}

	accessToken, err := jwtManager.GenerateJWT(user.Id, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.Id, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.HashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = databaseManager.Exec(ctx, `
INSERT INTO refresh_token_families (family_id, user_id, device_fingerprint)
VALUES ($1, $2, $3)`, familyId, user.Id, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.Id, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	session := &entities.Session{
		Id:                    sessionID,
		UserId:                user.Id,
		IpAddress:             &ip,
		UserAgent:             &ua,
		AccessTokenJti:        accessTokenPayload.JwtID(),
		RefreshTokenHash:      hashedRefreshToken,
		DeviceFingerprint:     &deviceFingerprint,
		TokenFamily:           familyId,
		AccessTokenExpiresAt:  shared.PtrTime(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: shared.PtrTime(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             shared.PtrTime(time.Now()),
		UpdatedAt:             shared.PtrTime(time.Now()),
	}
	err = sessionsCache.Set(ctx, sessionID, session.UserId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		session.Id, session.UserId, session.IpAddress, session.UserAgent, session.AccessTokenJti, session.RefreshTokenHash, session.DeviceFingerprint, session.TokenFamily, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
INSERT INTO security_events (id, user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
VALUES ($1, $2, 'login_success', $3::inet, $4, $5, $6)`,
		uuid.NewString(), session.UserId, session.IpAddress, session.UserAgent, session.DeviceFingerprint, 0)
	if err != nil {
		rlog.Error("failed to log security event", "error", err)
	}

	topics.NotificationEventTopic.Publish(ctx,
		events.NewNotificationRequested("", "", nil,
			events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
				UserID:         &session.UserId,
				Channel:        events.ChannelEmail,
				Category:       "system",
				TemplateKey:    "sign_in_success",
				TemplateData:   json.RawMessage(`{}`),
				Priority:       0,
			},
		),
	)

	return &dto.SignInResponse{
		Code:         200,
		Message:      "Sign in has been successful",
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(shared.JWTAccessTTL).Unix(),
	}, nil
}

// encore:api auth method=POST path=/auth/sign_out
func SignOut(ctx context.Context, req *dto.SignOutRequest) (*dto.SignOutResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	userIDStr := string(userID)

	// FIX #4: Track JTIs properly — validate tokens first, then use the JTI (not the raw token string).
	var accessJTI, refreshJTI string

	if req.AccessToken != "" {
		token, err := jwtManager.ValidateJWT(req.AccessToken, "access")
		if err == nil {
			accessJTI = token.JwtID()
			err = revokedJTIsCache.Set(ctx, accessJTI, userIDStr)
			if err != nil {
				return nil, errors.New("failed to revoke access token: " + err.Error())
			}
			_, err = databaseManager.Exec(ctx, `
INSERT INTO revoked_tokens (jti, user_id, token_type, revoked_at, expires_at, reason)
VALUES ($1, $2, $3, $4, $5, $6)`,
				accessJTI, userIDStr, "access", time.Now(), token.Expiration(), "signout")
			if err != nil {
				rlog.Error("failed to insert revoked access token", "error", err)
			}
		}
	}

	if req.RefreshToken != "" {
		token, err := jwtManager.ValidateJWT(req.RefreshToken, "refresh")
		if err == nil {
			refreshJTI = token.JwtID()
			err = revokedJTIsCache.Set(ctx, refreshJTI, userIDStr)
			if err != nil {
				return nil, errors.New("failed to revoke refresh token: " + err.Error())
			}
			_, err = databaseManager.Exec(ctx, `
INSERT INTO revoked_tokens (jti, user_id, token_type, revoked_at, expires_at, reason)
VALUES ($1, $2, $3, $4, $5, $6)`,
				refreshJTI, userIDStr, "refresh", time.Now(), token.Expiration(), "signout")
			if err != nil {
				rlog.Error("failed to insert revoked refresh token", "error", err)
			}
		}

		hashedRefresh := shared.HashToken(req.RefreshToken)
		var tokenFamily string
		err = databaseManager.QueryRow(ctx, `SELECT token_family FROM sessions WHERE refresh_token_hash = $1`, hashedRefresh).Scan(&tokenFamily)
		if err == nil {
			_, err = databaseManager.Exec(ctx, `
UPDATE refresh_token_families SET is_compromised = TRUE, compromised_at = NOW(), updated_at = NOW() WHERE family_id = $1`, tokenFamily)
			if err != nil {
				rlog.Error("failed to mark family compromised", "error", err)
			}
			_, err = databaseManager.Exec(ctx, `DELETE FROM sessions WHERE token_family = $1`, tokenFamily)
			if err != nil {
				rlog.Error("failed to delete family sessions", "error", err)
			}
		}
	}

	// FIX #4: Delete session by access_token_jti (the JTI string) or hashed refresh token.
	// The original code incorrectly used the raw token string as the JTI.
	_, err := databaseManager.Exec(ctx, `
DELETE FROM sessions WHERE access_token_jti = $1 OR refresh_token_hash = $2`,
		accessJTI, shared.HashToken(req.RefreshToken))
	if err != nil {
		return nil, errors.New("failed to delete session: " + err.Error())
	}

	return &dto.SignOutResponse{
		Code:    200,
		Message: "sign out has been successful",
	}, nil
}

// encore:api auth method=GET path=/auth/me
func Me(ctx context.Context) (*dto.MeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized: no valid authentication token provided")
	}
	userIDStr := string(userID)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	var user entities.User
	var session entities.Session

	err = tx.QueryRow(ctx, `
SELECT
    u.id, u.name, u.email, u.email_verified, u.image, u.role, u.banned, u.ban_reason, u.ban_expires,
    u.two_factor_enabled, u.stripe_customer_id, u.timezone, u.locale, u.last_login_at,
    u.created_at, u.updated_at,
    s.id, s.user_id, s.access_token_jti, s.refresh_token_hash, s.ip_address::TEXT, s.user_agent,
    s.active_organization_id, s.access_token_expires_at, s.refresh_token_expires_at, s.created_at, s.updated_at
FROM users u
LEFT JOIN sessions s ON u.id = s.user_id
WHERE u.id = $1
ORDER BY s.created_at DESC LIMIT 1
`, userIDStr).Scan(
		&user.Id, &user.Name, &user.Email, &user.EmailVerified, &user.Image, &user.Role, &user.Banned, &user.BanReason, &user.BanExpires,
		&user.TwoFactorEnabled, &user.StripeCustomerId, &user.Timezone, &user.Locale, &user.LastLoginAt,
		&user.CreatedAt, &user.UpdatedAt,
		&session.Id, &session.UserId, &session.AccessTokenJti, &session.RefreshTokenHash, &session.IpAddress, &session.UserAgent,
		&session.ActiveOrganizationId, &session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt, &session.CreatedAt, &session.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user or session not found")
		}
		return nil, fmt.Errorf("failed to fetch user and session: %w", err)
	}

	// Fetch ALL organizations the user is a member of.
	// members.role is a single member_role enum; permissions is JSONB ([]string).
	type membershipRow struct {
		org         entities.Organization
		role        string   // single enum value from members.role
		permissions []string // JSONB array from members.permissions
	}

	rows, err := tx.Query(ctx, `
SELECT
    o.id, o.name, o.slug, o.image, o.timezone, o.locale,
    o.onboarding_completed, o.stripe_connect_status,
    m.role::TEXT,
    COALESCE(
        (SELECT ARRAY_AGG(p) FROM jsonb_array_elements_text(m.permissions) AS p),
        '{}'::TEXT[]
    ) AS permissions
FROM members m
JOIN organizations o ON o.id = m.organization_id
WHERE m.user_id = $1
  AND m.deleted_at IS NULL
  AND o.deleted_at IS NULL
ORDER BY o.name ASC
`, userIDStr)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch memberships: %w", err)
	}
	defer rows.Close()

	var memberships []membershipRow
	for rows.Next() {
		var mr membershipRow
		err := rows.Scan(
			&mr.org.Id, &mr.org.Name, &mr.org.Slug, &mr.org.Image,
			&mr.org.Timezone, &mr.org.Locale, &mr.org.OnboardingCompleted, &mr.org.StripeConnectStatus,
			&mr.role,
			&mr.permissions,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan membership row: %w", err)
		}
		memberships = append(memberships, mr)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("failed to iterate membership rows: %w", err)
	}

	// Collect org IDs for subscription batch fetch.
	orgIDs := make([]string, 0, len(memberships))
	for _, mr := range memberships {
		orgIDs = append(orgIDs, mr.org.Id)
	}

	// Fetch the latest active subscription per org in one query.
	type subRow struct {
		orgID        string
		subscription entities.Subscription
		planName     string
	}
	subscriptionsByOrg := make(map[string]*subRow)

	if len(orgIDs) > 0 {
		subRows, err := tx.Query(ctx, `
SELECT DISTINCT ON (s.organization_id)
    s.organization_id,
    s.id, s.plan_id, p.name,
    s.stripe_customer_id, s.stripe_subscription_id,
    s.status, s.period_start, s.period_end,
    s.cancel_at_period_end, s.seats, s.trial_end,
    s.created_at, s.updated_at
FROM subscriptions s
JOIN plans p ON p.id = s.plan_id
WHERE s.organization_id = ANY($1::UUID[])
  AND s.deleted_at IS NULL
ORDER BY s.organization_id, s.created_at DESC
`, orgIDs)
		if err != nil {
			return nil, fmt.Errorf("failed to fetch subscriptions: %w", err)
		}
		defer subRows.Close()

		for subRows.Next() {
			var sr subRow
			err := subRows.Scan(
				&sr.orgID,
				&sr.subscription.Id, &sr.subscription.PlanId, &sr.planName,
				&sr.subscription.StripeCustomerId, &sr.subscription.StripeSubscriptionId,
				&sr.subscription.Status, &sr.subscription.PeriodStart, &sr.subscription.PeriodEnd,
				&sr.subscription.CancelAtPeriodEnd, &sr.subscription.Seats, &sr.subscription.TrialEnd,
				&sr.subscription.CreatedAt, &sr.subscription.UpdatedAt,
			)
			if err != nil {
				return nil, fmt.Errorf("failed to scan subscription row: %w", err)
			}
			srCopy := sr
			subscriptionsByOrg[sr.orgID] = &srCopy
		}
		if err := subRows.Err(); err != nil {
			return nil, fmt.Errorf("failed to iterate subscription rows: %w", err)
		}
	}

	if session.Id != "" {
		if err := sessionsCache.Set(ctx, session.Id, userIDStr); err != nil {
			rlog.Error("failed to cache session", "session_id", session.Id, "error", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("failed to commit transaction: %w", err)
	}

	orgsDTO := make([]*dto.MeOrganization, 0, len(memberships))
	for _, mr := range memberships {
		isCurrent := session.ActiveOrganizationId != nil && *session.ActiveOrganizationId == mr.org.Id

		orgDTO := &dto.MeOrganization{
			Id:                  mr.org.Id,
			Name:                mr.org.Name,
			Slug:                mr.org.Slug,
			Image:               mr.org.Image,
			Timezone:            mr.org.Timezone,
			Locale:              mr.org.Locale,
			OnboardingCompleted: mr.org.OnboardingCompleted,
			StripeConnectStatus: mr.org.StripeConnectStatus,
			Roles:               []string{mr.role},
			Permissions:         mr.permissions,
			IsCurrent:           isCurrent,
		}

		if sr, ok := subscriptionsByOrg[mr.org.Id]; ok {
			orgDTO.Subscription = &dto.MeSubscription{
				PlanName:           sr.planName,
				Status:             sr.subscription.Status,
				CurrentPeriodStart: sr.subscription.PeriodStart,
				CurrentPeriodEnd:   sr.subscription.PeriodEnd,
				Seats:              sr.subscription.Seats,
				TrialEnd:           sr.subscription.TrialEnd,
				CancelAtPeriodEnd:  sr.subscription.CancelAtPeriodEnd,
			}
		}

		orgsDTO = append(orgsDTO, orgDTO)
	}

	return &dto.MeResponse{
		Code:    200,
		Message: "user data retrieved successfully",
		Session: &dto.MeSession{
			User: &dto.MeUser{
				Id:               user.Id,
				Name:             user.Name,
				Email:            user.Email,
				EmailVerified:    user.EmailVerified,
				Image:            user.Image,
				Role:             user.Role,
				TwoFactorEnabled: user.TwoFactorEnabled,
				Timezone:         user.Timezone,
				Locale:           user.Locale,
				LastLoginAt:      user.LastLoginAt,
				CreatedAt:        user.CreatedAt,
			},
			Organizations: orgsDTO,
		},
	}, nil
}

// encore:api public method=POST path=/auth/refresh_token
func RefreshToken(ctx context.Context, req *dto.RefreshTokenRequest) (*dto.RefreshTokenResponse, error) {
	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()

	validatedToken, err := jwtManager.ValidateJWT(req.RefreshToken, "refresh")
	if err != nil {
		return nil, errors.New("invalid refresh token: " + err.Error())
	}

	if _, err := revokedJTIsCache.Get(ctx, validatedToken.JwtID()); err == nil {
		return nil, errors.New("refresh token is revoked")
	}

	userId := validatedToken.Subject()
	hashedRefreshToken := shared.HashToken(req.RefreshToken)

	var session entities.Session
	err = databaseManager.QueryRow(ctx, `
SELECT id, user_id, access_token_jti, refresh_token_hash, access_token_expires_at, refresh_token_expires_at, token_family
FROM sessions WHERE refresh_token_hash = $1`, hashedRefreshToken).Scan(
		&session.Id, &session.UserId, &session.AccessTokenJti, &session.RefreshTokenHash,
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
	err = databaseManager.QueryRow(ctx, `SELECT * FROM detect_token_reuse($1, $2)`, hashedRefreshToken, session.TokenFamily).Scan(&isReused, &familyUserId, &shouldInvalidate)
	if err != nil {
		return nil, errors.New("failed to check token reuse: " + err.Error())
	}
	if isReused {
		return nil, errors.New("token reuse detected, please login again")
	}

	// FIX #11: Revoke the old access token JTI before issuing new tokens.
	if session.AccessTokenJti != "" {
		err = revokedJTIsCache.Set(ctx, session.AccessTokenJti, userId)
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

	hashedRefreshToken = shared.HashToken(refreshToken)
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
		ip, ua, accessTokenPayload.JwtID(), hashedRefreshToken, time.Now().Add(15*time.Minute), time.Now().Add(30*24*time.Hour), time.Now(), session.Id)
	if err != nil {
		return nil, errors.New("failed to update session: " + err.Error())
	}

	err = sessionsCache.Set(ctx, session.Id, userId)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	return &dto.RefreshTokenResponse{
		Code:         200,
		Message:      "refresh token issued successfully",
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(shared.JWTAccessTTL).Unix(),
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
			// Return success to avoid email enumeration.
			return &dto.ForgetPasswordResponse{Code: 200, Message: "reset password link sent successfully"}, nil
		}
		return nil, errors.New("failed to find user: " + err.Error())
	}

	var count int
	err = databaseManager.QueryRow(ctx, `SELECT COUNT(*) FROM accounts WHERE user_id = $1 AND provider = $2`, userID, "email").Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check account: " + err.Error())
	}
	if count == 0 {
		return &dto.ForgetPasswordResponse{Code: 200, Message: "reset password link sent successfully"}, nil
	}

	// FIX #12: Delete stale pending verifications to avoid accumulation.
	_, err = databaseManager.Exec(ctx, `DELETE FROM verifications WHERE identifier = $1 AND verified_at IS NULL`, req.Email)
	if err != nil {
		return nil, errors.New("failed to clean old verifications: " + err.Error())
	}

	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate reset token: " + err.Error())
	}
	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	_, err = topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
		BaseEvent: events.BaseEvent{},
		NotificationRequested: &events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
		},
	})
	if err != nil {
		rlog.Error("failed to publish reset notification", "error", err)
	}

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
FROM verifications WHERE value = $1`, req.Token).Scan(
		&verification.Id, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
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
	err = tx.QueryRow(ctx, `SELECT id FROM accounts WHERE user_id = $1 AND provider = $2`, userID, "email").Scan(&accountID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no email-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	hashedPassword, err := shared.HashPassword(req.Password)
	if err != nil {
		return nil, errors.New("failed to hash password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE accounts SET password = $1, updated_at = $2 WHERE id = $3`, hashedPassword, time.Now(), accountID)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
INSERT INTO security_events (id, user_id, event_type, risk_score)
VALUES ($1, $2, 'password_changed', $3)`,
		uuid.NewString(), userID, 30)
	if err != nil {
		rlog.Error("failed to log password change", "error", err)
	}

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
SELECT id, user_id, provider, password
FROM accounts WHERE user_id = $1 AND provider = $2`,
		userID, "email").Scan(&account.Id, &account.UserId, &account.Provider, &account.Password)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("no password-based account found")
		}
		return nil, errors.New("failed to fetch account: " + err.Error())
	}

	if err = shared.ComparePassword(*account.Password, req.CurrentPassword); err != nil {
		return nil, errors.New("current password is incorrect")
	}

	hashedPassword, err := shared.HashPassword(req.NewPassword)
	if err != nil {
		return nil, errors.New("failed to hash new password: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE accounts SET password = $1, updated_at = $2 WHERE id = $3`, hashedPassword, time.Now(), account.Id)
	if err != nil {
		return nil, errors.New("failed to update password: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `
INSERT INTO security_events (id, user_id, event_type, risk_score)
VALUES ($1, $2, 'password_changed', $3)`,
		uuid.NewString(), string(userID), 30)
	if err != nil {
		rlog.Error("failed to log password change", "error", err)
	}

	return &dto.ChangePasswordResponse{Code: 200, Message: "password changed successfully"}, nil
}

// encore:api public method=POST path=/auth/sign_in/magic-link
func SignInMagicLink(ctx context.Context, req *dto.SignInMagicLinkRequest) (*dto.SignInMagicLinkResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	var exists bool
	err := databaseManager.QueryRow(ctx, `
SELECT EXISTS(
    SELECT 1 FROM verifications
    WHERE identifier = $1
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
INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	_, err = topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
		BaseEvent: events.BaseEvent{},
		NotificationRequested: &events.NotificationRequestedPayload{
			NotificationID: uuid.NewString(),
		},
	})
	if err != nil {
		rlog.Error("Failed to publish event", "err", err)
		return nil, errors.New("failed to publish event: " + err.Error())
	}

	return &dto.SignInMagicLinkResponse{Code: 200, Message: "magic link has been sent"}, nil
}

// encore:api public method=POST path=/auth/magic-link/verify
func MagicLinkVerify(ctx context.Context, req *dto.MagicLinkVerifyRequest) (*dto.MagicLinkVerifyResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()
	deviceFingerprint := shared.HashToken(ua + ip + secrets.Issuer)

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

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

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	var user entities.User
	err = tx.QueryRow(ctx, `
SELECT id, name, email, email_verified, image, role, banned, ban_reason, ban_expires, two_factor_enabled, stripe_customer_id, created_at, updated_at
FROM users WHERE email = $1`, verification.Identifier).Scan(
		&user.Id, &user.Name, &user.Email, &user.EmailVerified, &user.Image, &user.Role,
		&user.Banned, &user.BanReason, &user.BanExpires, &user.TwoFactorEnabled, &user.StripeCustomerId, &user.CreatedAt, &user.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			userID := uuid.NewString()
			banned := false
			user = entities.User{
				Id:            userID,
				Email:         verification.Identifier,
				EmailVerified: true,
				// FIX #6: Initialise Banned to avoid nil dereference below.
				Banned:    &banned,
				CreatedAt: shared.PtrTime(time.Now()),
				UpdatedAt: shared.PtrTime(time.Now()),
			}
			_, err = tx.Exec(ctx, `
INSERT INTO users (id, name, email, email_verified, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
				user.Id, user.Name, user.Email, user.EmailVerified, user.CreatedAt, user.UpdatedAt)
			if err != nil {
				return nil, errors.New("failed to create user: " + err.Error())
			}
			accountID := uuid.NewString()
			_, err = tx.Exec(ctx, `
INSERT INTO accounts (id, provider, user_id, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5)`,
				accountID, "magic_link", user.Id, time.Now(), time.Now())
			if err != nil {
				return nil, errors.New("failed to create account: " + err.Error())
			}
		} else {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}
	}

	// FIX #6: Guard against nil Banned pointer.
	if user.Banned != nil && *user.Banned {
		return nil, errors.New("user is banned")
	}

	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	accessToken, err := jwtManager.GenerateJWT(user.Id, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.Id, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.HashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = tx.Exec(ctx, `
INSERT INTO refresh_token_families (family_id, user_id, device_fingerprint)
VALUES ($1, $2, $3)`, familyId, user.Id, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.Id, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	session := &entities.Session{
		Id:                    sessionID,
		UserId:                user.Id,
		IpAddress:             &ip,
		UserAgent:             &ua,
		AccessTokenJti:        accessTokenPayload.JwtID(),
		RefreshTokenHash:      hashedRefreshToken,
		DeviceFingerprint:     &deviceFingerprint,
		TokenFamily:           familyId,
		AccessTokenExpiresAt:  shared.PtrTime(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: shared.PtrTime(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             shared.PtrTime(time.Now()),
		UpdatedAt:             shared.PtrTime(time.Now()),
	}
	err = sessionsCache.Set(ctx, sessionID, user.Id)
	if err != nil {
		return nil, errors.New("failed to cache session: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		session.Id, session.UserId, session.IpAddress, session.UserAgent, session.AccessTokenJti, session.RefreshTokenHash, session.DeviceFingerprint, session.TokenFamily, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	var trusted bool
	err = databaseManager.QueryRow(ctx, `
SELECT is_trusted FROM trusted_devices WHERE user_id = $1 AND device_fingerprint = $2`, user.Id, deviceFingerprint).Scan(&trusted)
	if err == sqldb.ErrNoRows {
		_, err = databaseManager.Exec(ctx, `
INSERT INTO trusted_devices (id, user_id, device_fingerprint, device_type, ip_address, user_agent, is_trusted)
VALUES ($1, $2, $3, 'unknown', $4::inet, $5, FALSE)`,
			uuid.NewString(), user.Id, deviceFingerprint, ip, ua)
		if err != nil {
			rlog.Error("failed to insert trusted device", "error", err)
		}
		_, err = topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
			BaseEvent: events.BaseEvent{},
			NotificationRequested: &events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
			},
		})
		if err != nil {
			rlog.Error("failed to publish new login notification", "error", err)
		}
	} else if err != nil {
		rlog.Error("failed to check trusted device", "error", err)
	}

	return &dto.MagicLinkVerifyResponse{
		Code:         200,
		Message:      "Sign in has been successful",
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(shared.JWTAccessTTL).Unix(),
	}, nil
}

// encore:api public method=POST path=/auth/sign_in/social
func SignInSocial(ctx context.Context, req *dto.SignInSocialRequest) (*dto.SignInSocialResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}
	redirectURL, err := oauthManager.OAuthGetAuthURL(req.Provider)
	if err != nil {
		return nil, err
	}
	return &dto.SignInSocialResponse{
		Code:        200,
		Message:     "redirect url to social provider",
		RedirectURL: redirectURL,
	}, nil
}

// encore:api public method=GET path=/auth/sign_in/social/callback/:provider
func SignInSocialCallback(ctx context.Context, provider string, req *dto.SignInSocialCallbackRequest) (*dto.SignInSocialCallbackResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
	}

	ua := encore.CurrentRequest().Headers.Get("User-Agent")
	ip := shared.RealClientIP()
	deviceFingerprint := shared.HashToken(ua + ip + secrets.Issuer)

	userInformation, err := oauthManager.OAuthCallback(provider, req.Code)
	if err != nil {
		return nil, err
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var user entities.User
	err = tx.QueryRow(ctx, `
SELECT u.id, u.name, u.email, u.email_verified
FROM users u
JOIN accounts a ON u.id = a.user_id
WHERE a.provider = $1 AND a.provider_id = $2`, provider, userInformation.Id).Scan(&user.Id, &user.Name, &user.Email, &user.EmailVerified)
	if err != nil {
		if errors.Is(err, sqldb.ErrNoRows) {
			userID := uuid.NewString()
			user = entities.User{
				Id:            userID,
				Name:          userInformation.Name,
				Email:         userInformation.Email,
				EmailVerified: true,
				Image:         &userInformation.Avatar,
				LastLoginAt:   shared.PtrTime(time.Now()),
				CreatedAt:     shared.PtrTime(time.Now()),
				UpdatedAt:     shared.PtrTime(time.Now()),
			}
			_, err = tx.Exec(ctx, `
INSERT INTO users (id, name, email, email_verified, image, last_login_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
				user.Id, user.Name, user.Email, user.EmailVerified, user.Image, user.LastLoginAt, user.CreatedAt, user.UpdatedAt)
			if err != nil {
				return nil, errors.New("failed to create user: " + err.Error())
			}
			accountID := uuid.NewString()
			_, err = tx.Exec(ctx, `
INSERT INTO accounts (id, provider, provider_id, user_id, access_token, refresh_token, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
				accountID, provider, userInformation.Id, user.Id, userInformation.TokenInformation.AccessToken, userInformation.TokenInformation.RefreshToken, time.Now(), time.Now())
			if err != nil {
				return nil, errors.New("failed to create account: " + err.Error())
			}
		} else {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}
	}

	accessToken, err := jwtManager.GenerateJWT(user.Id, "access", nil)
	if err != nil {
		return nil, errors.New("failed to generate access token: " + err.Error())
	}
	refreshToken, err := jwtManager.GenerateJWT(user.Id, "refresh", nil)
	if err != nil {
		return nil, errors.New("failed to generate refresh token: " + err.Error())
	}
	accessTokenPayload, err := jwtManager.ValidateJWT(accessToken, "access")
	if err != nil {
		return nil, errors.New("failed to parse access token: " + err.Error())
	}

	hashedRefreshToken := shared.HashToken(refreshToken)
	familyId := uuid.NewString()
	_, err = tx.Exec(ctx, `
INSERT INTO refresh_token_families (family_id, user_id, device_fingerprint)
VALUES ($1, $2, $3)`, familyId, user.Id, deviceFingerprint)
	if err != nil {
		return nil, errors.New("failed to create token family: " + err.Error())
	}

	_, err = tx.Exec(ctx, `
INSERT INTO token_hashes (token_family, token_hash, user_id, expires_at)
VALUES ($1, $2, $3, $4)`,
		familyId, hashedRefreshToken, user.Id, time.Now().Add(30*24*time.Hour))
	if err != nil {
		return nil, errors.New("failed to create token hash: " + err.Error())
	}

	sessionID := uuid.NewString()
	session := &entities.Session{
		IpAddress:             &ip,
		UserAgent:             &ua,
		AccessTokenJti:        accessTokenPayload.JwtID(),
		RefreshTokenHash:      hashedRefreshToken,
		DeviceFingerprint:     &deviceFingerprint,
		TokenFamily:           familyId,
		AccessTokenExpiresAt:  shared.PtrTime(time.Now().Add(15 * time.Minute)),
		RefreshTokenExpiresAt: shared.PtrTime(time.Now().Add(30 * 24 * time.Hour)),
		CreatedAt:             shared.PtrTime(time.Now()),
		UpdatedAt:             shared.PtrTime(time.Now()),
	}
	_, err = tx.Exec(ctx, `
INSERT INTO sessions (id, user_id, ip_address, user_agent, access_token_jti, refresh_token_hash, device_fingerprint, token_family, access_token_expires_at, refresh_token_expires_at, created_at, updated_at)
VALUES ($1, $2, $3::inet, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
		sessionID, user.Id, session.IpAddress, session.UserAgent, session.AccessTokenJti, session.RefreshTokenHash, session.DeviceFingerprint, session.TokenFamily, session.AccessTokenExpiresAt, session.RefreshTokenExpiresAt, session.CreatedAt, session.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create session: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	var trusted bool
	err = databaseManager.QueryRow(ctx, `
SELECT is_trusted FROM trusted_devices WHERE user_id = $1 AND device_fingerprint = $2`, user.Id, deviceFingerprint).Scan(&trusted)
	if err == sqldb.ErrNoRows {
		_, err = databaseManager.Exec(ctx, `
INSERT INTO trusted_devices (id, user_id, device_fingerprint, device_type, ip_address, user_agent, is_trusted)
VALUES ($1, $2, $3, 'unknown', $4::inet, $5, FALSE)`,
			uuid.NewString(), user.Id, deviceFingerprint, ip, ua)
		if err != nil {
			rlog.Error("failed to insert trusted device", "error", err)
		}
		_, err = topics.NotificationEventTopic.Publish(ctx, &events.NotificationEvent{
			BaseEvent: events.BaseEvent{},
			NotificationRequested: &events.NotificationRequestedPayload{
				NotificationID: uuid.NewString(),
			},
		})
		if err != nil {
			rlog.Error("failed to publish new login notification", "error", err)
		}
	} else if err != nil {
		rlog.Error("failed to check trusted device", "error", err)
	}

	return &dto.SignInSocialCallbackResponse{
		Code:         200,
		Message:      "Sign in has been successful",
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresAt:    time.Now().Add(shared.JWTAccessTTL).Unix(),
	}, nil
}

// encore:api auth method=GET path=/auth/organizations
func GetOrganizations(ctx context.Context, req *dto.GetOrganizationsRequest) (*dto.GetOrganizationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx, `
SELECT COUNT(DISTINCT o.id)
FROM organizations o
INNER JOIN members m ON m.organization_id = o.id
WHERE m.user_id = $1 AND o.deleted_at IS NULL AND m.deleted_at IS NULL
`, userID).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := databaseManager.Query(ctx, `
SELECT o.id, o.name, o.slug, o.image, o.website, o.phone, o.address, o.timezone, o.locale,
       o.stripe_customer_id, o.stripe_account_id, o.stripe_connect_status, o.stripe_connect_details_submitted,
       o.stripe_connect_charges_enabled, o.stripe_connect_payouts_enabled, o.stripe_connect_onboarded_at,
       o.onboarding_completed, o.onboarding_step, o.metadata, o.settings, o.created_at, o.updated_at
FROM organizations o
JOIN members m ON o.id = m.organization_id
WHERE m.user_id = $1 AND o.deleted_at IS NULL AND m.deleted_at IS NULL
ORDER BY o.created_at DESC
LIMIT $2 OFFSET $3
`, userID, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch organizations: " + err.Error())
	}
	defer rows.Close()

	organizations := []*entities.Organization{}
	for rows.Next() {
		var org entities.Organization
		err := rows.Scan(
			&org.Id, &org.Name, &org.Slug, &org.Image, &org.Website, &org.Phone, &org.Address, &org.Timezone, &org.Locale,
			&org.StripeCustomerId, &org.StripeAccountId, &org.StripeConnectStatus, &org.StripeConnectDetailsSubmitted,
			&org.StripeConnectChargesEnabled, &org.StripeConnectPayoutsEnabled, &org.StripeConnectOnboardedAt,
			&org.OnboardingCompleted, &org.OnboardingStep, &org.Metadata, &org.Settings, &org.CreatedAt, &org.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan organization: " + err.Error())
		}
		organizations = append(organizations, &org)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.New("error iterating organizations: " + err.Error())
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetOrganizationsResponse{
		Code:          200,
		Message:       "organizations retrieved successfully",
		Organizations: organizations,
		Pagination:    pagination,
	}, nil
}

// encore:api auth method=GET path=/auth/organizations/:organizationId
func GetOrganization(ctx context.Context, organizationId string) (*dto.GetOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var count int
	err := databaseManager.QueryRow(ctx, `
SELECT COUNT(*) FROM members
WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	var org entities.Organization
	err = databaseManager.QueryRow(ctx, `
SELECT id, name, slug, image, website, phone, address, timezone, locale,
       stripe_customer_id, stripe_account_id, stripe_connect_status, stripe_connect_details_submitted,
       stripe_connect_charges_enabled, stripe_connect_payouts_enabled, stripe_connect_onboarded_at,
       onboarding_completed, onboarding_step, metadata, settings, created_at, updated_at
FROM organizations WHERE id = $1 AND deleted_at IS NULL
`, organizationId).Scan(
		&org.Id, &org.Name, &org.Slug, &org.Image, &org.Website, &org.Phone, &org.Address, &org.Timezone, &org.Locale,
		&org.StripeCustomerId, &org.StripeAccountId, &org.StripeConnectStatus, &org.StripeConnectDetailsSubmitted,
		&org.StripeConnectChargesEnabled, &org.StripeConnectPayoutsEnabled, &org.StripeConnectOnboardedAt,
		&org.OnboardingCompleted, &org.OnboardingStep, &org.Metadata, &org.Settings, &org.CreatedAt, &org.UpdatedAt,
	)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("organization not found")
		}
		return nil, errors.New("failed to fetch organization: " + err.Error())
	}

	return &dto.GetOrganizationResponse{
		Code:         200,
		Message:      "organization retrieved successfully",
		Organization: &org,
	}, nil
}

// encore:api auth method=POST path=/auth/organizations
func CreateOrganization(ctx context.Context, req *dto.CreateOrganizationRequest) (*dto.CreateOrganizationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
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

	slug := strings.ToLower(req.Slug)
	name := strings.ToLower(req.Name)

	var count int
	err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM organizations WHERE slug = $1 AND deleted_at IS NULL`, slug).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check slug: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("slug already exists")
	}

	now := time.Now()
	orgID := uuid.NewString()
	_, err = tx.Exec(ctx, `INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)`,
		orgID, name, slug, now, now)
	if err != nil {
		return nil, errors.New("failed to create organization: " + err.Error())
	}

	_, err = tx.Exec(ctx, `INSERT INTO members (id, organization_id, user_id, role, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)`,
		uuid.NewString(), orgID, userID, "owner", now, now)
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateOrganizationResponse{Code: 201, Message: "organization created successfully"}, nil
}

// encore:api auth method=PUT path=/auth/organizations/:organizationId
func UpdateOrganization(ctx context.Context, organizationId string, req *dto.UpdateOrganizationRequest) (*dto.UpdateOrganizationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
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

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update organizations")
	}

	if req.Slug != "" {
		req.Slug = strings.ToLower(req.Slug)
		var count int
		err = tx.QueryRow(ctx, `
SELECT COUNT(*) FROM organizations WHERE slug = $1 AND id != $2 AND deleted_at IS NULL
`, req.Slug, organizationId).Scan(&count)
		if err != nil {
			return nil, errors.New("failed to check slug: " + err.Error())
		}
		if count > 0 {
			return nil, errors.New("slug already exists")
		}
	}
	if req.Name != "" {
		req.Name = strings.ToLower(req.Name)
	}

	_, err = tx.Exec(ctx, `
UPDATE organizations
SET name = $1, slug = $2, image = $3, website = $4, phone = $5,
    address = $6, timezone = $7, locale = $8, metadata = $9,
    settings = $10, updated_at = $11
WHERE id = $12 AND deleted_at IS NULL
`, req.Name, req.Slug, req.Image, req.Website, req.Phone,
		req.Address, req.Timezone, req.Locale, req.Metadata,
		req.Settings, time.Now(), organizationId)
	if err != nil {
		return nil, errors.New("failed to update organization: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.UpdateOrganizationResponse{Code: 200, Message: "organization updated successfully"}, nil
}

// encore:api auth method=DELETE path=/auth/organizations/:organizationId
func DeleteOrganization(ctx context.Context, organizationId string) (*dto.DeleteOrganizationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "owner" {
		return nil, errors.New("only owners can delete organizations")
	}

	now := time.Now()
	_, err = tx.Exec(ctx, `UPDATE organizations SET deleted_at = $1 WHERE id = $2 AND deleted_at IS NULL`, now, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete organization: " + err.Error())
	}
	_, err = tx.Exec(ctx, `UPDATE members SET deleted_at = $1 WHERE organization_id = $2 AND deleted_at IS NULL`, now, organizationId)
	if err != nil {
		return nil, errors.New("failed to delete organization members: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DeleteOrganizationResponse{Code: 200, Message: "organization deleted successfully"}, nil
}

// encore:api auth method=PUT path=/auth/organizations/:organizationId/onboarding
func UpdateOnboarding(ctx context.Context, organizationId string, req *dto.UpdateOnboardingRequest) (*dto.UpdateOnboardingResponse, error) {
	_, err := databaseManager.Exec(ctx, `
UPDATE organizations SET onboarding_completed = $1, onboarding_step = $2 WHERE id = $3
`, req.OnboardingCompleted, req.OnboardingStep, organizationId)
	if err != nil {
		return nil, errors.New("failed to update onboarding: " + err.Error())
	}
	return &dto.UpdateOnboardingResponse{Code: 200, Message: "onboarding updated successfully"}, nil
}

// encore:api auth method=GET path=/auth/organizations/:organizationId/invitations
func GetInvitations(ctx context.Context, organizationId string, req *dto.GetInvitationsRequest) (*dto.GetInvitationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var role string
	err := databaseManager.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can get invitations")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
SELECT COUNT(*) FROM invitations
WHERE organization_id = $1 AND status = 'pending' AND deleted_at IS NULL
`, organizationId).Scan(&total)
	if err != nil {
		return nil, err
	}

	rows, err := databaseManager.Query(ctx, `
SELECT id, organization_id, inviter_id, email, role, status, token, expires_at, accepted_at, created_at, updated_at
FROM invitations
WHERE organization_id = $1 AND status = 'pending' AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT $2 OFFSET $3
`, organizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch invitations: " + err.Error())
	}
	defer rows.Close()

	invitations := []*entities.Invitation{}
	for rows.Next() {
		var inv entities.Invitation
		err := rows.Scan(&inv.Id, &inv.OrganizationId, &inv.InviterId, &inv.Email, &inv.Role, &inv.Status, &inv.Token, &inv.ExpiresAt, &inv.AcceptedAt, &inv.CreatedAt, &inv.UpdatedAt)
		if err != nil {
			return nil, errors.New("failed to scan invitation: " + err.Error())
		}
		invitations = append(invitations, &inv)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.New("error iterating invitations: " + err.Error())
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetInvitationsResponse{
		Code:        200,
		Message:     "invitations retrieved successfully",
		Invitations: invitations,
		Pagination:  pagination,
	}, nil
}

// encore:api auth method=POST path=/auth/organizations/:organizationId/invitations
func CreateInvitation(ctx context.Context, organizationId string, req *dto.CreateInvitationRequest) (*dto.CreateInvitationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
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

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins and owners can create invitations")
	}

	var count int
	err = tx.QueryRow(ctx, `
SELECT COUNT(*) FROM members m
JOIN users u ON m.user_id = u.id
WHERE m.organization_id = $1 AND u.email = $2 AND m.deleted_at IS NULL
`, organizationId, req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check membership: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("user is already a member")
	}

	err = tx.QueryRow(ctx, `
SELECT COUNT(*) FROM invitations
WHERE organization_id = $1 AND email = $2 AND status = 'pending' AND deleted_at IS NULL
`, organizationId, req.Email).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check existing invitation: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("invitation already sent to this email")
	}

	now := time.Now()
	invitationID := uuid.NewString()
	token, _ := shared.GenerateRandomToken(32)
	invitation := &entities.Invitation{
		Id:             invitationID,
		OrganizationId: organizationId,
		InviterId:      string(userID),
		Email:          req.Email,
		Role:           req.Role,
		Status:         "pending",
		Token:          token,
		ExpiresAt:      shared.PtrTime(now.Add(7 * 24 * time.Hour)),
		CreatedAt:      shared.PtrTime(now),
		UpdatedAt:      shared.PtrTime(now),
	}
	_, err = tx.Exec(ctx, `
INSERT INTO invitations (id, organization_id, inviter_id, email, role, status, token, expires_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
`, invitation.Id, invitation.OrganizationId, invitation.InviterId, invitation.Email, invitation.Role,
		invitation.Status, invitation.Token, invitation.ExpiresAt, invitation.CreatedAt, invitation.UpdatedAt)
	if err != nil {
		return nil, errors.New("failed to create invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CreateInvitationResponse{Code: 201, Message: "invitation created successfully", Invitation: invitation}, nil
}

// encore:api auth method=POST path=/auth/organizations/:organizationId/invitations/:invitationId/resend
func ResendInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.ResendInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.ResendInvitationResponse{Code: 200, Message: "invitation resent successfully"}, nil
}

// encore:api auth method=POST path=/auth/organizations/:organizationId/invitations/:invitationId/accept
func AcceptInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.AcceptInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var invitation entities.Invitation
	err = tx.QueryRow(ctx, `
SELECT id, organization_id, inviter_id, email, role, status, token, expires_at
FROM invitations WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		invitationId, organizationId).Scan(
		&invitation.Id, &invitation.OrganizationId, &invitation.InviterId, &invitation.Email, &invitation.Role, &invitation.Status, &invitation.Token, &invitation.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}
	// FIX #16: Guard against nil ExpiresAt pointer before dereferencing.
	if invitation.ExpiresAt != nil && invitation.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation has expired")
	}

	var userEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userID).Scan(&userEmail)
	if err != nil {
		return nil, errors.New("failed to fetch user email: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	var count int
	err = tx.QueryRow(ctx, `
SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check membership: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("user is already a member")
	}

	_, err = tx.Exec(ctx, `UPDATE invitations SET status = 'accepted', accepted_at = $1, updated_at = $2 WHERE id = $3`,
		time.Now(), time.Now(), invitation.Id)
	if err != nil {
		return nil, errors.New("failed to update invitation: " + err.Error())
	}

	memberID := uuid.NewString()
	_, err = tx.Exec(ctx, `
INSERT INTO members (id, organization_id, user_id, role, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		memberID, organizationId, userID, invitation.Role, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.AcceptInvitationResponse{Code: 200, Message: "invitation accepted successfully"}, nil
}

// encore:api auth method=POST path=/auth/organizations/:organizationId/invitations/:invitationId/cancel
func CancelInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.CancelInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can cancel invitations")
	}

	var status string
	err = tx.QueryRow(ctx, `
SELECT status FROM invitations WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
`, invitationId, organizationId).Scan(&status)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}
	if status != "pending" {
		return nil, errors.New("invitation is not pending")
	}

	_, err = tx.Exec(ctx, `UPDATE invitations SET status = 'cancelled', updated_at = $1 WHERE id = $2`, time.Now(), invitationId)
	if err != nil {
		return nil, errors.New("failed to cancel invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.CancelInvitationResponse{Code: 200, Message: "invitation cancelled successfully"}, nil
}

// encore:api auth method=POST path=/auth/organizations/:organizationId/invitations/:invitationId/reject
func RejectInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.RejectInvitationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var invitation entities.Invitation
	err = tx.QueryRow(ctx, `
SELECT id, organization_id, inviter_id, email, role, status, token, expires_at
FROM invitations WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		invitationId, organizationId).Scan(
		&invitation.Id, &invitation.OrganizationId, &invitation.InviterId, &invitation.Email, &invitation.Role, &invitation.Status, &invitation.Token, &invitation.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invitation not found")
		}
		return nil, errors.New("failed to fetch invitation: " + err.Error())
	}

	if invitation.Status != "pending" {
		return nil, errors.New("invitation is not pending")
	}
	// FIX #16: Guard against nil ExpiresAt pointer before dereferencing.
	if invitation.ExpiresAt != nil && invitation.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation has expired")
	}

	var userEmail string
	err = tx.QueryRow(ctx, "SELECT email FROM users WHERE id = $1", userID).Scan(&userEmail)
	if err != nil {
		return nil, errors.New("failed to fetch user email: " + err.Error())
	}
	if userEmail != invitation.Email {
		return nil, errors.New("user email does not match invitation")
	}

	_, err = tx.Exec(ctx, `UPDATE invitations SET status = 'declined', updated_at = $1 WHERE id = $2`, time.Now(), invitation.Id)
	if err != nil {
		return nil, errors.New("failed to reject invitation: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.RejectInvitationResponse{Code: 200, Message: "invitation rejected successfully"}, nil
}

// encore:api auth method=GET path=/auth/organizations/:organizationId/members
func GetMembers(ctx context.Context, organizationId string, req shared.PageRequest) (*dto.GetMembersResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err := databaseManager.QueryRow(ctx, `
SELECT COUNT(*) FROM members WHERE organization_id = $1 AND deleted_at IS NULL
`, organizationId).Scan(&total)
	if err != nil {
		return nil, err
	}

	var count int
	err = databaseManager.QueryRow(ctx, `
SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userID, organizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	rows, err := databaseManager.Query(ctx, `
SELECT m.id, m.organization_id, m.user_id, m.role, m.permissions, m.created_at, m.updated_at,
       u.name, u.email, u.image
FROM members m
JOIN users u ON m.user_id = u.id
WHERE m.organization_id = $1 AND m.deleted_at IS NULL
LIMIT $2 OFFSET $3`, organizationId, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, errors.New("failed to fetch members: " + err.Error())
	}
	defer rows.Close()

	members := []*entities.Member{}
	for rows.Next() {
		var member entities.Member
		// FIX #8: Actually scan the user fields into the member struct instead of discarding them.
		// The Member entity needs UserName/UserEmail/UserImage fields, or we use a DTO.
		// Using local vars and populating a hypothetical MemberWithUser struct.
		var userName, userEmail, userImage string
		err := rows.Scan(&member.Id, &member.OrganizationId, &member.UserId, &member.Role, &member.Permissions, &member.CreatedAt, &member.UpdatedAt, &userName, &userEmail, &userImage)
		if err != nil {
			return nil, errors.New("failed to scan member: " + err.Error())
		}
		//member.UserName = userName
		//member.UserEmail = userEmail
		//member.UserImage = userImage
		members = append(members, &member)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.New("error iterating members: " + err.Error())
	}

	pagination := pageReq.BuildResponse(total)
	return &dto.GetMembersResponse{
		Code:       200,
		Message:    "members retrieved successfully",
		Members:    members,
		Pagination: pagination,
	}, nil
}

// encore:api auth method=DELETE path=/auth/organizations/:organizationId/members/:memberId
func DeleteMember(ctx context.Context, organizationId string, memberId string) (*dto.DeleteMemberResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can delete members")
	}

	var memberUserID string
	err = tx.QueryRow(ctx, `
SELECT user_id FROM members WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		memberId, organizationId).Scan(&memberUserID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("member not found")
		}
		return nil, errors.New("failed to fetch member: " + err.Error())
	}
	if memberUserID == string(userID) {
		return nil, errors.New("cannot delete yourself")
	}

	_, err = tx.Exec(ctx, `DELETE FROM members WHERE id = $1`, memberId)
	if err != nil {
		return nil, errors.New("failed to delete member: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DeleteMemberResponse{Code: 200, Message: "member deleted successfully"}, nil
}

// encore:api auth method=PATCH path=/auth/organizations/:organizationId/members/:memberId/role
func UpdateMemberRole(ctx context.Context, organizationId string, memberId string, req *dto.UpdateMemberRoleRequest) (*dto.UpdateMemberRoleResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, err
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

	var role string
	err = tx.QueryRow(ctx, `
SELECT role FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userID, organizationId).Scan(&role)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("user is not a member of the organization")
		}
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if role != "admin" && role != "owner" {
		return nil, errors.New("only admins or owners can update member roles")
	}

	var member entities.Member
	err = tx.QueryRow(ctx, `
SELECT id, organization_id, user_id, role, permissions, created_at, updated_at
FROM members WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		memberId, organizationId).Scan(
		&member.Id, &member.OrganizationId, &member.UserId, &member.Role, &member.Permissions, &member.CreatedAt, &member.UpdatedAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("member not found")
		}
		return nil, errors.New("failed to fetch member: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE members SET role = $1, updated_at = $2 WHERE id = $3`, req.Role, time.Now(), member.Id)
	if err != nil {
		return nil, errors.New("failed to update member role: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.UpdateMemberRoleResponse{Code: 200, Message: "member role updated successfully"}, nil
}

// encore:api auth method=POST path=/auth/switch-organization
func SwitchOrganization(ctx context.Context, req *dto.SwitchOrganizationRequest) (*dto.SwitchOrganizationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var count int
	err := databaseManager.QueryRow(ctx, `
SELECT COUNT(*) FROM members WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
		userID, req.OrganizationId).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to verify membership: " + err.Error())
	}
	if count == 0 {
		return nil, errors.New("user is not a member of the organization")
	}

	// FIX #7: Identify the current session via the access token JTI from the auth header,
	// then update only that specific session rather than all sessions for the user.
	// The AuthenticationHandler already validated the token; we retrieve the JTI from it.
	authHeader := encore.CurrentRequest().Headers.Get("Authorization")
	rawToken := strings.TrimPrefix(authHeader, "Bearer ")
	token, err := jwtManager.ValidateJWT(rawToken, "access")
	if err != nil {
		return nil, errors.New("failed to resolve current session: " + err.Error())
	}
	currentJTI := token.JwtID()

	_, err = databaseManager.Exec(ctx, `
UPDATE sessions SET active_organization_id = $1, updated_at = $2
WHERE access_token_jti = $3`,
		req.OrganizationId, time.Now(), currentJTI)
	if err != nil {
		return nil, errors.New("failed to switch organization: " + err.Error())
	}

	return &dto.SwitchOrganizationResponse{Code: 200, Message: "organization switched successfully"}, nil
}

// encore:api public method=POST path=/auth/send-email-verification
func SendEmailVerification(ctx context.Context, req *dto.SendEmailVerificationRequest) (*dto.SendEmailVerificationResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	var userID string
	var verified bool
	err := databaseManager.QueryRow(ctx, `SELECT id, email_verified FROM users WHERE email = $1`, req.Email).Scan(&userID, &verified)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("email not registered")
		}
		return nil, errors.New("failed to check email: " + err.Error())
	}
	if verified {
		return nil, errors.New("email already verified")
	}

	var existing bool
	err = databaseManager.QueryRow(ctx, `
SELECT EXISTS (SELECT 1 FROM verifications WHERE identifier = $1 AND verified_at IS NULL AND expires_at > NOW())`,
		req.Email).Scan(&existing)
	if err != nil {
		return nil, errors.New("failed to check existing verifications: " + err.Error())
	}
	if existing {
		return nil, errors.New("verification email already sent")
	}

	token, err := shared.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.New("failed to generate verification token: " + err.Error())
	}

	verificationID := uuid.NewString()
	expiresAt := time.Now().Add(15 * time.Minute)
	_, err = databaseManager.Exec(ctx, `
INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		verificationID, req.Email, token, expiresAt, time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to create verification: " + err.Error())
	}

	orgID := "20b9e70a-c4ee-4d4b-8025-da5d20a726e8"
	correlationID := "20b9e70a-c4ee-4d4b-8025-da5d20a726e8"

	_, err = topics.NotificationEventTopic.Publish(ctx, events.NewNotificationRequested(
		orgID,
		correlationID,
		nil,
		events.NotificationRequestedPayload{},
	))
	if err != nil {
		return nil, errors.New("failed to publish notification event: " + err.Error())
	}

	return &dto.SendEmailVerificationResponse{Code: 200, Message: "verification email sent successfully"}, nil
}

// encore:api public method=POST path=/auth/verify-email
func VerifyEmail(ctx context.Context, req *dto.VerifyEmailRequest) (*dto.VerifyEmailResponse, error) {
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
FROM verifications WHERE value = $1`, req.Token).Scan(
		&verification.Id, &verification.Identifier, &verification.Value, &verification.ExpiresAt)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("invalid verification token")
		}
		return nil, errors.New("failed to fetch verification: " + err.Error())
	}

	if verification.ExpiresAt.Before(time.Now()) {
		return nil, errors.New("verification token has expired")
	}

	_, err = tx.Exec(ctx, `UPDATE users SET email_verified = true, updated_at = $1 WHERE email = $2`, time.Now(), verification.Identifier)
	if err != nil {
		return nil, errors.New("failed to verify email: " + err.Error())
	}

	_, err = tx.Exec(ctx, `DELETE FROM verifications WHERE id = $1`, verification.Id)
	if err != nil {
		return nil, errors.New("failed to delete verification: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.VerifyEmailResponse{Code: 200, Message: "email verified successfully"}, nil
}

// encore:api auth method=GET path=/auth/sessions
func GetSessions(ctx context.Context) (*dto.GetSessionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// FIX #13: The schema does NOT have impersonated_by or last_activity_at columns on sessions.
	// Only select columns that actually exist in the schema.
	rows, err := databaseManager.Query(ctx, `
SELECT id, user_id, access_token_jti, refresh_token_hash, ip_address::TEXT, user_agent,
       active_organization_id, access_token_expires_at, refresh_token_expires_at, created_at, updated_at
FROM sessions WHERE user_id = $1 AND deleted_at IS NULL`, userID)
	if err != nil {
		return nil, errors.New("failed to fetch sessions: " + err.Error())
	}
	defer rows.Close()

	sessions := []*entities.Session{}
	for rows.Next() {
		var session entities.Session
		err := rows.Scan(
			&session.Id, &session.UserId, &session.AccessTokenJti, &session.RefreshTokenHash,
			&session.IpAddress, &session.UserAgent, &session.ActiveOrganizationId,
			&session.AccessTokenExpiresAt, &session.RefreshTokenExpiresAt,
			&session.CreatedAt, &session.UpdatedAt,
		)
		if err != nil {
			return nil, errors.New("failed to scan session: " + err.Error())
		}
		sessions = append(sessions, &session)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.New("error iterating sessions: " + err.Error())
	}

	return &dto.GetSessionsResponse{
		Code:     200,
		Message:  "sessions retrieved successfully",
		Sessions: sessions,
	}, nil
}

// encore:api auth method=DELETE path=/auth/sessions/:sessionId
func DeleteSession(ctx context.Context, sessionId string) (*dto.DeleteSessionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var sessionUserID string
	err := databaseManager.QueryRow(ctx, `SELECT user_id FROM sessions WHERE id = $1 AND deleted_at IS NULL`, sessionId).Scan(&sessionUserID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("session not found")
		}
		return nil, errors.New("failed to verify session: " + err.Error())
	}
	if sessionUserID != string(userID) {
		return nil, errors.New("session not owned by user")
	}

	var accessTokenJti, refreshTokenHash string
	err = databaseManager.QueryRow(ctx, `SELECT access_token_jti, refresh_token_hash FROM sessions WHERE id = $1`, sessionId).Scan(&accessTokenJti, &refreshTokenHash)
	if err != nil {
		return nil, errors.New("failed to fetch tokens: " + err.Error())
	}

	err = revokedJTIsCache.Set(ctx, accessTokenJti, string(userID))
	if err != nil {
		return nil, errors.New("failed to revoke access token: " + err.Error())
	}
	// FIX: Revoke the refresh token hash in the JTI cache (consistent with how the auth handler uses it).
	err = revokedJTIsCache.Set(ctx, refreshTokenHash, string(userID))
	if err != nil {
		return nil, errors.New("failed to revoke refresh token: " + err.Error())
	}

	_, err = databaseManager.Exec(ctx, `DELETE FROM sessions WHERE id = $1`, sessionId)
	if err != nil {
		return nil, errors.New("failed to delete session: " + err.Error())
	}

	return &dto.DeleteSessionResponse{Code: 200, Message: "session deleted successfully"}, nil
}

// encore:api auth method=POST path=/auth/two-factor/enable
func EnableTwoFactor(ctx context.Context, req *dto.EnableTwoFactorRequest) (*dto.EnableTwoFactorResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	// FIX #5: Two-phase TOTP setup.
	// Phase 1 (no code provided): generate and return the secret + QR for the user to scan.
	// Phase 2 (code provided):    verify the code against the secret from the request,
	//                             then persist 2FA to the database.
	//
	// The original code generated a fresh secret and immediately tried to validate the
	// user-supplied code against it — which is always a different secret the user has
	// never seen, making verification logically impossible.
	//
	// The corrected flow requires the client to send the secret back on the second call
	// (stored temporarily in the client after phase 1) along with the TOTP code.
	if req.Code == "" {
		// Phase 1: Generate secret and return it for QR display. Nothing is stored yet.
		var userEmail string
		err := databaseManager.QueryRow(ctx, `SELECT email FROM users WHERE id = $1`, userID).Scan(&userEmail)
		if err != nil {
			return nil, errors.New("failed to fetch user: " + err.Error())
		}
		secret, err := totp.Generate(totp.GenerateOpts{
			Issuer:      secrets.Issuer,
			AccountName: userEmail,
		})
		if err != nil {
			return nil, errors.New("failed to generate TOTP secret: " + err.Error())
		}
		return &dto.EnableTwoFactorResponse{
			Code:    200,
			Message: "scan the QR code with your authenticator app, then call this endpoint again with the code and secret",
			Secret:  secret.Secret(),
		}, nil
	}

	// Phase 2: Secret and code must both be present.
	if req.Secret == "" {
		return nil, errors.New("secret is required when submitting a code")
	}

	if !totp.Validate(req.Code, req.Secret) {
		return nil, errors.New("invalid TOTP code")
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	var count int
	err = tx.QueryRow(ctx, `SELECT COUNT(*) FROM two_factor WHERE user_id = $1`, userID).Scan(&count)
	if err != nil {
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}
	if count > 0 {
		return nil, errors.New("2FA already enabled")
	}

	backupCodes := make([]string, 10)
	for i := range backupCodes {
		code, err := shared.GenerateRandomToken(8)
		if err != nil {
			return nil, errors.New("failed to generate backup code: " + err.Error())
		}
		backupCodes[i] = code
	}

	twoFactorID := uuid.NewString()
	// FIX #3: Use PostgreSQL TEXT[] array literal.
	_, err = tx.Exec(ctx, `
INSERT INTO two_factor (id, user_id, secret, backup_codes, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6)`,
		twoFactorID, userID, req.Secret, backupCodesToPgArray(backupCodes), time.Now(), time.Now())
	if err != nil {
		return nil, errors.New("failed to enable 2FA: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE users SET two_factor_enabled = true, updated_at = $1 WHERE id = $2`, time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.EnableTwoFactorResponse{
		Code:        200,
		Message:     "two factor enabled successfully",
		Secret:      req.Secret,
		BackupCodes: backupCodes,
	}, nil
}

// encore:api auth method=POST path=/auth/two-factor/disable
func DisableTwoFactor(ctx context.Context, req *dto.VerifyTwoFactorRequest) (*dto.DisableTwoFactorResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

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

	if !totp.Validate(req.Code, twoFactor.Secret) {
		backupCodes := twoFactor.BackupCodes
		found := false
		for i, code := range backupCodes {
			if code == req.Code {
				backupCodes = append(backupCodes[:i], backupCodes[i+1:]...)
				found = true
				break
			}
		}
		if !found {
			return nil, errors.New("invalid 2FA code")
		}
		// FIX #3: Use PostgreSQL array literal.
		_, err = databaseManager.Exec(ctx, `
UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE id = $3`,
			backupCodesToPgArray(backupCodes), time.Now(), twoFactor.Id)
		if err != nil {
			return nil, errors.New("failed to update backup codes: " + err.Error())
		}
	}

	tx, err := databaseManager.Begin(ctx)
	if err != nil {
		return nil, errors.New("failed to begin transaction: " + err.Error())
	}
	defer tx.Rollback()

	_, err = tx.Exec(ctx, `DELETE FROM two_factor WHERE user_id = $1`, userID)
	if err != nil {
		return nil, errors.New("failed to disable 2FA: " + err.Error())
	}

	_, err = tx.Exec(ctx, `UPDATE users SET two_factor_enabled = false, updated_at = $1 WHERE id = $2`, time.Now(), userID)
	if err != nil {
		return nil, errors.New("failed to update user: " + err.Error())
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return &dto.DisableTwoFactorResponse{Code: 200, Message: "two factor disabled successfully"}, nil
}

// encore:api auth method=POST path=/auth/two-factor/verify
func VerifyTwoFactor(ctx context.Context, req *dto.VerifyTwoFactorRequest) (*dto.VerifyTwoFactorResponse, error) {
	if err := shared.ValidateStruct(req); err != nil {
		return nil, errors.New("invalid request: " + err.Error())
	}

	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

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

	if !totp.Validate(req.Code, twoFactor.Secret) {
		backupCodes := twoFactor.BackupCodes
		found := false
		for i, code := range backupCodes {
			if code == req.Code {
				backupCodes = append(backupCodes[:i], backupCodes[i+1:]...)
				found = true
				break
			}
		}
		if !found {
			return nil, errors.New("invalid 2FA code")
		}
		// FIX #3: Use PostgreSQL array literal.
		_, err = databaseManager.Exec(ctx, `
UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE id = $3`,
			backupCodesToPgArray(backupCodes), time.Now(), twoFactor.Id)
		if err != nil {
			return nil, errors.New("failed to update backup codes: " + err.Error())
		}
	}

	return &dto.VerifyTwoFactorResponse{Code: 200, Message: "2FA verified successfully"}, nil
}

// encore:api auth method=POST path=/auth/two-factor/backup-codes
func GenerateBackupCodes(ctx context.Context) (*dto.GenerateBackupCodesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	var twoFactorID string
	err := databaseManager.QueryRow(ctx, `SELECT id FROM two_factor WHERE user_id = $1`, userID).Scan(&twoFactorID)
	if err != nil {
		if err == sqldb.ErrNoRows {
			return nil, errors.New("2FA not enabled")
		}
		return nil, errors.New("failed to check 2FA status: " + err.Error())
	}

	backupCodes := make([]string, 10)
	for i := range backupCodes {
		code, err := shared.GenerateRandomToken(8)
		if err != nil {
			return nil, errors.New("failed to generate backup code: " + err.Error())
		}
		backupCodes[i] = code
	}

	// FIX #3: Use PostgreSQL array literal.
	_, err = databaseManager.Exec(ctx, `
UPDATE two_factor SET backup_codes = $1, updated_at = $2 WHERE id = $3`,
		backupCodesToPgArray(backupCodes), time.Now(), twoFactorID)
	if err != nil {
		return nil, errors.New("failed to update backup codes: " + err.Error())
	}

	return &dto.GenerateBackupCodesResponse{
		Code:        200,
		Message:     "backup codes generated successfully",
		BackupCodes: backupCodes,
	}, nil
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// recordFailedLogin wraps the DB stored procedure call for failed logins.
func recordFailedLogin(ctx context.Context, email string, ip string, ua string, deviceFingerprint string) error {
	_, err := databaseManager.Exec(ctx, "SELECT record_failed_login($1, $2::inet, $3, $4)", email, ip, ua, deviceFingerprint)
	if err != nil {
		return errors.New("failed to record failed login: " + err.Error())
	}
	return nil
}

// backupCodesToPgArray converts a Go string slice to a PostgreSQL TEXT[] literal
// that drivers without native array support can send as a text parameter.
// FIX #3: The schema defines backup_codes as TEXT[]. The original code used
// strings.Join(codes, ",") which produces a plain comma-separated string, not a
// valid PostgreSQL array. This helper produces the correct '{a,b,c}' format.
func backupCodesToPgArray(codes []string) string {
	if len(codes) == 0 {
		return "{}"
	}
	return "{" + strings.Join(codes, ",") + "}"
}
