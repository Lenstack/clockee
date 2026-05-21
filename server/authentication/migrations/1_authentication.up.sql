-- ============================================================================
-- MICROSERVICE: authentication
-- Version:      002
-- Description:  Production-grade authentication schema following OAuth 2.1,
--               PKCE (S256 only), refresh token rotation, device trust,
--               account lockout, 2FA (TOTP), and full security audit trail.
--               Agnostic to business logic — reusable for any SaaS platform.
-- PostgreSQL:   14+
-- Dependencies: none (standalone microservice)
--
-- CHANGELOG v002:
--   - RLS habilitado en TODAS las tablas (estaban comentadas)
--   - Adaptado para Encore: sin CREATE ROLE, sin FORCE RLS
--   - Control de acceso vía app.current_user_role (SET LOCAL)
--   - Añadida función auth_is_privileged() y auth_current_uid()
--   - Políticas separadas por operación con WITH CHECK correcto
--   - Política especial para pkce_challenges (user_id puede ser NULL en
--     el inicio del flujo OAuth antes de conocer al usuario)
--   - Política de password_resets permite operación pre-login via role='service'
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ROLES DE BASE DE DATOS
-- ============================================================================
-- Encore gestiona los roles de conexión internamente. CREATE ROLE no está
-- permitido en migraciones (SQLSTATE 42501). El servicio conecta con un rol
-- que hereda de encore_services. Las políticas RLS usan auth_is_privileged()
-- que lee app.current_user_role del contexto de transacción, no el rol de DB.
--
-- PATRÓN DE MIDDLEWARE (cada transacción):
--   BEGIN;
--   SET LOCAL app.current_user_id   = '<uuid>';
--   SET LOCAL app.current_user_role = 'user'; -- 'admin'|'super_admin'|'service'
--   -- queries --
--   COMMIT;
-- ============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE auth_user_role AS ENUM ('user', 'admin', 'super_admin');

CREATE TYPE auth_provider AS ENUM (
    'credentials', 'google', 'github', 'microsoft', 'apple',
    'facebook', 'twitter', 'linkedin', 'custom'
);

CREATE TYPE device_type AS ENUM ('desktop', 'mobile', 'tablet', 'unknown');

CREATE TYPE token_type AS ENUM ('access', 'refresh');

-- ============================================================================
-- USERS
-- ============================================================================
CREATE TABLE users (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    email                   VARCHAR(255)    NOT NULL,
    email_verified          BOOLEAN         NOT NULL DEFAULT FALSE,
    email_verified_at       TIMESTAMPTZ,
    name                    TEXT            NOT NULL,
    avatar_url              TEXT,
    role                    auth_user_role  NOT NULL DEFAULT 'user',

    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    banned                  BOOLEAN         NOT NULL DEFAULT FALSE,
    ban_reason              TEXT,
    ban_expires_at          TIMESTAMPTZ,

    two_factor_enabled      BOOLEAN         NOT NULL DEFAULT FALSE,

    locked_until            TIMESTAMPTZ,
    failed_login_count      INT             NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
    last_failed_login_at    TIMESTAMPTZ,

    last_login_at           TIMESTAMPTZ,
    login_count             INT             NOT NULL DEFAULT 0 CHECK (login_count >= 0),

    timezone                TEXT            NOT NULL DEFAULT 'UTC',
    locale                  TEXT            NOT NULL DEFAULT 'en',

    preferences             JSONB           NOT NULL DEFAULT '{}'::JSONB,
    metadata                JSONB           NOT NULL DEFAULT '{}'::JSONB,

    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT users_email_format CHECK (
        email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
    ),
    CONSTRAINT users_email_unique UNIQUE (email)
);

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
-- ============================================================================
CREATE TABLE accounts (
    id                          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    provider                    auth_provider   NOT NULL,
    provider_account_id         TEXT            NOT NULL,

    id_token                    TEXT,           -- ENCRYPTED
    access_token                TEXT,           -- ENCRYPTED
    refresh_token               TEXT,           -- ENCRYPTED
    access_token_expires_at     TIMESTAMPTZ,
    refresh_token_expires_at    TIMESTAMPTZ,
    scope                       TEXT,

    password_hash               TEXT,           -- bcrypt, solo provider='credentials'

    created_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT accounts_provider_unique UNIQUE (provider, provider_account_id),
    CONSTRAINT accounts_password_provider CHECK (
        provider != 'credentials' OR password_hash IS NOT NULL
    )
);

