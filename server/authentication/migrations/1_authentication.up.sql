-- ============================================================================
-- MICROSERVICE: authentication
-- Version:      001
-- Description:  Production-grade authentication schema following OAuth 2.1,
--               PKCE (S256 only), refresh token rotation, device trust,
--               account lockout, 2FA (TOTP), and full security audit trail.
--               Agnostic to business logic — reusable for any SaaS platform.
-- PostgreSQL:   14+
-- Dependencies: none (standalone microservice)
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

-- User global role (coarse-grained; fine-grained handled by organizations service)
CREATE TYPE auth_user_role AS ENUM ('user', 'admin', 'super_admin');

-- OAuth / SSO provider identifiers
CREATE TYPE auth_provider AS ENUM (
    'credentials', 'google', 'github', 'microsoft', 'apple',
    'facebook', 'twitter', 'linkedin', 'custom'
);

-- Device trust level
CREATE TYPE device_type AS ENUM ('desktop', 'mobile', 'tablet', 'unknown');

-- Token purpose
CREATE TYPE token_type AS ENUM ('access', 'refresh');

-- ============================================================================
-- USERS
-- Core identity record. No business logic — only auth-level attributes.
-- ============================================================================
CREATE TABLE users (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email                   VARCHAR(255) NOT NULL,
    email_verified          BOOLEAN     NOT NULL DEFAULT FALSE,
    email_verified_at       TIMESTAMPTZ,
    name                    TEXT        NOT NULL,
    avatar_url              TEXT,
    role                    auth_user_role NOT NULL DEFAULT 'user',

    -- Account status
    is_active               BOOLEAN     NOT NULL DEFAULT TRUE,
    banned                  BOOLEAN     NOT NULL DEFAULT FALSE,
    ban_reason              TEXT,
    ban_expires_at          TIMESTAMPTZ,

    -- MFA
    two_factor_enabled      BOOLEAN     NOT NULL DEFAULT FALSE,

    -- Lockout (progressive delay)
    locked_until            TIMESTAMPTZ,
    failed_login_count      INT         NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
    last_failed_login_at    TIMESTAMPTZ,

    -- Login stats
    last_login_at           TIMESTAMPTZ,
    login_count             INT         NOT NULL DEFAULT 0 CHECK (login_count >= 0),

    -- Locale / regional
    timezone                TEXT        NOT NULL DEFAULT 'UTC',
    locale                  TEXT        NOT NULL DEFAULT 'en',

    -- Extensible
    preferences             JSONB       NOT NULL DEFAULT '{}'::JSONB,
    metadata                JSONB       NOT NULL DEFAULT '{}'::JSONB,

    -- Soft-delete
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT users_email_format CHECK (
        email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
    ),
    CONSTRAINT users_email_unique UNIQUE (email)
);

-- Indexes
CREATE UNIQUE INDEX idx_users_email_active
    ON users (email)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_users_role
    ON users (role)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_users_locked
    ON users (locked_until)
    WHERE locked_until IS NOT NULL;

CREATE INDEX idx_users_failed_logins
    ON users (failed_login_count)
    WHERE failed_login_count > 0;

CREATE INDEX idx_users_email_trgm
    ON users USING GIN (email gin_trgm_ops);

CREATE INDEX idx_users_banned
    ON users (banned, ban_expires_at)
    WHERE banned = TRUE;

COMMENT ON TABLE  users IS 'Core auth identity. No business data. Owned by authentication service.';
COMMENT ON COLUMN users.locked_until IS 'Null = not locked. Progressive lockout: 5 fails → 30 min.';
COMMENT ON COLUMN users.metadata IS 'Reserved for auth-layer extensions (SSO attributes, etc.)';

-- ============================================================================
-- OAUTH ACCOUNTS
-- Linked external identity providers. Tokens encrypted at application layer.
-- ============================================================================
CREATE TABLE accounts (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    provider                    auth_provider NOT NULL,
    provider_account_id         TEXT        NOT NULL,

    -- Encrypted tokens (pgp_sym_encrypt at application layer)
    id_token                    TEXT,           -- ENCRYPTED
    access_token                TEXT,           -- ENCRYPTED
    refresh_token               TEXT,           -- ENCRYPTED
    access_token_expires_at     TIMESTAMPTZ,
    refresh_token_expires_at    TIMESTAMPTZ,
    scope                       TEXT,

    -- Credential login (bcrypt hash, never plaintext)
    password_hash               TEXT,

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT accounts_provider_unique UNIQUE (provider, provider_account_id),
    CONSTRAINT accounts_password_provider CHECK (
        provider != 'credentials' OR password_hash IS NOT NULL
    )
);

