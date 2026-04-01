-- ============================================================================
-- CLOCKEE - Authentication Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE user_role AS ENUM ('user', 'admin', 'super_admin');
CREATE TYPE member_role AS ENUM ('owner', 'admin', 'manager', 'member', 'receptionist', 'viewer');
CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'declined', 'expired', 'cancelled');
CREATE TYPE stripe_connect_status AS ENUM ('not_started', 'pending', 'verified', 'restricted', 'rejected');
CREATE TYPE org_plan AS ENUM ('free', 'starter', 'growth', 'business', 'enterprise', 'white_label');
CREATE TYPE org_status AS ENUM ('active', 'suspended', 'trial', 'churned', 'onboarding');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');

-- ============================================================================
-- CORE: USERS (Authentication Core)
-- ============================================================================
CREATE TABLE users (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                    TEXT NOT NULL,
    email                   VARCHAR(255) NOT NULL UNIQUE,
    email_verified          BOOLEAN NOT NULL DEFAULT FALSE,
    image                   TEXT,
    avatar_url              TEXT,
    role                    user_role DEFAULT 'user',
    banned                  BOOLEAN DEFAULT FALSE,
    ban_reason              TEXT,
    ban_expires             TIMESTAMPTZ,
    two_factor_enabled      BOOLEAN DEFAULT FALSE,
    stripe_customer_id      TEXT UNIQUE,
    timezone                TEXT DEFAULT 'UTC',
    locale                  TEXT DEFAULT 'en',
    last_login_at           TIMESTAMPTZ,
    login_count             INT DEFAULT 0 CHECK (login_count >= 0),
    preferences             JSONB DEFAULT '{}'::JSONB,
    locked_until            TIMESTAMPTZ,
    failed_login_count      INT DEFAULT 0 CHECK (failed_login_count >= 0),
    last_failed_login_at    TIMESTAMPTZ,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_users_email          ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_stripe         ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_users_role           ON users(role) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email_trgm     ON users USING GIN (email gin_trgm_ops);
CREATE INDEX idx_users_locked         ON users(locked_until) WHERE locked_until IS NOT NULL;

COMMENT ON TABLE users IS 'Core user accounts with security lockout capabilities';

-- ============================================================================
-- OAUTH ACCOUNTS
-- ============================================================================
CREATE TABLE accounts (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider                    TEXT NOT NULL,
    provider_id                 TEXT,
    user_id                     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id_token                    TEXT,
    access_token                TEXT,
    refresh_token               TEXT,
    access_token_expires_at     TIMESTAMPTZ,
    refresh_token_expires_at    TIMESTAMPTZ,
    scope                       TEXT,
    password                    TEXT,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(provider_id, user_id)
);

CREATE INDEX idx_accounts_user_id    ON accounts(user_id);
CREATE INDEX idx_accounts_provider   ON accounts(provider_id);

-- ============================================================================
-- SESSIONS (OAuth 2.1)
-- ============================================================================
CREATE TABLE sessions (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_token_jti            TEXT NOT NULL UNIQUE,
    refresh_token_hash          TEXT NOT NULL UNIQUE,
    ip_address                  INET,
    user_agent                  TEXT,
    active_organization_id      UUID,
    device_fingerprint          TEXT,
    token_family                UUID,
    access_token_expires_at     TIMESTAMPTZ NOT NULL,
    refresh_token_expires_at    TIMESTAMPTZ NOT NULL,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    CONSTRAINT valid_session_timing CHECK (refresh_token_expires_at > access_token_expires_at)
);

CREATE INDEX idx_sessions_user_id           ON sessions(user_id);
CREATE INDEX idx_sessions_access_token_jti  ON sessions(access_token_jti) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_refresh_hash      ON sessions(refresh_token_hash) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_expires           ON sessions(refresh_token_expires_at DESC) WHERE deleted_at IS NULL;

-- ============================================================================
-- SECURITY: TOKEN MANAGEMENT
-- ============================================================================
CREATE TABLE revoked_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    jti         TEXT NOT NULL UNIQUE,
    user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
    token_type  TEXT CHECK (token_type IN ('access', 'refresh')),
    revoked_at  TIMESTAMPTZ DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    reason      TEXT,
    metadata    JSONB DEFAULT '{}'::JSONB,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    CHECK (expires_at > revoked_at)
);