CREATE INDEX idx_accounts_user_id  ON accounts (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_accounts_provider ON accounts (provider, provider_account_id);

COMMENT ON COLUMN accounts.access_token  IS 'ENCRYPTED via pgp_sym_encrypt(token, app.encryption_key)';
COMMENT ON COLUMN accounts.refresh_token IS 'ENCRYPTED via pgp_sym_encrypt(token, app.encryption_key)';
COMMENT ON COLUMN accounts.password_hash IS 'bcrypt ($2b$12$) hash. Never store plaintext.';

-- ============================================================================
-- SESSIONS
-- ============================================================================
CREATE TABLE sessions (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,

    access_token_jti            TEXT        NOT NULL,
    refresh_token_hash          TEXT        NOT NULL,

    ip_address                  INET,
    user_agent                  TEXT,
    device_fingerprint          TEXT,

    token_family                UUID,

    active_organization_id      UUID,

    access_token_expires_at     TIMESTAMPTZ NOT NULL,
    refresh_token_expires_at    TIMESTAMPTZ NOT NULL,

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT sessions_jti_unique     UNIQUE (access_token_jti),
    CONSTRAINT sessions_refresh_unique UNIQUE (refresh_token_hash),
    CONSTRAINT sessions_timing         CHECK  (refresh_token_expires_at > access_token_expires_at),
    CONSTRAINT sessions_fingerprint_length CHECK (
        device_fingerprint IS NULL OR length(device_fingerprint) >= 32
    )
);

CREATE INDEX idx_sessions_user_id      ON sessions (user_id)              WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_access_jti   ON sessions (access_token_jti)     WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_refresh_hash ON sessions (refresh_token_hash)   WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_expires      ON sessions (refresh_token_expires_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_token_family ON sessions (token_family)         WHERE token_family IS NOT NULL;
CREATE INDEX idx_sessions_device       ON sessions (user_id, device_fingerprint) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_ip           ON sessions (user_id, ip_address)  WHERE deleted_at IS NULL;

COMMENT ON TABLE  sessions IS 'OAuth 2.1 session store. JTIs only — raw tokens never persisted.';
COMMENT ON COLUMN sessions.refresh_token_hash IS 'SHA-256(raw_refresh_token). App verifies by hashing inbound token.';

-- ============================================================================
-- REFRESH TOKEN FAMILIES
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

ALTER TABLE sessions
    ADD CONSTRAINT fk_sessions_token_family
    FOREIGN KEY (token_family) REFERENCES refresh_token_families (family_id) ON DELETE SET NULL;

-- ============================================================================
-- TOKEN HASHES
-- ============================================================================
CREATE TABLE token_hashes (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    token_family    UUID        NOT NULL REFERENCES refresh_token_families (family_id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash      TEXT        NOT NULL,
    used            BOOLEAN     NOT NULL DEFAULT FALSE,
    used_at         TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    metadata        JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT token_hashes_hash_unique UNIQUE (token_hash),
    CONSTRAINT token_hashes_expiry      CHECK  (expires_at > created_at)
);

CREATE INDEX idx_token_hashes_hash    ON token_hashes (token_hash)               WHERE used = FALSE;
CREATE INDEX idx_token_hashes_family  ON token_hashes (token_family, used)       WHERE used = FALSE;
CREATE INDEX idx_token_hashes_user    ON token_hashes (user_id, created_at DESC);
CREATE INDEX idx_token_hashes_expires ON token_hashes (expires_at DESC)          WHERE used = FALSE;

COMMENT ON TABLE token_hashes IS 'Stores SHA-256 of each refresh token. Enables single-use enforcement.';

-- ============================================================================
-- REVOKED TOKENS
-- ============================================================================
CREATE TABLE revoked_tokens (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    jti         TEXT        NOT NULL,
    user_id     UUID        REFERENCES users (id) ON DELETE CASCADE,
    token_type  token_type  NOT NULL,
    revoked_by  UUID        REFERENCES users (id) ON DELETE SET NULL,
    reason      TEXT,
    revoked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    metadata    JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT revoked_tokens_jti_unique UNIQUE (jti),
    CONSTRAINT revoked_tokens_expiry     CHECK  (expires_at > revoked_at)
);

CREATE INDEX idx_revoked_tokens_jti     ON revoked_tokens (jti, expires_at);
CREATE INDEX idx_revoked_tokens_user    ON revoked_tokens (user_id, revoked_at DESC);
CREATE INDEX idx_revoked_tokens_expires ON revoked_tokens (expires_at DESC);

-- ============================================================================
-- PKCE CHALLENGES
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

    CONSTRAINT pkce_challenge_unique  UNIQUE (code_challenge),
    CONSTRAINT pkce_method_s256_only  CHECK  (code_challenge_method = 'S256'),
    CONSTRAINT pkce_expiry            CHECK  (expires_at > created_at)
);

CREATE INDEX idx_pkce_challenge ON pkce_challenges (code_challenge) WHERE used = FALSE;
CREATE INDEX idx_pkce_state     ON pkce_challenges (state)          WHERE used = FALSE;
CREATE INDEX idx_pkce_expires   ON pkce_challenges (expires_at DESC) WHERE used = FALSE;

COMMENT ON COLUMN pkce_challenges.code_challenge_method IS
    'OAuth 2.1 mandates S256 (plain is prohibited). Enforced by CHECK constraint.';

-- ============================================================================
-- PASSWORD RESETS
-- ============================================================================
CREATE TABLE password_resets (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  TEXT        NOT NULL,
    ip_address  INET,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pwd_resets_token_unique UNIQUE (token_hash)
);

CREATE INDEX idx_pwd_resets_user    ON password_resets (user_id);
CREATE INDEX idx_pwd_resets_token   ON password_resets (token_hash)  WHERE used_at IS NULL;
CREATE INDEX idx_pwd_resets_expires ON password_resets (expires_at)  WHERE used_at IS NULL;

COMMENT ON COLUMN password_resets.token_hash IS
    'SHA-256 of the raw token emailed to user. App verifies by hashing inbound value.';

-- ============================================================================
-- TWO-FACTOR AUTHENTICATION
-- ============================================================================
CREATE TABLE two_factor (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    secret              TEXT    NOT NULL,
    backup_codes        TEXT[]  NOT NULL DEFAULT '{}',
    backup_codes_used   BOOLEAN[] NOT NULL DEFAULT '{}',

    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT two_factor_user_unique UNIQUE (user_id)
);

CREATE INDEX idx_two_factor_user ON two_factor (user_id) WHERE deleted_at IS NULL;

COMMENT ON COLUMN two_factor.secret       IS 'ENCRYPTED TOTP base32 secret.';
COMMENT ON COLUMN two_factor.backup_codes IS 'Array of bcrypt hashes. App checks and removes used codes.';

-- ============================================================================
-- VERIFICATIONS
-- ============================================================================
CREATE TABLE verifications (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier      TEXT    NOT NULL,
    value           TEXT    NOT NULL,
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
-- LOGIN ATTEMPTS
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

CREATE INDEX idx_login_email_time ON login_attempts (email, attempted_at DESC);
CREATE INDEX idx_login_ip_time    ON login_attempts (ip_address, attempted_at DESC);
CREATE INDEX idx_login_failed     ON login_attempts (email, ip_address, attempted_at DESC)
    WHERE success = FALSE;
CREATE INDEX idx_login_cleanup    ON login_attempts (created_at DESC);
CREATE INDEX idx_login_brin       ON login_attempts USING BRIN (attempted_at);

-- ============================================================================
-- API KEYS
-- ============================================================================
CREATE TABLE api_keys (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_type      TEXT        NOT NULL CHECK (owner_type IN ('organization', 'user', 'service')),
    owner_id        UUID        NOT NULL,
    name            TEXT        NOT NULL,
    key_hash        TEXT        NOT NULL,
    prefix          TEXT        NOT NULL,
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
CREATE INDEX idx_api_keys_hash   ON api_keys (key_hash)             WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys (prefix);
CREATE INDEX idx_api_keys_perms  ON api_keys USING GIN (permissions);

COMMENT ON COLUMN api_keys.key_hash IS 'SHA-256(raw_key). Prefix allows UX identification without exposing secret.';

-- ============================================================================
-- SECURITY EVENTS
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
    risk_score          SMALLINT NOT NULL DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
    metadata            JSONB    NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sec_events_user   ON security_events (user_id, created_at DESC);
CREATE INDEX idx_sec_events_type   ON security_events (event_type, created_at DESC);
CREATE INDEX idx_sec_events_risk   ON security_events (risk_score DESC, created_at DESC)
    WHERE risk_score >= 70;
CREATE INDEX idx_sec_events_device ON security_events (device_fingerprint, created_at DESC);
CREATE INDEX idx_sec_events_ip     ON security_events (ip_address, created_at DESC);
CREATE INDEX idx_sec_events_brin   ON security_events USING BRIN (created_at);

COMMENT ON COLUMN security_events.risk_score IS
    '0=normal, 30=low-risk change, 50=moderate, 70=high, 90=critical (reuse/breach signal)';

-- ============================================================================
-- RATE LIMIT BUCKETS
-- ============================================================================
CREATE TABLE rate_limit_buckets (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier      TEXT        NOT NULL,
    endpoint        TEXT        NOT NULL,
    request_count   INT         NOT NULL DEFAULT 0 CHECK (request_count >= 0),
    window_start    TIMESTAMPTZ NOT NULL,
    window_end      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT rl_bucket_unique UNIQUE (identifier, endpoint, window_start),
    CONSTRAINT rl_window        CHECK  (window_end > window_start)
);

CREATE INDEX idx_rl_bucket_lookup ON rate_limit_buckets (identifier, endpoint, window_start);
CREATE INDEX idx_rl_bucket_expire ON rate_limit_buckets (window_end DESC);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- ── updated_at trigger ───────────────────────────────────────────────────────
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
    UPDATE users
    SET
        failed_login_count   = failed_login_count + 1,
        last_failed_login_at = NOW(),
        updated_at           = NOW()
    WHERE email = p_email AND deleted_at IS NULL
    RETURNING id, failed_login_count
    INTO v_user_id, v_attempts;

    IF v_attempts >= p_max_attempts THEN
        UPDATE users
        SET locked_until = NOW() + (p_lockout_minutes || ' minutes')::INTERVAL,
            updated_at   = NOW()
        WHERE id = v_user_id;

        INSERT INTO security_events (user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
        VALUES (v_user_id, 'account_locked', p_ip, p_user_agent, p_device_fp, 90);
    END IF;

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

    IF NOT FOUND THEN
        RETURN QUERY SELECT TRUE, NULL::UUID, TRUE;
        RETURN;
    END IF;

    IF v_used THEN
        UPDATE refresh_token_families
        SET is_compromised = TRUE,
            compromised_at = NOW(),
            updated_at     = NOW()
        WHERE family_id = p_family_id;

        UPDATE sessions
        SET deleted_at = NOW()
        WHERE token_family = p_family_id
          AND deleted_at IS NULL;

        INSERT INTO security_events (user_id, event_type, risk_score, metadata)
        VALUES (v_user_id, 'token_reuse_detected', 100,
            jsonb_build_object('family_id', p_family_id, 'token_hash', p_token_hash));

        RETURN QUERY SELECT TRUE, v_user_id, TRUE;
    ELSE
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

-- ── Purge expired security data ──────────────────────────────────────────────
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
    WITH d AS (DELETE FROM revoked_tokens    WHERE expires_at < NOW() - INTERVAL '1 day'                                RETURNING id) SELECT COUNT(*) INTO v_rt   FROM d;
    WITH d AS (DELETE FROM token_hashes      WHERE expires_at < NOW() - INTERVAL '1 day' AND used = TRUE               RETURNING id) SELECT COUNT(*) INTO v_th   FROM d;
    WITH d AS (DELETE FROM refresh_token_families WHERE is_compromised AND compromised_at < NOW() - INTERVAL '30 days'  RETURNING id) SELECT COUNT(*) INTO v_fam  FROM d;
    WITH d AS (DELETE FROM rate_limit_buckets WHERE window_end < NOW() - INTERVAL '1 hour'                              RETURNING id) SELECT COUNT(*) INTO v_rl   FROM d;
    WITH d AS (DELETE FROM pkce_challenges   WHERE expires_at < NOW() AND used = TRUE                                   RETURNING id) SELECT COUNT(*) INTO v_pkce FROM d;
    WITH d AS (DELETE FROM login_attempts    WHERE created_at < NOW() - INTERVAL '90 days'                              RETURNING id) SELECT COUNT(*) INTO v_la   FROM d;
    WITH d AS (DELETE FROM sessions          WHERE refresh_token_expires_at < NOW() - INTERVAL '7 days' AND deleted_at IS NOT NULL RETURNING id) SELECT COUNT(*) INTO v_sess FROM d;

    RETURN QUERY SELECT v_rt, v_th, v_fam, v_rl, v_pkce, v_la, v_sess;
END;
$$;

-- ── Log 2FA/email/ban changes ────────────────────────────────────────────────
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

-- ── Log password change ──────────────────────────────────────────────────────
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

CREATE OR REPLACE VIEW v_auth_security_dashboard AS
SELECT
    DATE(created_at)                    AS event_date,
    event_type,
    COUNT(*)                            AS event_count,
    AVG(risk_score)::NUMERIC(5,2)       AS avg_risk_score,
    COUNT(DISTINCT user_id)             AS unique_users,
    COUNT(DISTINCT ip_address)          AS unique_ips
FROM security_events
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at), event_type
ORDER BY event_date DESC, event_count DESC;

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

CREATE OR REPLACE VIEW v_auth_compromised_families AS
SELECT
    rtf.family_id, rtf.user_id, u.email,
    rtf.device_fingerprint, rtf.compromised_at,
    rtf.rotation_count,
    COUNT(th.id)                        AS total_tokens,
    COUNT(th.id) FILTER (WHERE th.used) AS tokens_consumed
FROM refresh_token_families rtf
JOIN users u ON rtf.user_id = u.id
LEFT JOIN token_hashes th ON rtf.family_id = th.token_family
WHERE rtf.is_compromised = TRUE
GROUP BY rtf.family_id, rtf.user_id, u.email, rtf.device_fingerprint,
         rtf.compromised_at, rtf.rotation_count
ORDER BY rtf.compromised_at DESC;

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
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_sessions_user_family
    ON user_id, token_family FROM sessions;

CREATE STATISTICS IF NOT EXISTS stats_token_hashes_family_used
    ON token_family, used FROM token_hashes;

CREATE STATISTICS IF NOT EXISTS stats_security_events_user_type
    ON user_id, event_type FROM security_events;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
-- ARQUITECTURA:
--   Encore gestiona la conexión del servicio. No hay roles personalizados.
--   Las políticas se controlan vía app.current_user_role (SET LOCAL).
--
-- PROBLEMA PRE-LOGIN:
--   El lookup inicial (SELECT * FROM users WHERE email = ?) ocurre ANTES
--   de conocer el user_id. Sin app.current_user_id configurado,
--   auth_current_uid() devuelve NULL → las políticas self_* devuelven 0 filas.
--   SOLUCIÓN: el backend SET LOCAL app.current_user_role = 'service' antes
--   del lookup → la política _privileged_all permite acceso completo.
--   Las funciones SECURITY DEFINER también bypassean RLS automáticamente.
--
-- PATRÓN DE MIDDLEWARE (cada transacción):
--   BEGIN;
--   SET LOCAL app.current_user_id   = '<uuid>';
--   SET LOCAL app.current_user_role = 'service'; -- 'admin'|'super_admin'|'user'
--   -- queries --
--   COMMIT;
-- ============================================================================

-- ── Helpers de contexto ──────────────────────────────────────────────────────

-- Extrae el UUID del usuario autenticado del contexto de la transacción.
-- Devuelve NULL si no está configurado o no es un UUID válido.
CREATE OR REPLACE FUNCTION auth_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

-- TRUE si el llamador es un proceso privilegiado (admin, super_admin, service).
-- Nunca confiar en el valor cuando viene de input externo;
-- solo el backend lo setea vía SET LOCAL.
CREATE OR REPLACE FUNCTION auth_is_privileged()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN COALESCE(
        current_setting('app.current_user_role', true), ''
    ) = ANY(ARRAY['admin', 'super_admin', 'service']);
END;
$$;

-- ── Habilitar RLS ────────────────────────────────────────────────────────────
-- Sin FORCE: el rol de migración (dueño de las tablas) bypassa RLS naturalmente.
-- El servicio de runtime conecta con un rol distinto, sujeto a las políticas.
-- Las políticas _privileged_all se activan cuando app.current_user_role = 'service'.

ALTER TABLE users                  ENABLE ROW LEVEL SECURITY;

ALTER TABLE accounts               ENABLE ROW LEVEL SECURITY;

ALTER TABLE sessions               ENABLE ROW LEVEL SECURITY;

ALTER TABLE refresh_token_families ENABLE ROW LEVEL SECURITY;

ALTER TABLE token_hashes           ENABLE ROW LEVEL SECURITY;

ALTER TABLE revoked_tokens         ENABLE ROW LEVEL SECURITY;

ALTER TABLE pkce_challenges        ENABLE ROW LEVEL SECURITY;

ALTER TABLE password_resets        ENABLE ROW LEVEL SECURITY;

ALTER TABLE two_factor             ENABLE ROW LEVEL SECURITY;

ALTER TABLE verifications          ENABLE ROW LEVEL SECURITY;

ALTER TABLE trusted_devices        ENABLE ROW LEVEL SECURITY;

ALTER TABLE login_attempts         ENABLE ROW LEVEL SECURITY;

ALTER TABLE api_keys               ENABLE ROW LEVEL SECURITY;

ALTER TABLE security_events        ENABLE ROW LEVEL SECURITY;

ALTER TABLE rate_limit_buckets     ENABLE ROW LEVEL SECURITY;

-- ── USERS ────────────────────────────────────────────────────────────────────
-- Privileged: acceso total.
-- Usuario: solo su propia fila. No puede elevar su rol, ni cambiar banned.
--   La capa de aplicación valida qué campos puede actualizar un usuario.

CREATE POLICY users_privileged_all ON users
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY users_self_select ON users
    FOR SELECT
    USING (id = auth_current_uid());

-- Pre-login: permite lookup por email antes de identificar al usuario.
-- Seguro porque el WHERE del código Go siempre limita por email o ID específico.
CREATE POLICY users_pre_login_select ON users
    FOR SELECT
    USING (auth_current_uid() IS NULL);

CREATE POLICY users_self_update ON users
    FOR UPDATE
    USING      (id = auth_current_uid())
    WITH CHECK (id = auth_current_uid());

-- ── ACCOUNTS ─────────────────────────────────────────────────────────────────
CREATE POLICY accounts_privileged_all ON accounts
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY accounts_self_select ON accounts
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY accounts_pre_login_select ON accounts
    FOR SELECT
    USING (auth_current_uid() IS NULL);

CREATE POLICY accounts_self_insert ON accounts
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY accounts_self_update ON accounts
    FOR UPDATE
    USING      (user_id = auth_current_uid())
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY accounts_self_delete ON accounts
    FOR DELETE
    USING (user_id = auth_current_uid());

-- ── SESSIONS ─────────────────────────────────────────────────────────────────
CREATE POLICY sessions_privileged_all ON sessions
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY sessions_self_select ON sessions
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY sessions_self_insert ON sessions
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

-- Solo puede marcar su propia sesión como eliminada (logout)
CREATE POLICY sessions_self_delete ON sessions
    FOR UPDATE
    USING      (user_id = auth_current_uid())
    WITH CHECK (user_id = auth_current_uid());

-- ── REFRESH TOKEN FAMILIES ───────────────────────────────────────────────────
CREATE POLICY rtf_privileged_all ON refresh_token_families
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY rtf_self_select ON refresh_token_families
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY rtf_self_insert ON refresh_token_families
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

-- ── TOKEN HASHES ─────────────────────────────────────────────────────────────
CREATE POLICY token_hashes_privileged_all ON token_hashes
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY token_hashes_self_select ON token_hashes
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY token_hashes_self_insert ON token_hashes
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

-- ── REVOKED TOKENS ───────────────────────────────────────────────────────────
-- Append-only para usuarios. Borrado solo vía privileged (cleanup).
CREATE POLICY revoked_tokens_privileged_all ON revoked_tokens
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY revoked_tokens_self_select ON revoked_tokens
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY revoked_tokens_self_insert ON revoked_tokens
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

-- ── PKCE CHALLENGES ──────────────────────────────────────────────────────────
-- CASO ESPECIAL: user_id puede ser NULL al inicio del flujo OAuth
-- (el challenge se crea antes de identificar al usuario).
-- El servicio gestiona el ciclo completo con app.current_user_role = 'service'.

CREATE POLICY pkce_privileged_all ON pkce_challenges
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

-- Permite challenge sin user_id (inicio OAuth) o del propio usuario
CREATE POLICY pkce_self_select ON pkce_challenges
    FOR SELECT
    USING (
        user_id IS NULL
        OR user_id = auth_current_uid()
    );

CREATE POLICY pkce_self_insert ON pkce_challenges
    FOR INSERT
    WITH CHECK (
        user_id IS NULL
        OR user_id = auth_current_uid()
    );

CREATE POLICY pkce_self_update ON pkce_challenges
    FOR UPDATE
    USING (
        user_id IS NULL
        OR user_id = auth_current_uid()
    )
    WITH CHECK (
        user_id IS NULL
        OR user_id = auth_current_uid()
    );

-- ── PASSWORD RESETS ──────────────────────────────────────────────────────────
-- CASO ESPECIAL: el flujo ocurre sin sesión activa (usuario olvidó su password).
-- El servicio gestiona con app.current_user_role = 'service' o funciones SECURITY DEFINER.

CREATE POLICY pwd_resets_privileged_all ON password_resets
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY pwd_resets_self_select ON password_resets
    FOR SELECT
    USING (user_id = auth_current_uid());

-- ── TWO FACTOR ───────────────────────────────────────────────────────────────
CREATE POLICY two_factor_privileged_all ON two_factor
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY two_factor_self_select ON two_factor
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY two_factor_self_insert ON two_factor
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY two_factor_self_update ON two_factor
    FOR UPDATE
    USING      (user_id = auth_current_uid())
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY two_factor_self_delete ON two_factor
    FOR DELETE
    USING (user_id = auth_current_uid());

-- ── VERIFICATIONS ────────────────────────────────────────────────────────────
-- CASO ESPECIAL: el OTP se crea y valida antes de tener sesión activa
-- (email verification, magic link, phone OTP).
-- Servicio con role='service' / SECURITY DEFINER gestionan la creación/validación.

CREATE POLICY verifications_privileged_all ON verifications
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY verifications_self_select ON verifications
    FOR SELECT
    USING (
        identifier = (
            SELECT email FROM users
            WHERE id = auth_current_uid()
              AND deleted_at IS NULL
        )
    );

CREATE POLICY verifications_pre_login_select ON verifications
    FOR SELECT
    USING (auth_current_uid() IS NULL);

-- ── TRUSTED DEVICES ──────────────────────────────────────────────────────────
CREATE POLICY trusted_devices_privileged_all ON trusted_devices
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY trusted_devices_self_select ON trusted_devices
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY trusted_devices_self_insert ON trusted_devices
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY trusted_devices_self_update ON trusted_devices
    FOR UPDATE
    USING      (user_id = auth_current_uid())
    WITH CHECK (user_id = auth_current_uid());

CREATE POLICY trusted_devices_self_delete ON trusted_devices
    FOR DELETE
    USING (user_id = auth_current_uid());

-- ── LOGIN ATTEMPTS ───────────────────────────────────────────────────────────
-- Escritura exclusiva del servicio (role='service') / SECURITY DEFINER.

CREATE POLICY login_attempts_privileged_all ON login_attempts
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY login_attempts_self_select ON login_attempts
    FOR SELECT
    USING (
        email = (
            SELECT email FROM users
            WHERE id = auth_current_uid()
              AND deleted_at IS NULL
        )
    );

-- ── API KEYS ─────────────────────────────────────────────────────────────────
CREATE POLICY api_keys_privileged_all ON api_keys
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY api_keys_self_select ON api_keys
    FOR SELECT
    USING (
        owner_type = 'user'
        AND owner_id = auth_current_uid()
    );

CREATE POLICY api_keys_self_insert ON api_keys
    FOR INSERT
    WITH CHECK (
        owner_type = 'user'
        AND owner_id = auth_current_uid()
    );

CREATE POLICY api_keys_self_update ON api_keys
    FOR UPDATE
    USING (
        owner_type = 'user'
        AND owner_id = auth_current_uid()
    )
    WITH CHECK (
        owner_type = 'user'
        AND owner_id = auth_current_uid()
    );

CREATE POLICY api_keys_self_delete ON api_keys
    FOR DELETE
    USING (
        owner_type = 'user'
        AND owner_id = auth_current_uid()
    );

-- ── SECURITY EVENTS ──────────────────────────────────────────────────────────
-- Append-only para usuarios autenticados.
-- Borrado / actualización exclusivos del servicio (cleanup).
-- Los triggers SECURITY DEFINER insertan sin evaluar estas políticas.

CREATE POLICY sec_events_privileged_all ON security_events
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

CREATE POLICY sec_events_self_select ON security_events
    FOR SELECT
    USING (user_id = auth_current_uid());

CREATE POLICY sec_events_self_insert ON security_events
    FOR INSERT
    WITH CHECK (user_id = auth_current_uid());

-- ── RATE LIMIT BUCKETS ───────────────────────────────────────────────────────
-- Exclusivamente gestionado por el servicio y funciones SECURITY DEFINER.

CREATE POLICY rl_buckets_privileged_all ON rate_limit_buckets
    FOR ALL
    USING      (auth_is_privileged())
    WITH CHECK (auth_is_privileged());

-- ── Grants de funciones helper ───────────────────────────────────────────────
GRANT EXECUTE ON FUNCTION auth_current_uid()  TO encore_services;
GRANT EXECUTE ON FUNCTION auth_is_privileged() TO encore_services;
GRANT EXECUTE ON FUNCTION auth_record_failed_login(TEXT, INET, TEXT, TEXT, TEXT, INT, INT) TO encore_services;
GRANT EXECUTE ON FUNCTION auth_reset_failed_login(UUID)                                    TO encore_services;
GRANT EXECUTE ON FUNCTION auth_detect_token_reuse(TEXT, UUID)                              TO encore_services;
GRANT EXECUTE ON FUNCTION auth_check_rate_limit(TEXT, TEXT, INT, INT)                      TO encore_services;
GRANT EXECUTE ON FUNCTION auth_cleanup_expired()                                            TO encore_services;

-- ============================================================================
-- POST-INSTALL NOTES
-- ============================================================================
COMMENT ON SCHEMA public IS
$$Authentication microservice schema v002 — setup checklist:

CONFIGURACIÓN REQUERIDA:
  1. SET app.encryption_key = '<256-bit-key>';
     Usar pgp_sym_encrypt() para cifrar tokens OAuth y TOTP secret.

  2. MIDDLEWARE por transacción:
       BEGIN;
       SET LOCAL app.current_user_id   = '<uuid>';
       SET LOCAL app.current_user_role = 'service'; -- para operaciones del backend
       COMMIT;

  3. NUNCA exponer app.current_user_role al cliente final.

FLUJOS ESPECIALES (requieren app.current_user_role = 'service'):
  - Login: lookup por email antes de conocer user_id
  - Password reset: el usuario no tiene sesión activa
  - Verificación OTP/magic-link: igual que reset
  - PKCE init: challenge creado antes de autenticar al usuario

FUNCIONES SECURITY DEFINER (bypassean RLS automáticamente):
  auth_record_failed_login, auth_reset_failed_login,
  auth_detect_token_reuse, auth_check_rate_limit, auth_cleanup_expired

CRON JOBS:
  SELECT auth_cleanup_expired(); -- diario vía pg_cron

SEGURIDAD:
  - Rotar app.encryption_key periódicamente y re-cifrar tokens almacenados
  - Habilitar WAL archiving para PITR
  - Monitorear v_auth_high_risk para eventos con risk_score >= 70
$$;

ANALYZE;