CREATE INDEX idx_accounts_user_id  ON accounts (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_accounts_provider ON accounts (provider, provider_account_id);

COMMENT ON COLUMN accounts.access_token   IS 'ENCRYPTED via pgp_sym_encrypt(token, app.encryption_key)';
COMMENT ON COLUMN accounts.refresh_token  IS 'ENCRYPTED via pgp_sym_encrypt(token, app.encryption_key)';
COMMENT ON COLUMN accounts.password_hash  IS 'bcrypt ($2b$12$) hash. Never store plaintext.';

-- ============================================================================
-- SESSIONS  (OAuth 2.1 + Refresh Token Rotation)
-- access_token_jti  = JWT ID claim (never the token itself)
-- refresh_token_hash = SHA-256 of the raw refresh token (never the token itself)
-- token_family      = links a chain of rotated tokens for reuse detection
-- ============================================================================
CREATE TABLE sessions (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,

    -- JWT identifiers — NEVER store the raw token
    access_token_jti            TEXT        NOT NULL,
    refresh_token_hash          TEXT        NOT NULL,   -- SHA-256 hex of raw token

    -- Network context (for anomaly detection)
    ip_address                  INET,
    user_agent                  TEXT,
    device_fingerprint          TEXT,       -- ≥32 chars client-generated fingerprint

    -- Token family for rotation + reuse detection (OAuth 2.1)
    token_family                UUID,       -- FK resolved after refresh_token_families

    -- Active org context (cross-service convenience, nullable)
    active_organization_id      UUID,

    -- Expiry
    access_token_expires_at     TIMESTAMPTZ NOT NULL,
    refresh_token_expires_at    TIMESTAMPTZ NOT NULL,

    -- Soft-delete (= revocation)
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT sessions_jti_unique    UNIQUE (access_token_jti),
    CONSTRAINT sessions_refresh_unique UNIQUE (refresh_token_hash),
    CONSTRAINT sessions_timing CHECK (refresh_token_expires_at > access_token_expires_at),
    CONSTRAINT sessions_fingerprint_length CHECK (
        device_fingerprint IS NULL OR length(device_fingerprint) >= 32
    )
);

CREATE INDEX idx_sessions_user_id          ON sessions (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_access_jti       ON sessions (access_token_jti) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_refresh_hash     ON sessions (refresh_token_hash) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_expires          ON sessions (refresh_token_expires_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_token_family     ON sessions (token_family) WHERE token_family IS NOT NULL;
CREATE INDEX idx_sessions_device           ON sessions (user_id, device_fingerprint) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_ip               ON sessions (user_id, ip_address) WHERE deleted_at IS NULL;

COMMENT ON TABLE  sessions IS 'OAuth 2.1 session store. JTIs only — raw tokens never persisted.';
COMMENT ON COLUMN sessions.refresh_token_hash IS 'SHA-256(raw_refresh_token). App verifies by hashing inbound token.';

-- ============================================================================
-- REFRESH TOKEN FAMILIES  (OAuth 2.1 Rotation + Reuse Detection)
-- A family is created once per login. Every rotation stays in the same family.
-- If a used token is replayed → whole family is invalidated (compromise signal).
-- ============================================================================
CREATE TABLE refresh_token_families (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id           UUID        NOT NULL,
    user_id             UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    device_fingerprint  TEXT,
    is_compromised      BOOLEAN     NOT NULL DEFAULT FALSE,
    compromised_at      TIMESTAMPTZ,
    last_rotation_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rotation_count      INT         NOT NULL DEFAULT 0 CHECK (rotation_count >= 0),
    metadata            JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT rtf_family_id_unique UNIQUE (family_id)
);

CREATE INDEX idx_rtf_user        ON refresh_token_families (user_id, is_compromised);
CREATE INDEX idx_rtf_family      ON refresh_token_families (family_id);
CREATE INDEX idx_rtf_compromised ON refresh_token_families (is_compromised, compromised_at DESC)
    WHERE is_compromised = TRUE;

-- Resolve circular FK: sessions → refresh_token_families
ALTER TABLE sessions
    ADD CONSTRAINT fk_sessions_token_family
    FOREIGN KEY (token_family) REFERENCES refresh_token_families (family_id) ON DELETE SET NULL;

-- ============================================================================
-- TOKEN HASHES
-- Per-rotation record. Once used=TRUE the token is consumed.
-- Reuse of a consumed hash triggers family compromise.
-- ============================================================================
CREATE TABLE token_hashes (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    token_family    UUID        NOT NULL REFERENCES refresh_token_families (family_id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash      TEXT        NOT NULL,   -- SHA-256 hex, UNIQUE
    used            BOOLEAN     NOT NULL DEFAULT FALSE,
    used_at         TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    metadata        JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT token_hashes_hash_unique UNIQUE (token_hash),
    CONSTRAINT token_hashes_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_token_hashes_hash    ON token_hashes (token_hash) WHERE used = FALSE;
CREATE INDEX idx_token_hashes_family  ON token_hashes (token_family, used) WHERE used = FALSE;
CREATE INDEX idx_token_hashes_user    ON token_hashes (user_id, created_at DESC);
CREATE INDEX idx_token_hashes_expires ON token_hashes (expires_at DESC) WHERE used = FALSE;

COMMENT ON TABLE token_hashes IS 'Stores SHA-256 of each refresh token. Enables single-use enforcement.';

-- ============================================================================
-- REVOKED TOKENS  (RFC 7009 Token Revocation)
-- Populated on explicit revocation (logout, password-change, ban).
-- Checked on every token validation request.
-- ============================================================================
CREATE TABLE revoked_tokens (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    jti         TEXT        NOT NULL,
    user_id     UUID        REFERENCES users (id) ON DELETE CASCADE,
    token_type  token_type  NOT NULL,
    revoked_by  UUID        REFERENCES users (id) ON DELETE SET NULL,
    reason      TEXT,
    revoked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,   -- TTL for cleanup
    metadata    JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT revoked_tokens_jti_unique UNIQUE (jti),
    CONSTRAINT revoked_tokens_expiry CHECK (expires_at > revoked_at)
);

CREATE INDEX idx_revoked_tokens_jti     ON revoked_tokens (jti, expires_at);
CREATE INDEX idx_revoked_tokens_user    ON revoked_tokens (user_id, revoked_at DESC);
CREATE INDEX idx_revoked_tokens_expires ON revoked_tokens (expires_at DESC);

-- ============================================================================
-- PKCE CHALLENGES  (OAuth 2.1 — S256 only, RFC 7636)
-- ============================================================================
CREATE TABLE pkce_challenges (
    id                      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    code_challenge          TEXT    NOT NULL,
    code_challenge_method   TEXT    NOT NULL DEFAULT 'S256',
    code_verifier           TEXT    NOT NULL,
    user_id                 UUID    REFERENCES users (id) ON DELETE CASCADE,
    client_id               TEXT,
    redirect_uri            TEXT    NOT NULL,
    scope                   TEXT,
    state                   TEXT    NOT NULL,
    nonce                   TEXT,
    used                    BOOLEAN NOT NULL DEFAULT FALSE,
    used_at                 TIMESTAMPTZ,
    expires_at              TIMESTAMPTZ NOT NULL,
    metadata                JSONB   NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pkce_challenge_unique UNIQUE (code_challenge),
    CONSTRAINT pkce_method_s256_only CHECK (code_challenge_method = 'S256'),
    CONSTRAINT pkce_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_pkce_challenge ON pkce_challenges (code_challenge) WHERE used = FALSE;
CREATE INDEX idx_pkce_state     ON pkce_challenges (state) WHERE used = FALSE;
CREATE INDEX idx_pkce_expires   ON pkce_challenges (expires_at DESC) WHERE used = FALSE;

COMMENT ON COLUMN pkce_challenges.code_challenge_method IS
    'OAuth 2.1 mandates S256 (plain is prohibited). Enforced by CHECK constraint.';

-- ============================================================================
-- PASSWORD RESETS
-- token_hash = SHA-256(raw_token). Raw token sent via email; never stored.
-- ============================================================================
CREATE TABLE password_resets (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  TEXT        NOT NULL,   -- SHA-256 hex
    ip_address  INET,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pwd_resets_token_unique UNIQUE (token_hash)
);

CREATE INDEX idx_pwd_resets_user    ON password_resets (user_id);
CREATE INDEX idx_pwd_resets_token   ON password_resets (token_hash) WHERE used_at IS NULL;
CREATE INDEX idx_pwd_resets_expires ON password_resets (expires_at) WHERE used_at IS NULL;

COMMENT ON COLUMN password_resets.token_hash IS
    'SHA-256 of the raw token emailed to user. App verifies by hashing inbound value.';

-- ============================================================================
-- TWO-FACTOR AUTHENTICATION  (TOTP, RFC 6238)
-- ============================================================================
CREATE TABLE two_factor (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID    NOT NULL REFERENCES users (id) ON DELETE CASCADE,

    -- ENCRYPTED via pgp_sym_encrypt(secret, app.encryption_key)
    secret          TEXT    NOT NULL,
    -- bcrypt hashes of backup codes (one-time use)
    backup_codes    TEXT[]  NOT NULL DEFAULT '{}',
    -- Track which backup codes were consumed
    backup_codes_used BOOLEAN[] NOT NULL DEFAULT '{}',

    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT two_factor_user_unique UNIQUE (user_id)
);

CREATE INDEX idx_two_factor_user ON two_factor (user_id) WHERE deleted_at IS NULL;

COMMENT ON COLUMN two_factor.secret       IS 'ENCRYPTED TOTP base32 secret.';
COMMENT ON COLUMN two_factor.backup_codes IS 'Array of bcrypt hashes. App checks and removes used codes.';

-- ============================================================================
-- VERIFICATIONS  (email / phone / magic-link OTPs)
-- ============================================================================
CREATE TABLE verifications (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier      TEXT    NOT NULL,   -- email or phone
    value           TEXT    NOT NULL,   -- hashed OTP or signed token
    type            TEXT    NOT NULL DEFAULT 'email_verification'
                    CHECK (type IN (
                        'email_verification', 'phone_verification',
                        'magic_link', 'email_change', 'phone_change'
                    )),
    attempts        INT     NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 10),
    verified_at     TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT verifications_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_verifications_identifier ON verifications (identifier, type);
CREATE INDEX idx_verifications_expires    ON verifications (expires_at) WHERE verified_at IS NULL;

-- ============================================================================
-- TRUSTED DEVICES
-- ============================================================================
CREATE TABLE trusted_devices (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    device_fingerprint  TEXT        NOT NULL,
    device_name         TEXT,
    device_type         device_type NOT NULL DEFAULT 'unknown',
    ip_address          INET,
    user_agent          TEXT,
    is_trusted          BOOLEAN     NOT NULL DEFAULT FALSE,
    trust_expires_at    TIMESTAMPTZ,
    first_seen_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata            JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT trusted_devices_unique UNIQUE (user_id, device_fingerprint)
);

CREATE INDEX idx_trusted_devices_user        ON trusted_devices (user_id, is_trusted);
CREATE INDEX idx_trusted_devices_fingerprint ON trusted_devices (device_fingerprint);
CREATE INDEX idx_trusted_devices_expires     ON trusted_devices (trust_expires_at DESC)
    WHERE trust_expires_at IS NOT NULL;

-- ============================================================================
-- LOGIN ATTEMPTS  (rate limiting + lockout source of truth)
-- ============================================================================
CREATE TABLE login_attempts (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email               TEXT        NOT NULL,
    ip_address          INET        NOT NULL,
    user_agent          TEXT,
    device_fingerprint  TEXT,
    success             BOOLEAN     NOT NULL DEFAULT FALSE,
    failure_reason      TEXT        CHECK (failure_reason IN (
        'invalid_password', 'invalid_email', 'invalid_2fa',
        'account_banned', 'account_locked', 'max_sessions',
        'rate_limited', 'other'
    )),
    attempted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_login_email_time   ON login_attempts (email, attempted_at DESC);
CREATE INDEX idx_login_ip_time      ON login_attempts (ip_address, attempted_at DESC);
CREATE INDEX idx_login_failed       ON login_attempts (email, ip_address, attempted_at DESC)
    WHERE success = FALSE;
CREATE INDEX idx_login_cleanup      ON login_attempts (created_at DESC);

-- Partition hint: consider BRIN for time-ordered inserts at scale
CREATE INDEX idx_login_brin ON login_attempts USING BRIN (attempted_at);

-- ============================================================================
-- API KEYS  (machine-to-machine, scoped per service consumer)
-- key_hash = SHA-256(raw_key). Prefix stored for UX (e.g. "sk_live_abc123…").
-- ============================================================================
CREATE TABLE api_keys (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- owner resolved by calling service (org_id, user_id, etc.)
    owner_type      TEXT        NOT NULL CHECK (owner_type IN ('organization', 'user', 'service')),
    owner_id        UUID        NOT NULL,
    name            TEXT        NOT NULL,
    key_hash        TEXT        NOT NULL,
    prefix          TEXT        NOT NULL,   -- e.g. "sk_live_abc1"
    permissions     TEXT[]      NOT NULL DEFAULT ARRAY['read'],
    last_used_at    TIMESTAMPTZ,
    last_used_ip    INET,
    expires_at      TIMESTAMPTZ,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_by      UUID        REFERENCES users (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT api_keys_hash_unique UNIQUE (key_hash)
);

CREATE INDEX idx_api_keys_owner  ON api_keys (owner_type, owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_api_keys_hash   ON api_keys (key_hash) WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys (prefix);
CREATE INDEX idx_api_keys_perms  ON api_keys USING GIN (permissions);

COMMENT ON COLUMN api_keys.key_hash IS 'SHA-256(raw_key). Prefix allows UX identification without exposing secret.';

-- ============================================================================
-- SECURITY EVENTS  (immutable audit trail)
-- ============================================================================
CREATE TABLE security_events (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID    REFERENCES users (id) ON DELETE SET NULL,
    event_type          TEXT    NOT NULL CHECK (event_type IN (
        'login_success',
        'login_failed_invalid_password',
        'login_failed_invalid_email',
        'login_failed_invalid_2fa',
        'login_failed_banned',
        'login_failed_locked',
        'login_failed_max_sessions',
        'login_rate_limit',
        'logout',
        'token_generated',
        'token_refreshed',
        'token_revoked',
        'token_reuse_detected',
        'password_changed',
        'password_reset_requested',
        'password_reset_completed',
        'email_verified',
        'email_changed',
        '2fa_enabled',
        '2fa_disabled',
        '2fa_backup_code_used',
        'session_terminated',
        'all_sessions_terminated',
        'account_locked',
        'account_unlocked',
        'account_banned',
        'account_deleted',
        'api_key_created',
        'api_key_revoked',
        'device_trusted',
        'device_untrusted',
        'suspicious_activity',
        'pkce_challenge_created',
        'pkce_challenge_used',
        'oauth_account_linked',
        'oauth_account_unlinked'
    )),
    ip_address          INET,
    user_agent          TEXT,
    device_fingerprint  TEXT,
    country             TEXT,
    city                TEXT,
    -- 0=benign, 100=critical. Drives alerting thresholds.
    risk_score          SMALLINT NOT NULL DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
    metadata            JSONB   NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- security_events is append-only; no updated_at
CREATE INDEX idx_sec_events_user    ON security_events (user_id, created_at DESC);
CREATE INDEX idx_sec_events_type    ON security_events (event_type, created_at DESC);
CREATE INDEX idx_sec_events_risk    ON security_events (risk_score DESC, created_at DESC)
    WHERE risk_score >= 70;
CREATE INDEX idx_sec_events_device  ON security_events (device_fingerprint, created_at DESC);
CREATE INDEX idx_sec_events_ip      ON security_events (ip_address, created_at DESC);
CREATE INDEX idx_sec_events_brin    ON security_events USING BRIN (created_at);

COMMENT ON COLUMN security_events.risk_score IS
    '0=normal, 30=low-risk change, 50=moderate, 70=high, 90=critical (reuse/breach signal)';

-- ============================================================================
-- RATE LIMIT BUCKETS  (sliding-window, per identifier+endpoint)
-- ============================================================================
CREATE TABLE rate_limit_buckets (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier      TEXT        NOT NULL,   -- IP, user_id, email, api_key_prefix
    endpoint        TEXT        NOT NULL,   -- e.g. "POST /auth/login"
    request_count   INT         NOT NULL DEFAULT 0 CHECK (request_count >= 0),
    window_start    TIMESTAMPTZ NOT NULL,
    window_end      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT rl_bucket_unique UNIQUE (identifier, endpoint, window_start),
    CONSTRAINT rl_window CHECK (window_end > window_start)
);

CREATE INDEX idx_rl_bucket_lookup ON rate_limit_buckets (identifier, endpoint, window_start);
CREATE INDEX idx_rl_bucket_expire ON rate_limit_buckets (window_end DESC);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- ── updated_at trigger helper ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION auth_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ── Record failed login + progressive lockout ────────────────────────────────
CREATE OR REPLACE FUNCTION auth_record_failed_login(
    p_email             TEXT,
    p_ip                INET,
    p_user_agent        TEXT    DEFAULT NULL,
    p_device_fp         TEXT    DEFAULT NULL,
    p_failure_reason    TEXT    DEFAULT 'invalid_password',
    p_max_attempts      INT     DEFAULT 5,
    p_lockout_minutes   INT     DEFAULT 30
)
RETURNS TABLE (
    is_locked       BOOLEAN,
    locked_until    TIMESTAMPTZ,
    attempts        INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_user_id   UUID;
    v_attempts  INT;
BEGIN
    -- Increment counter
    UPDATE users
    SET
        failed_login_count   = failed_login_count + 1,
        last_failed_login_at = NOW(),
        updated_at           = NOW()
    WHERE email = p_email AND deleted_at IS NULL
    RETURNING id, failed_login_count
    INTO v_user_id, v_attempts;

    -- Apply lockout when threshold reached
    IF v_attempts >= p_max_attempts THEN
        UPDATE users
        SET locked_until = NOW() + (p_lockout_minutes || ' minutes')::INTERVAL,
            updated_at   = NOW()
        WHERE id = v_user_id;

        INSERT INTO security_events (user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
        VALUES (v_user_id, 'account_locked', p_ip, p_user_agent, p_device_fp, 90);
    END IF;

    -- Audit trail
    INSERT INTO login_attempts (email, ip_address, user_agent, device_fingerprint, success, failure_reason)
    VALUES (p_email, p_ip, p_user_agent, p_device_fp, FALSE, p_failure_reason);

    RETURN QUERY
    SELECT
        COALESCE(u.locked_until > NOW(), FALSE),
        u.locked_until,
        v_attempts
    FROM users u
    WHERE u.id = v_user_id;
END;
$$;

-- ── Reset lockout on successful authentication ───────────────────────────────
CREATE OR REPLACE FUNCTION auth_reset_failed_login(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    UPDATE users
    SET
        failed_login_count   = 0,
        locked_until         = NULL,
        last_failed_login_at = NULL,
        last_login_at        = NOW(),
        login_count          = login_count + 1,
        updated_at           = NOW()
    WHERE id = p_user_id;
END;
$$;

-- ── OAuth 2.1 token reuse detection ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION auth_detect_token_reuse(
    p_token_hash    TEXT,
    p_family_id     UUID
)
RETURNS TABLE (
    is_reused           BOOLEAN,
    user_id             UUID,
    should_invalidate   BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_used      BOOLEAN;
    v_user_id   UUID;
BEGIN
    SELECT th.used, th.user_id
    INTO v_used, v_user_id
    FROM token_hashes th
    WHERE th.token_hash = p_token_hash
      AND th.token_family = p_family_id;

    -- Token not found in family → definite attack signal
    IF NOT FOUND THEN
        RETURN QUERY SELECT TRUE, NULL::UUID, TRUE;
        RETURN;
    END IF;

    -- Token already consumed → replay attack
    IF v_used THEN
        -- Poison the whole family
        UPDATE refresh_token_families
        SET is_compromised = TRUE,
            compromised_at = NOW(),
            updated_at     = NOW()
        WHERE family_id = p_family_id;

        -- Invalidate all sessions in this family
        UPDATE sessions
        SET deleted_at = NOW()
        WHERE token_family = p_family_id
          AND deleted_at IS NULL;

        INSERT INTO security_events (user_id, event_type, risk_score, metadata)
        VALUES (v_user_id, 'token_reuse_detected', 100,
            jsonb_build_object('family_id', p_family_id, 'token_hash', p_token_hash));

        RETURN QUERY SELECT TRUE, v_user_id, TRUE;
    ELSE
        -- Legitimate use — mark consumed
        UPDATE token_hashes
        SET used    = TRUE,
            used_at = NOW()
        WHERE token_hash = p_token_hash
          AND token_family = p_family_id;

        RETURN QUERY SELECT FALSE, v_user_id, FALSE;
    END IF;
END;
$$;

-- ── Sliding-window rate limit check ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION auth_check_rate_limit(
    p_identifier        TEXT,
    p_endpoint          TEXT,
    p_max_requests      INT,
    p_window_minutes    INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_window_start  TIMESTAMPTZ;
    v_count         INT;
BEGIN
    v_window_start := NOW() - (p_window_minutes || ' minutes')::INTERVAL;

    -- Purge stale windows
    DELETE FROM rate_limit_buckets WHERE window_end < v_window_start;

    SELECT COALESCE(SUM(request_count), 0)
    INTO v_count
    FROM rate_limit_buckets
    WHERE identifier   = p_identifier
      AND endpoint     = p_endpoint
      AND window_start >= v_window_start;

    IF v_count >= p_max_requests THEN
        RETURN FALSE;
    END IF;

    INSERT INTO rate_limit_buckets (identifier, endpoint, request_count, window_start, window_end)
    VALUES (p_identifier, p_endpoint, 1, NOW(), NOW() + (p_window_minutes || ' minutes')::INTERVAL)
    ON CONFLICT (identifier, endpoint, window_start)
    DO UPDATE SET request_count = rate_limit_buckets.request_count + 1,
                  updated_at    = NOW();

    RETURN TRUE;
END;
$$;

-- ── Purge expired security data (run via pg_cron) ───────────────────────────
CREATE OR REPLACE FUNCTION auth_cleanup_expired()
RETURNS TABLE (
    revoked_tokens_deleted  INT,
    token_hashes_deleted    INT,
    families_deleted        INT,
    rate_buckets_deleted    INT,
    pkce_deleted            INT,
    login_attempts_deleted  INT,
    sessions_deleted        INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_rt INT; v_th INT; v_fam INT; v_rl INT; v_pkce INT; v_la INT; v_sess INT;
BEGIN
    WITH d AS (DELETE FROM revoked_tokens    WHERE expires_at < NOW() - INTERVAL '1 day' RETURNING id) SELECT COUNT(*) INTO v_rt   FROM d;
    WITH d AS (DELETE FROM token_hashes      WHERE expires_at < NOW() - INTERVAL '1 day' AND used = TRUE RETURNING id) SELECT COUNT(*) INTO v_th   FROM d;
    WITH d AS (DELETE FROM refresh_token_families WHERE is_compromised AND compromised_at < NOW() - INTERVAL '30 days' RETURNING id) SELECT COUNT(*) INTO v_fam  FROM d;
    WITH d AS (DELETE FROM rate_limit_buckets WHERE window_end < NOW() - INTERVAL '1 hour' RETURNING id) SELECT COUNT(*) INTO v_rl   FROM d;
    WITH d AS (DELETE FROM pkce_challenges   WHERE expires_at < NOW() AND used = TRUE RETURNING id) SELECT COUNT(*) INTO v_pkce FROM d;
    WITH d AS (DELETE FROM login_attempts    WHERE created_at < NOW() - INTERVAL '90 days' RETURNING id) SELECT COUNT(*) INTO v_la   FROM d;
    WITH d AS (DELETE FROM sessions          WHERE refresh_token_expires_at < NOW() - INTERVAL '7 days' AND deleted_at IS NOT NULL RETURNING id) SELECT COUNT(*) INTO v_sess FROM d;

    RETURN QUERY SELECT v_rt, v_th, v_fam, v_rl, v_pkce, v_la, v_sess;
END;
$$;

-- ── Log 2FA/email security events on user update ────────────────────────────
CREATE OR REPLACE FUNCTION auth_log_user_security_changes()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.two_factor_enabled IS DISTINCT FROM NEW.two_factor_enabled THEN
        INSERT INTO security_events (user_id, event_type, risk_score)
        VALUES (NEW.id,
            CASE WHEN NEW.two_factor_enabled THEN '2fa_enabled' ELSE '2fa_disabled' END,
            CASE WHEN NEW.two_factor_enabled THEN 0 ELSE 50 END);
    END IF;

    IF OLD.email_verified = FALSE AND NEW.email_verified = TRUE THEN
        INSERT INTO security_events (user_id, event_type, risk_score)
        VALUES (NEW.id, 'email_verified', 0);
    END IF;

    IF OLD.banned = FALSE AND NEW.banned = TRUE THEN
        INSERT INTO security_events (user_id, event_type, risk_score)
        VALUES (NEW.id, 'account_banned', 100);
    END IF;
    RETURN NEW;
END;
$$;

-- ── Log password change on account update ───────────────────────────────────
CREATE OR REPLACE FUNCTION auth_log_password_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.password_hash IS DISTINCT FROM NEW.password_hash AND NEW.password_hash IS NOT NULL THEN
        INSERT INTO security_events (user_id, event_type, risk_score)
        VALUES (NEW.user_id, 'password_changed', 30);
    END IF;
    RETURN NEW;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- updated_at automation
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'users', 'accounts', 'sessions', 'refresh_token_families',
        'trusted_devices', 'password_resets', 'two_factor',
        'verifications', 'api_keys', 'rate_limit_buckets'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION auth_set_updated_at();',
            t, t, t
        );
    END LOOP;
END $$;

-- Security audit triggers
CREATE TRIGGER trg_users_security_audit
    AFTER UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION auth_log_user_security_changes();

CREATE TRIGGER trg_accounts_password_audit
    AFTER UPDATE OF password_hash ON accounts
    FOR EACH ROW
    EXECUTE FUNCTION auth_log_password_change();

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Security dashboard (last 30 days)
CREATE OR REPLACE VIEW v_auth_security_dashboard AS
SELECT
    DATE(created_at)        AS event_date,
    event_type,
    COUNT(*)                AS event_count,
    AVG(risk_score)::NUMERIC(5,2) AS avg_risk_score,
    COUNT(DISTINCT user_id) AS unique_users,
    COUNT(DISTINCT ip_address) AS unique_ips
FROM security_events
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at), event_type
ORDER BY event_date DESC, event_count DESC;

-- High-risk activity feed
CREATE OR REPLACE VIEW v_auth_high_risk AS
SELECT
    se.user_id, u.email, se.event_type,
    se.ip_address, se.device_fingerprint,
    se.risk_score, se.created_at, se.metadata
FROM security_events se
JOIN users u ON se.user_id = u.id
WHERE se.risk_score >= 70
  AND se.created_at > NOW() - INTERVAL '7 days'
ORDER BY se.risk_score DESC, se.created_at DESC;

-- Compromised token families
CREATE OR REPLACE VIEW v_auth_compromised_families AS
SELECT
    rtf.family_id, rtf.user_id, u.email,
    rtf.device_fingerprint, rtf.compromised_at,
    rtf.rotation_count,
    COUNT(th.id)                             AS total_tokens,
    COUNT(th.id) FILTER (WHERE th.used)      AS tokens_consumed
FROM refresh_token_families rtf
JOIN users u ON rtf.user_id = u.id
LEFT JOIN token_hashes th ON rtf.family_id = th.token_family
WHERE rtf.is_compromised = TRUE
GROUP BY rtf.family_id, rtf.user_id, u.email, rtf.device_fingerprint,
         rtf.compromised_at, rtf.rotation_count
ORDER BY rtf.compromised_at DESC;

-- Active sessions per user
CREATE OR REPLACE VIEW v_auth_active_sessions AS
SELECT
    s.id, s.user_id, u.email,
    s.ip_address, s.device_fingerprint,
    s.access_token_expires_at,
    s.refresh_token_expires_at,
    s.created_at AS session_created_at,
    td.device_name, td.device_type, td.is_trusted
FROM sessions s
JOIN users u ON s.user_id = u.id
LEFT JOIN trusted_devices td
    ON td.user_id = s.user_id
   AND td.device_fingerprint = s.device_fingerprint
WHERE s.deleted_at IS NULL
  AND s.refresh_token_expires_at > NOW()
ORDER BY s.created_at DESC;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

-- 1. Enable RLS on all system tables
--ALTER TABLE users ENABLE ROW LEVEL SECURITY;
--ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
--ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
--ALTER TABLE refresh_token_families ENABLE ROW LEVEL SECURITY;
--ALTER TABLE token_hashes ENABLE ROW LEVEL SECURITY;
--ALTER TABLE revoked_tokens ENABLE ROW LEVEL SECURITY;
--ALTER TABLE pkce_challenges ENABLE ROW LEVEL SECURITY;
--ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
--ALTER TABLE two_factor ENABLE ROW LEVEL SECURITY;
--ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
--ALTER TABLE trusted_devices ENABLE ROW LEVEL SECURITY;
--ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
--ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
--ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
--ALTER TABLE rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- 2. Helper function to check administrative context bypass cleanly
--CREATE OR REPLACE FUNCTION auth_is_privileged()
--RETURNS BOOLEAN LANGUAGE plpgsql STABLE AS $$
--BEGIN
--    RETURN COALESCE(current_setting('app.current_user_role', true), '') IN ('admin', 'super_admin', 'service');
--END;
--$$;

-- ── USERS POLICIES ──────────────────────────────────────────────────────────
--CREATE POLICY users_privileged_all ON users
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY users_self_select ON users
--    FOR SELECT USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

--CREATE POLICY users_self_update ON users
--    FOR UPDATE USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
--    WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── ACCOUNTS POLICIES ────────────────────────────────────────────────────────
--CREATE POLICY accounts_privileged_all ON accounts
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY accounts_self_all ON accounts
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── SESSIONS POLICIES ────────────────────────────────────────────────────────
--CREATE POLICY sessions_privileged_all ON sessions
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY sessions_self_all ON sessions
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── REFRESH TOKEN FAMILIES POLICIES ──────────────────────────────────────────
--CREATE POLICY rtf_privileged_all ON refresh_token_families
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY rtf_self_all ON refresh_token_families
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── TOKEN HASHES POLICIES ────────────────────────────────────────────────────
--CREATE POLICY token_hashes_privileged_all ON token_hashes
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY token_hashes_self_all ON token_hashes
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── REVOKED TOKENS POLICIES ──────────────────────────────────────────────────
--CREATE POLICY revoked_tokens_privileged_all ON revoked_tokens
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY revoked_tokens_self_select ON revoked_tokens
--    FOR SELECT USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

--CREATE POLICY revoked_tokens_self_insert ON revoked_tokens
--    FOR INSERT WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── PKCE CHALLENGES POLICIES ─────────────────────────────────────────────────
--CREATE POLICY pkce_privileged_all ON pkce_challenges
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY pkce_self_all ON pkce_challenges
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── PASSWORD RESETS POLICIES ─────────────────────────────────────────────────
--CREATE POLICY pwd_resets_privileged_all ON password_resets
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY pwd_resets_self_all ON password_resets
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── TWO FACTOR POLICIES ──────────────────────────────────────────────────────
--CREATE POLICY two_factor_privileged_all ON two_factor
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY two_factor_self_all ON two_factor
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── VERIFICATIONS POLICIES ───────────────────────────────────────────────────
--CREATE POLICY verifications_privileged_all ON verifications
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY verifications_self_lookup ON verifications
--    FOR ALL USING (identifier = (SELECT email FROM users WHERE id = NULLIF(current_setting('app.current_user_id', true), '')::uuid));

-- ── TRUSTED DEVICES POLICIES ─────────────────────────────────────────────────
--CREATE POLICY trusted_devices_privileged_all ON trusted_devices
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY trusted_devices_self_all ON trusted_devices
--    FOR ALL USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── LOGIN ATTEMPTS POLICIES ──────────────────────────────────────────────────
--CREATE POLICY login_attempts_privileged_all ON login_attempts
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY login_attempts_self_select ON login_attempts
--    FOR SELECT USING (email = (SELECT email FROM users WHERE id = NULLIF(current_setting('app.current_user_id', true), '')::uuid));

-- ── API KEYS POLICIES ────────────────────────────────────────────────────────
--CREATE POLICY api_keys_privileged_all ON api_keys
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY api_keys_self_all ON api_keys
--    FOR ALL USING (owner_type = 'user' AND owner_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── SECURITY EVENTS POLICIES ─────────────────────────────────────────────────
--CREATE POLICY sec_events_privileged_all ON security_events
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY sec_events_self_select ON security_events
--    FOR SELECT USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

--CREATE POLICY sec_events_self_insert ON security_events
--    FOR INSERT WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ── RATE LIMIT BUCKETS POLICIES ──────────────────────────────────────────────
--CREATE POLICY rl_buckets_privileged_all ON rate_limit_buckets
--    FOR ALL USING (auth_is_privileged());

--CREATE POLICY rl_buckets_self_all ON rate_limit_buckets
--    FOR ALL USING (identifier = NULLIF(current_setting('app.current_user_id', true), ''));

-- ============================================================================
-- STATISTICS (query planner hints)
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_sessions_user_family
    ON user_id, token_family FROM sessions;

CREATE STATISTICS IF NOT EXISTS stats_token_hashes_family_used
    ON token_family, used FROM token_hashes;

CREATE STATISTICS IF NOT EXISTS stats_security_events_user_type
    ON user_id, event_type FROM security_events;

-- ============================================================================
-- POST-INSTALL NOTES (surfaced as comments)
-- ============================================================================
COMMENT ON SCHEMA public IS
$$Authentication microservice schema v002 — setup checklist:
1.  SET app.encryption_key = '<256-bit-key>';        -- AES-256 para cifrado de tokens
2.  SET app.current_user_id   en middleware de conexión -- Requerido para políticas RLS
3.  SET app.current_user_role en middleware de conexión -- 'user'|'admin'|'super_admin'|'service'
4.  El backend conecta SIEMPRE como auth_service (BYPASSRLS) en producción
5.  NUNCA exponer app.current_user_role al cliente final
6.  Middleware por transacción:
      BEGIN;
      SET LOCAL app.current_user_id   = '<uuid>';
      SET LOCAL app.current_user_role = 'user';
      -- queries --
      COMMIT;
7.  Programar: SELECT auth_cleanup_expired();  -- Via pg_cron, diario
8.  Rotar app.encryption_key periódicamente y re-cifrar tokens almacenados
9.  Habilitar WAL archiving para cumplimiento PITR
$$;

ANALYZE;