CREATE INDEX idx_revoked_tokens_jti     ON revoked_tokens(jti, expires_at);
CREATE INDEX idx_revoked_tokens_user    ON revoked_tokens(user_id, revoked_at DESC);

-- Refresh token families
CREATE TABLE refresh_token_families (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id           UUID NOT NULL UNIQUE,
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_fingerprint  TEXT,
    is_compromised      BOOLEAN DEFAULT FALSE,
    compromised_at      TIMESTAMPTZ,
    last_rotation_at    TIMESTAMPTZ DEFAULT NOW(),
    rotation_count      INT DEFAULT 0 CHECK (rotation_count >= 0),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rtf_user           ON refresh_token_families(user_id, is_compromised);
CREATE INDEX idx_rtf_family         ON refresh_token_families(family_id);

-- Token hashes
CREATE TABLE token_hashes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_family    UUID NOT NULL REFERENCES refresh_token_families(family_id) ON DELETE CASCADE,
    token_hash      TEXT NOT NULL UNIQUE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    used            BOOLEAN DEFAULT FALSE,
    used_at         TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    CHECK (expires_at > created_at)
);

CREATE INDEX idx_token_hashes_family  ON token_hashes(token_family, used) WHERE used = FALSE;
CREATE INDEX idx_token_hashes_hash    ON token_hashes(token_hash) WHERE used = FALSE;

-- FK: sessions → refresh_token_families
ALTER TABLE sessions ADD CONSTRAINT fk_sessions_token_family
    FOREIGN KEY (token_family) REFERENCES refresh_token_families(family_id) ON DELETE SET NULL;

-- ============================================================================
-- SECURITY EVENTS & AUDIT
-- ============================================================================
CREATE TABLE security_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID REFERENCES users(id) ON DELETE CASCADE,
    organization_id     UUID,
    event_type          TEXT NOT NULL CHECK (event_type IN (
        'login_success', 'login_failed_invalid_email', 'login_failed_invalid_password',
        'login_failed_invalid_2fa', 'login_failed_banned', 'login_failed_max_sessions',
        'login_rate_limit', 'token_generated', 'token_refreshed', 'token_revoked',
        'token_reuse_detected', 'password_changed', 'email_verified',
        '2fa_enabled', '2fa_disabled', 'session_terminated', 'account_locked',
        'suspicious_activity', 'device_changed', 'location_changed'
    )),
    ip_address          INET,
    user_agent          TEXT,
    device_fingerprint  TEXT,
    location_country    TEXT,
    location_city       TEXT,
    risk_score          INT CHECK (risk_score BETWEEN 0 AND 100),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sec_events_user    ON security_events(user_id, created_at DESC);
CREATE INDEX idx_sec_events_org     ON security_events(organization_id, created_at DESC) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_sec_events_type    ON security_events(event_type, created_at DESC);
CREATE INDEX idx_sec_events_risk    ON security_events(risk_score DESC, created_at DESC) WHERE risk_score > 70;

-- Trusted devices
CREATE TABLE trusted_devices (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_fingerprint  TEXT NOT NULL,
    device_name         TEXT,
    device_type         TEXT CHECK (device_type IN ('desktop', 'mobile', 'tablet', 'unknown')),
    ip_address          INET,
    user_agent          TEXT,
    first_seen_at       TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at        TIMESTAMPTZ DEFAULT NOW(),
    is_trusted          BOOLEAN DEFAULT FALSE,
    trust_expires_at    TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, device_fingerprint)
);

CREATE INDEX idx_trusted_devices_user        ON trusted_devices(user_id, is_trusted);
CREATE INDEX idx_trusted_devices_fingerprint ON trusted_devices(device_fingerprint);

-- Login attempts (rate limiting)
CREATE TABLE login_attempts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email               TEXT NOT NULL,
    ip_address          INET NOT NULL,
    user_agent          TEXT,
    device_fingerprint  TEXT,
    success             BOOLEAN DEFAULT FALSE,
    failure_reason      TEXT,
    attempted_at        TIMESTAMPTZ DEFAULT NOW(),
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_login_attempts_email   ON login_attempts(email, attempted_at DESC);
CREATE INDEX idx_login_attempts_ip      ON login_attempts(ip_address, attempted_at DESC);
CREATE INDEX idx_login_attempts_failed  ON login_attempts(email, ip_address, attempted_at DESC) WHERE success = FALSE;

-- PKCE challenges
CREATE TABLE pkce_challenges (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_challenge          TEXT NOT NULL UNIQUE,
    code_challenge_method   TEXT NOT NULL DEFAULT 'S256' CHECK (code_challenge_method = 'S256'),
    user_id                 UUID REFERENCES users(id) ON DELETE CASCADE,
    client_id               TEXT,
    redirect_uri            TEXT NOT NULL,
    scope                   TEXT,
    state                   TEXT NOT NULL,
    nonce                   TEXT,
    used                    BOOLEAN DEFAULT FALSE,
    used_at                 TIMESTAMPTZ,
    expires_at              TIMESTAMPTZ NOT NULL,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    CHECK (expires_at > created_at)
);

CREATE INDEX idx_pkce_code    ON pkce_challenges(code_challenge) WHERE used = FALSE;
CREATE INDEX idx_pkce_state   ON pkce_challenges(state) WHERE used = FALSE;
CREATE INDEX idx_pkce_expires ON pkce_challenges(expires_at DESC) WHERE used = FALSE;

-- ============================================================================
-- AUTH UTILITIES
-- ============================================================================
CREATE TABLE password_resets (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    ip_address  INET,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_pwd_resets_user    ON password_resets(user_id);
CREATE INDEX idx_pwd_resets_hash    ON password_resets(token_hash) WHERE used_at IS NULL;
CREATE INDEX idx_pwd_resets_expires ON password_resets(expires_at) WHERE used_at IS NULL;

CREATE TABLE two_factor (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    secret          TEXT NOT NULL,
    backup_codes    TEXT[] NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_two_factor_user ON two_factor(user_id);

CREATE TABLE verifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier  TEXT NOT NULL,
    value       TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    attempts    INT DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 10),
    verified_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_verifications_identifier ON verifications(identifier);
CREATE INDEX idx_verifications_expires    ON verifications(expires_at) WHERE verified_at IS NULL;

-- ============================================================================
-- MULTI-TENANCY: ORGANIZATIONS
-- ============================================================================
CREATE TABLE organizations (
    id                                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                                TEXT NOT NULL,
    slug                                VARCHAR(255) NOT NULL UNIQUE,
    image                               TEXT,
    logo_url                            TEXT,
    cover_url                           TEXT,
    brand_color                         TEXT DEFAULT '#6366F1',
    website                             TEXT,
    phone                               TEXT,
    email                               TEXT,
    address                             JSONB,
    social_links                        JSONB DEFAULT '{}'::JSONB,
    timezone                            TEXT DEFAULT 'UTC',
    locale                              TEXT DEFAULT 'en',
    currency                            currency_code NOT NULL DEFAULT 'USD',
    description                         TEXT,
    booking_policy                      TEXT,
    plan                                org_plan NOT NULL DEFAULT 'free',
    status                              org_status NOT NULL DEFAULT 'onboarding',
    trial_ends_at                       TIMESTAMPTZ,
    owner_user_id                       UUID REFERENCES users(id),
    advance_booking_days                INT NOT NULL DEFAULT 60,
    min_notice_minutes                  INT NOT NULL DEFAULT 60,
    cancellation_cutoff_minutes         INT NOT NULL DEFAULT 60,
    auto_confirm                        BOOLEAN NOT NULL DEFAULT TRUE,
    stripe_customer_id                  TEXT UNIQUE,
    stripe_account_id                   TEXT UNIQUE,
    stripe_connect_status               stripe_connect_status DEFAULT 'not_started',
    stripe_connect_details_submitted    BOOLEAN DEFAULT FALSE,
    stripe_connect_charges_enabled      BOOLEAN DEFAULT FALSE,
    stripe_connect_payouts_enabled      BOOLEAN DEFAULT FALSE,
    stripe_connect_onboarded_at         TIMESTAMPTZ,
    square_merchant_id                  TEXT,
    taxable                             BOOLEAN NOT NULL DEFAULT FALSE,
    tax_rate                            NUMERIC(5,4),
    tax_id                              TEXT,
    white_label_domain                  TEXT,
    parent_org_id                       UUID REFERENCES organizations(id),
    onboarding_completed                BOOLEAN DEFAULT FALSE,
    onboarding_step                     INT DEFAULT 0,
    settings                            JSONB DEFAULT '{}'::JSONB,
    metadata                            JSONB DEFAULT '{}'::JSONB,
    created_at                          TIMESTAMPTZ DEFAULT NOW(),
    updated_at                          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                          TIMESTAMPTZ,
    CONSTRAINT valid_slug CHECK (slug ~* '^[a-z0-9][a-z0-9-]*[a-z0-9]$' OR slug ~* '^[a-z0-9]$')
);

CREATE UNIQUE INDEX idx_org_slug        ON organizations(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_org_stripe_customer    ON organizations(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_org_stripe_account     ON organizations(stripe_account_id) WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_org_connect_status     ON organizations(stripe_connect_status);
CREATE INDEX idx_org_plan               ON organizations(plan) WHERE deleted_at IS NULL;
CREATE INDEX idx_org_parent             ON organizations(parent_org_id) WHERE parent_org_id IS NOT NULL;

-- Members
CREATE TABLE members (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            member_role NOT NULL,
    permissions     JSONB DEFAULT '[]'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(organization_id, user_id)
);

CREATE INDEX idx_members_org  ON members(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_user ON members(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_role ON members(organization_id, role);

-- Invitations
CREATE TABLE invitations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    inviter_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email           VARCHAR(255) NOT NULL,
    role            member_role NOT NULL,
    status          invitation_status DEFAULT 'pending',
    token           TEXT NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    accepted_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_invitations_org    ON invitations(organization_id);
CREATE INDEX idx_invitations_email  ON invitations(email);
CREATE INDEX idx_invitations_token  ON invitations(token) WHERE status = 'pending';
CREATE INDEX idx_invitations_status ON invitations(status, expires_at);

-- ============================================================================
-- API KEYS
-- ============================================================================
CREATE TABLE api_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    key_hash        TEXT NOT NULL UNIQUE,
    prefix          TEXT NOT NULL,
    permissions     TEXT[] DEFAULT ARRAY['read'],
    last_used_at    TIMESTAMPTZ,
    last_used_ip    INET,
    expires_at      TIMESTAMPTZ,
    is_active       BOOLEAN DEFAULT TRUE,
    created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_api_keys_org  ON api_keys(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_api_keys_hash ON api_keys(key_hash) WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys(prefix);

-- ============================================================================
-- RATE LIMITING
-- ============================================================================
CREATE TABLE rate_limits (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    identifier      TEXT NOT NULL,
    endpoint        TEXT NOT NULL,
    request_count   INT DEFAULT 0 CHECK (request_count >= 0),
    window_start    TIMESTAMPTZ NOT NULL,
    window_end      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(organization_id, identifier, endpoint, window_start),
    CHECK (window_end > window_start)
);

CREATE INDEX idx_rate_limits_org    ON rate_limits(organization_id);
CREATE INDEX idx_rate_limits_window ON rate_limits(window_end DESC);
CREATE INDEX idx_rate_limits_id     ON rate_limits(identifier, endpoint, window_start);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Account lockout check
CREATE OR REPLACE FUNCTION check_account_lockout(p_email TEXT)
RETURNS TABLE(is_locked BOOLEAN, locked_until TIMESTAMPTZ, attempts INT)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT
        CASE WHEN u.locked_until IS NOT NULL AND u.locked_until > NOW() THEN TRUE ELSE FALSE END,
        u.locked_until,
        u.failed_login_count
    FROM users u WHERE u.email = p_email AND u.deleted_at IS NULL;
END; $$;

-- Record failed login
CREATE OR REPLACE FUNCTION record_failed_login(
    p_email TEXT, p_ip INET, p_user_agent TEXT DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL, p_max_attempts INT DEFAULT 5,
    p_lockout_duration INTERVAL DEFAULT '30 minutes'
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE v_attempts INT; v_user_id UUID;
BEGIN
    UPDATE users SET failed_login_count = failed_login_count + 1,
        last_failed_login_at = NOW(), updated_at = NOW()
    WHERE email = p_email AND deleted_at IS NULL
    RETURNING failed_login_count, id INTO v_attempts, v_user_id;

    IF v_attempts >= p_max_attempts THEN
        UPDATE users SET locked_until = NOW() + p_lockout_duration, updated_at = NOW()
        WHERE email = p_email;
        INSERT INTO security_events(user_id, event_type, ip_address, user_agent, device_fingerprint, risk_score)
        VALUES(v_user_id, 'account_locked', p_ip, p_user_agent, p_device_fingerprint, 90);
    END IF;

    INSERT INTO login_attempts(email, ip_address, user_agent, device_fingerprint, success, failure_reason)
    VALUES(p_email, p_ip, p_user_agent, p_device_fingerprint, FALSE, 'invalid_credentials');
END; $$;

-- Reset failed login count
CREATE OR REPLACE FUNCTION reset_failed_login_count(p_user_id UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users SET failed_login_count = 0, locked_until = NULL, last_failed_login_at = NULL,
        last_login_at = NOW(), login_count = COALESCE(login_count, 0) + 1, updated_at = NOW()
    WHERE id = p_user_id;
END; $$;

-- Token reuse detection
CREATE OR REPLACE FUNCTION detect_token_reuse(p_token_hash TEXT, p_family_id UUID)
RETURNS TABLE(is_reused BOOLEAN, user_id UUID, should_invalidate BOOLEAN)
LANGUAGE plpgsql AS $$
DECLARE v_used BOOLEAN; v_user_id UUID;
BEGIN
    SELECT th.used, th.user_id INTO v_used, v_user_id
    FROM token_hashes th WHERE th.token_hash = p_token_hash AND th.token_family = p_family_id;

    IF NOT FOUND THEN RETURN QUERY SELECT TRUE, NULL::UUID, TRUE; RETURN; END IF;

    IF v_used THEN
        UPDATE refresh_token_families SET is_compromised = TRUE, compromised_at = NOW(), updated_at = NOW()
        WHERE family_id = p_family_id;
        DELETE FROM sessions WHERE token_family = p_family_id;
        INSERT INTO security_events(user_id, event_type, risk_score, metadata)
        VALUES(v_user_id, 'token_reuse_detected', 100,
            jsonb_build_object('family_id', p_family_id, 'token_hash', p_token_hash));
        RETURN QUERY SELECT TRUE, v_user_id, TRUE;
    ELSE
        UPDATE token_hashes SET used = TRUE, used_at = NOW()
        WHERE token_hash = p_token_hash AND token_family = p_family_id;
        RETURN QUERY SELECT FALSE, v_user_id, FALSE;
    END IF;
END; $$;

-- Cleanup expired security data
CREATE OR REPLACE FUNCTION cleanup_expired_security_data()
RETURNS TABLE(deleted_revoked_tokens INT, deleted_token_hashes INT, deleted_families INT,
              deleted_rate_limits INT, deleted_pkce INT, deleted_login_attempts INT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE v_revoked INT; v_hashes INT; v_families INT; v_rates INT; v_pkce INT; v_attempts INT;
BEGIN
    WITH d AS (DELETE FROM revoked_tokens WHERE expires_at < NOW() - INTERVAL '1 day' RETURNING id)
    SELECT COUNT(*) INTO v_revoked FROM d;
    WITH d AS (DELETE FROM token_hashes WHERE expires_at < NOW() - INTERVAL '1 day' RETURNING id)
    SELECT COUNT(*) INTO v_hashes FROM d;
    WITH d AS (DELETE FROM refresh_token_families WHERE is_compromised AND compromised_at < NOW() - INTERVAL '30 days' RETURNING id)
    SELECT COUNT(*) INTO v_families FROM d;
    WITH d AS (DELETE FROM rate_limits WHERE window_end < NOW() - INTERVAL '1 hour' RETURNING id)
    SELECT COUNT(*) INTO v_rates FROM d;
    WITH d AS (DELETE FROM pkce_challenges WHERE expires_at < NOW() - INTERVAL '5 minutes' AND used RETURNING id)
    SELECT COUNT(*) INTO v_pkce FROM d;
    WITH d AS (DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL '90 days' RETURNING id)
    SELECT COUNT(*) INTO v_attempts FROM d;
    RETURN QUERY SELECT v_revoked, v_hashes, v_families, v_rates, v_pkce, v_attempts;
END; $$;

-- Security event triggers
CREATE OR REPLACE FUNCTION log_user_security_events()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.two_factor_enabled IS DISTINCT FROM NEW.two_factor_enabled THEN
            INSERT INTO security_events(user_id, event_type, risk_score, metadata)
            VALUES(NEW.id, CASE WHEN NEW.two_factor_enabled THEN '2fa_enabled' ELSE '2fa_disabled' END,
                CASE WHEN NEW.two_factor_enabled THEN 0 ELSE 50 END, jsonb_build_object('changed_at', NOW()));
        END IF;
        IF OLD.email_verified = FALSE AND NEW.email_verified = TRUE THEN
            INSERT INTO security_events(user_id, event_type, risk_score, metadata)
            VALUES(NEW.id, 'email_verified', 0, jsonb_build_object('verified_at', NOW()));
        END IF;
    END IF;
    RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION log_account_security_events()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.password IS DISTINCT FROM NEW.password AND NEW.password IS NOT NULL THEN
            INSERT INTO security_events(user_id, event_type, risk_score, metadata)
            VALUES(NEW.user_id, 'password_changed', 30, jsonb_build_object('changed_at', NOW()));
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Helper functions
CREATE OR REPLACE FUNCTION get_user_organizations(user_uuid UUID)
RETURNS TABLE(organization_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
    RETURN QUERY SELECT m.organization_id FROM members m
    WHERE m.user_id = user_uuid AND m.deleted_at IS NULL;
END; $$;

CREATE OR REPLACE FUNCTION current_user_id() RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', TRUE), '')::UUID;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
CREATE TRIGGER users_security_events_trigger
    AFTER UPDATE ON users FOR EACH ROW EXECUTE FUNCTION log_user_security_events();

CREATE TRIGGER accounts_security_events_trigger
    AFTER UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION log_account_security_events();

-- Auto updated_at
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'users', 'accounts', 'sessions', 'refresh_token_families', 'token_hashes',
                     'revoked_tokens', 'security_events', 'trusted_devices', 'login_attempts',
                     'pkce_challenges', 'password_resets', 'two_factor', 'verifications',
                     'organizations', 'members', 'invitations', 'api_keys', 'rate_limits'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================
CREATE OR REPLACE VIEW v_security_dashboard AS
SELECT DATE(created_at) AS event_date, event_type,
    COUNT(*) AS event_count, AVG(risk_score) AS avg_risk_score,
    COUNT(DISTINCT user_id) AS unique_users, COUNT(DISTINCT ip_address) AS unique_ips
FROM security_events WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at), event_type ORDER BY event_date DESC, event_count DESC;

CREATE OR REPLACE VIEW v_compromised_token_families AS
SELECT rtf.family_id, rtf.user_id, u.email, rtf.device_fingerprint, rtf.compromised_at,
    rtf.rotation_count,
    COUNT(th.id) AS total_tokens_issued,
    COUNT(th.id) FILTER (WHERE th.used) AS tokens_used
FROM refresh_token_families rtf JOIN users u ON rtf.user_id = u.id
LEFT JOIN token_hashes th ON rtf.family_id = th.token_family
WHERE rtf.is_compromised GROUP BY rtf.family_id, rtf.user_id, u.email,
    rtf.device_fingerprint, rtf.compromised_at, rtf.rotation_count
ORDER BY rtf.compromised_at DESC;

CREATE OR REPLACE VIEW v_high_risk_activities AS
SELECT se.user_id, u.email, se.event_type, se.ip_address,
    se.device_fingerprint, se.risk_score, se.created_at, se.metadata
FROM security_events se JOIN users u ON se.user_id = u.id
WHERE se.risk_score >= 70 AND se.created_at > NOW() - INTERVAL '7 days'
ORDER BY se.risk_score DESC, se.created_at DESC;
