-- ============================================================================
--  CLOCKEE v4.0 — AI-POWERED BOOKING PLATFORM
--  Production-Grade PostgreSQL Schema
--  PostgreSQL 14+ | Multi-tenant | Enterprise-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

-- Auth / Users
CREATE TYPE user_role                 AS ENUM ('user', 'admin', 'super_admin');
CREATE TYPE member_role               AS ENUM ('owner', 'admin', 'manager', 'member', 'receptionist', 'viewer');
CREATE TYPE invitation_status         AS ENUM ('pending', 'accepted', 'declined', 'expired', 'cancelled');
CREATE TYPE stripe_connect_status     AS ENUM ('not_started', 'pending', 'verified', 'restricted', 'rejected');

-- Subscriptions / Plans
CREATE TYPE subscription_status       AS ENUM ('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused', 'cancelled');
CREATE TYPE billing_cycle             AS ENUM ('monthly', 'yearly');
CREATE TYPE org_plan                  AS ENUM ('free', 'starter', 'growth', 'business', 'enterprise', 'white_label');
CREATE TYPE org_status                AS ENUM ('active', 'suspended', 'trial', 'churned', 'onboarding');
CREATE TYPE payout_status             AS ENUM ('pending', 'in_transit', 'paid', 'failed', 'cancelled');

-- Appointments
CREATE TYPE appointment_status        AS ENUM ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'rescheduled', 'pending');
CREATE TYPE booking_source            AS ENUM ('whatsapp', 'instagram', 'facebook_messenger', 'telegram', 'webchat', 'booking_page', 'api', 'staff_manual', 'import', 'pos', 'phone', 'walk_in', 'referral');
CREATE TYPE booking_confirmation      AS ENUM ('instant', 'manual', 'conditional');
CREATE TYPE booking_page_type         AS ENUM ('one_on_one', 'group_class', 'round_robin', 'collective', 'recurring');
CREATE TYPE recurrence_freq           AS ENUM ('daily', 'weekly', 'biweekly', 'monthly', 'yearly');

-- Payments
CREATE TYPE payment_status            AS ENUM ('pending', 'processing', 'authorized', 'captured', 'succeeded', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'requires_action', 'disputed');
CREATE TYPE payment_method_type       AS ENUM ('card', 'cash', 'bank_transfer', 'crypto', 'gift_card', 'loyalty_points', 'payment_link', 'square_terminal', 'stripe_terminal', 'apple_pay', 'google_pay', 'paypal', 'other');
CREATE TYPE refund_reason             AS ENUM ('duplicate', 'fraudulent', 'requested_by_customer', 'customer_request', 'no_show', 'service_not_delivered', 'quality_issue', 'duplicate_charge', 'other');
CREATE TYPE invoice_status            AS ENUM ('draft', 'sent', 'paid', 'overdue', 'void', 'refunded');
CREATE TYPE discount_type             AS ENUM ('percentage', 'fixed', 'free');
CREATE TYPE currency_code             AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');
CREATE TYPE tip_basis                 AS ENUM ('percentage', 'fixed_amount');

-- Packages & Memberships
CREATE TYPE package_type              AS ENUM ('sessions', 'time_based', 'unlimited');
CREATE TYPE package_status            AS ENUM ('active', 'expired', 'cancelled', 'completed', 'paused', 'exhausted');
CREATE TYPE membership_status         AS ENUM ('active', 'paused', 'cancelled', 'expired', 'pending');
CREATE TYPE membership_benefit_type   AS ENUM ('unlimited_bookings', 'discounted_bookings', 'priority_booking', 'free_services', 'credits', 'custom');

-- AI / Agents
CREATE TYPE ai_agent_status           AS ENUM ('active', 'paused', 'training', 'error');
CREATE TYPE ai_agent_type             AS ENUM ('booking', 'support', 'followup', 'reminder', 'upsell', 'review_request');
CREATE TYPE ai_conversation_status    AS ENUM ('open', 'pending_human', 'resolved', 'expired', 'active', 'archived', 'blocked');
CREATE TYPE ai_message_role           AS ENUM ('user', 'assistant', 'system', 'tool');
CREATE TYPE ai_provider               AS ENUM ('openai', 'anthropic', 'google', 'custom');
CREATE TYPE booking_session_status    AS ENUM ('collecting_service', 'collecting_datetime', 'collecting_info', 'awaiting_confirmation', 'processing_payment', 'confirmed', 'abandoned');
CREATE TYPE knowledge_source_type     AS ENUM ('text', 'url', 'file', 'faq', 'manual');
CREATE TYPE knowledge_source_status   AS ENUM ('uploaded', 'processing', 'ready', 'failed');

-- Social / Channels
CREATE TYPE social_platform           AS ENUM ('instagram', 'whatsapp', 'messenger', 'telegram', 'tiktok', 'twitter', 'linkedin', 'google_business');
CREATE TYPE social_provider           AS ENUM ('whatsapp_business', 'instagram', 'facebook_messenger', 'telegram', 'twitter', 'webchat', 'custom');
CREATE TYPE channel_type              AS ENUM ('email', 'sms', 'whatsapp', 'push', 'in_app', 'webhook', 'instagram_dm', 'messenger', 'telegram');
CREATE TYPE message_sender_type       AS ENUM ('customer', 'ai_agent', 'staff', 'system');
CREATE TYPE integration_type          AS ENUM ('calendar', 'social', 'crm', 'email', 'payment', 'video', 'custom');
CREATE TYPE sync_direction            AS ENUM ('import', 'export', 'bidirectional', 'none');
CREATE TYPE template_status           AS ENUM ('pending', 'approved', 'rejected', 'paused');
CREATE TYPE template_category         AS ENUM ('authentication', 'marketing', 'utility');

-- Notifications
CREATE TYPE notification_category     AS ENUM ('booking', 'cancellation', 'reminder', 'payment', 'payout', 'system', 'ai');
CREATE TYPE notification_timing_type  AS ENUM ('before', 'after', 'on_event');
CREATE TYPE template_type             AS ENUM ('confirmation', 'reminder', 'cancellation', 'reschedule', 'follow_up', 'review_request', 'no_show', 'waitlist_available', 'payment_receipt', 'intake_form', 'welcome', 'booking_confirmation', 'booking_reminder', 'booking_cancelled', 'booking_rescheduled', 'payment_failed', 'payment_confirmation', 'package_purchase', 'package_expiring', 'custom');

-- Staff
CREATE TYPE staff_role                AS ENUM ('owner', 'admin', 'manager', 'staff', 'receptionist', 'viewer');
CREATE TYPE assignment_strategy       AS ENUM ('round_robin', 'least_busy', 'priority', 'random', 'skill_based');

-- Locations / Resources
CREATE TYPE location_type             AS ENUM ('physical', 'virtual', 'hybrid', 'mobile', 'phone', 'video', 'custom');
CREATE TYPE resource_type             AS ENUM ('room', 'equipment', 'vehicle', 'seat', 'table', 'other');
CREATE TYPE video_provider            AS ENUM ('zoom', 'google_meet', 'teams', 'whereby', 'daily', 'custom');

-- Forms
CREATE TYPE form_field_type           AS ENUM ('text', 'textarea', 'number', 'email', 'phone', 'date', 'time', 'select', 'multiselect', 'radio', 'checkbox', 'file', 'signature', 'rating', 'address', 'url', 'hidden');
CREATE TYPE form_submission_status    AS ENUM ('draft', 'submitted', 'reviewed');
CREATE TYPE waiver_status             AS ENUM ('pending', 'signed', 'declined', 'expired');

-- Customers
CREATE TYPE customer_segment          AS ENUM ('new', 'returning', 'vip', 'at_risk', 'churned', 'prospect');
CREATE TYPE gender                    AS ENUM ('male', 'female', 'non_binary', 'prefer_not_to_say', 'other');
CREATE TYPE note_visibility           AS ENUM ('public', 'internal');

-- Queue
CREATE TYPE queue_status              AS ENUM ('waiting', 'called', 'serving', 'completed', 'cancelled', 'no_show');

-- Marketplace / Reviews
CREATE TYPE listing_status            AS ENUM ('draft', 'pending_review', 'published', 'suspended', 'unlisted');
CREATE TYPE review_status             AS ENUM ('pending', 'approved', 'rejected', 'flagged');

-- Calendar
CREATE TYPE calendar_provider         AS ENUM ('google', 'microsoft', 'apple', 'caldav', 'yahoo');
CREATE TYPE calendar_sync_status      AS ENUM ('syncing', 'synced', 'error', 'disconnected', 'active', 'paused', 'expired');

-- Polls
CREATE TYPE poll_status               AS ENUM ('active', 'finalized', 'cancelled', 'expired');

-- Referrals
CREATE TYPE referral_status           AS ENUM ('pending', 'completed', 'paid', 'void');

-- Webhooks
CREATE TYPE webhook_event             AS ENUM (
    'appointment.created', 'appointment.updated', 'appointment.cancelled', 'appointment.completed', 'appointment.no_show',
    'payment.captured', 'payment.failed', 'payment.refunded',
    'customer.created', 'customer.updated',
    'review.submitted', 'waitlist.notified',
    'staff.created', 'staff.updated',
    'booking_page.viewed', 'booking_page.converted'
);

-- ============================================================================
-- CORE: AUTHENTICATION & USERS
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
    -- Account lockout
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
CREATE INDEX idx_users_failed_logins  ON users(failed_login_count) WHERE failed_login_count > 0;

COMMENT ON TABLE users IS 'Core user accounts with security lockout capabilities';
COMMENT ON COLUMN users.locked_until IS 'Account temporarily locked until this timestamp (NULL = not locked)';

-- OAuth accounts
-- NOTE: access_token, refresh_token, id_token encrypted at application layer
CREATE TABLE accounts (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider                    TEXT NOT NULL,
    provider_id                 TEXT,
    user_id                     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id_token                    TEXT,           -- ENCRYPTED
    access_token                TEXT,           -- ENCRYPTED
    refresh_token               TEXT,           -- ENCRYPTED
    access_token_expires_at     TIMESTAMPTZ,
    refresh_token_expires_at    TIMESTAMPTZ,
    scope                       TEXT,
    password                    TEXT,           -- bcrypt hash
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(provider_id, user_id)
);

CREATE INDEX idx_accounts_user_id    ON accounts(user_id);
CREATE INDEX idx_accounts_provider   ON accounts(provider_id);
COMMENT ON COLUMN accounts.access_token IS 'ENCRYPTED: pgp_sym_encrypt(token, app.encryption_key)';

-- ============================================================================
-- SESSIONS (OAuth 2.1 / HIGH SECURITY)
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
    CONSTRAINT valid_session_timing CHECK (refresh_token_expires_at > access_token_expires_at),
    CONSTRAINT valid_device_fingerprint CHECK (device_fingerprint IS NULL OR length(device_fingerprint) >= 32)
);

CREATE INDEX idx_sessions_user_id           ON sessions(user_id);
CREATE INDEX idx_sessions_access_token_jti  ON sessions(access_token_jti) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_refresh_hash      ON sessions(refresh_token_hash) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_expires           ON sessions(refresh_token_expires_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_user_ip           ON sessions(user_id, ip_address) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_token_family      ON sessions(token_family) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_device            ON sessions(user_id, device_fingerprint) WHERE deleted_at IS NULL;

COMMENT ON TABLE sessions IS 'User sessions supporting OAuth 2.1 rotation and token binding';

-- ============================================================================
-- SECURITY: TOKEN MANAGEMENT
-- ============================================================================

-- RFC 7009 token revocation list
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
CREATE INDEX idx_revoked_tokens_expires ON revoked_tokens(expires_at DESC);

-- Refresh token families (OAuth 2.1 rotation + reuse detection)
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
CREATE INDEX idx_rtf_compromised    ON refresh_token_families(is_compromised, compromised_at DESC) WHERE is_compromised;

-- Token hashes (NEVER store plaintext tokens)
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
CREATE INDEX idx_token_hashes_user    ON token_hashes(user_id, created_at DESC);
CREATE INDEX idx_token_hashes_expires ON token_hashes(expires_at DESC) WHERE used = FALSE;

-- FK: sessions → refresh_token_families (deferred because rtf is created after sessions)
ALTER TABLE sessions ADD CONSTRAINT fk_sessions_token_family
    FOREIGN KEY (token_family) REFERENCES refresh_token_families(family_id) ON DELETE SET NULL;

-- ============================================================================
-- SECURITY: AUDIT & EVENTS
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
CREATE INDEX idx_sec_events_device  ON security_events(device_fingerprint, created_at DESC);
CREATE INDEX idx_sec_events_ip      ON security_events(ip_address, created_at DESC);

COMMENT ON COLUMN security_events.risk_score IS 'Risk score 0-100: 0=normal, 70+=high risk, 90+=critical';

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
CREATE INDEX idx_trusted_devices_expires     ON trusted_devices(trust_expires_at DESC);

-- Login attempts (rate limiting + lockout)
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
CREATE INDEX idx_login_attempts_cleanup ON login_attempts(created_at DESC);

-- PKCE challenges (OAuth 2.1 — S256 only)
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

COMMENT ON COLUMN pkce_challenges.code_challenge_method IS 'OAuth 2.1 mandates S256 only';

-- ============================================================================
-- AUTH UTILITIES
-- ============================================================================
CREATE TABLE password_resets (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,  -- SHA256(token)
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
    secret          TEXT NOT NULL,      -- ENCRYPTED
    backup_codes    TEXT[] NOT NULL,    -- bcrypt hashes
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_two_factor_user ON two_factor(user_id);
COMMENT ON COLUMN two_factor.secret IS 'ENCRYPTED TOTP secret: pgp_sym_encrypt(secret, app.encryption_key)';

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

-- Client portal tokens (tokenized access without full account)
CREATE TABLE client_portal_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,  -- FK added after organizations
    customer_id     UUID NOT NULL,  -- FK added after customers
    token_hash      TEXT NOT NULL UNIQUE,  -- SHA256
    permissions     TEXT[] NOT NULL DEFAULT ARRAY['view_appointments', 'cancel', 'reschedule'],
    expires_at      TIMESTAMPTZ NOT NULL,
    last_used_at    TIMESTAMPTZ,
    ip_address      INET,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_portal_tokens_hash     ON client_portal_tokens(token_hash);
CREATE INDEX idx_portal_tokens_expires  ON client_portal_tokens(expires_at DESC);
COMMENT ON COLUMN client_portal_tokens.token_hash IS 'SHA256 of token. App sends raw token; DB stores only hash.';

-- API keys
CREATE TABLE api_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,  -- FK added after organizations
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

    -- Plan
    plan                                org_plan NOT NULL DEFAULT 'free',
    status                              org_status NOT NULL DEFAULT 'onboarding',
    trial_ends_at                       TIMESTAMPTZ,
    owner_user_id                       UUID REFERENCES users(id),
    advance_booking_days                INT NOT NULL DEFAULT 60,
    min_notice_minutes                  INT NOT NULL DEFAULT 60,
    cancellation_cutoff_minutes         INT NOT NULL DEFAULT 60,
    auto_confirm                        BOOLEAN NOT NULL DEFAULT TRUE,

    -- Stripe
    stripe_customer_id                  TEXT UNIQUE,
    stripe_account_id                   TEXT UNIQUE,
    stripe_connect_status               stripe_connect_status DEFAULT 'not_started',
    stripe_connect_details_submitted    BOOLEAN DEFAULT FALSE,
    stripe_connect_charges_enabled      BOOLEAN DEFAULT FALSE,
    stripe_connect_payouts_enabled      BOOLEAN DEFAULT FALSE,
    stripe_connect_onboarded_at         TIMESTAMPTZ,

    -- Square
    square_merchant_id                  TEXT,

    -- Tax
    taxable                             BOOLEAN NOT NULL DEFAULT FALSE,
    tax_rate                            NUMERIC(5,4),
    tax_id                              TEXT,

    -- White-label / Franchise
    white_label_domain                  TEXT,
    parent_org_id                       UUID REFERENCES organizations(id),

    -- Onboarding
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
CREATE INDEX idx_org_metadata_gin       ON organizations USING GIN (metadata);
CREATE INDEX idx_org_settings_gin       ON organizations USING GIN (settings);

-- Add FKs to tables created before organizations
ALTER TABLE client_portal_tokens ADD CONSTRAINT fk_portal_org
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE api_keys ADD CONSTRAINT fk_apikeys_org
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

CREATE INDEX idx_api_keys_org  ON api_keys(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_api_keys_hash ON api_keys(key_hash) WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys(prefix);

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
-- LOCATIONS
-- ============================================================================
CREATE TABLE locations (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                    TEXT NOT NULL,
    slug                    TEXT NOT NULL,
    type                    location_type NOT NULL DEFAULT 'physical',
    address                 JSONB,
    city                    TEXT,
    state                   TEXT,
    country                 TEXT DEFAULT 'US',
    postal_code             TEXT,
    lat                     NUMERIC(10, 7),
    lng                     NUMERIC(10, 7),
    timezone                TEXT NOT NULL DEFAULT 'UTC',
    phone                   TEXT,
    email                   TEXT,
    image                   TEXT,
    photo_urls              TEXT[] DEFAULT '{}',
    is_active               BOOLEAN DEFAULT TRUE,
    is_primary              BOOLEAN DEFAULT FALSE,
    booking_page_id         UUID,  -- FK added after booking_pages
    max_concurrent_bookings INT CHECK (max_concurrent_bookings > 0),
    booking_instructions    TEXT,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CONSTRAINT one_primary_per_org EXCLUDE USING btree (
        organization_id WITH =,
        is_primary WITH =
    ) WHERE (is_primary = TRUE AND deleted_at IS NULL)
);

CREATE INDEX idx_locations_org     ON locations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_locations_active  ON locations(organization_id, is_active);
CREATE INDEX idx_locations_primary ON locations(organization_id, is_primary) WHERE is_primary;
CREATE INDEX idx_locations_geo     ON locations USING GIST(point(lng, lat)) WHERE lng IS NOT NULL AND lat IS NOT NULL;

COMMENT ON TABLE locations IS 'Physical or virtual locations per organization (multiple branches support)';

-- ============================================================================
-- SUBSCRIPTION & BILLING (Platform billing)
-- ============================================================================
CREATE TABLE plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      TEXT NOT NULL UNIQUE,
    price_id        TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    description     TEXT,
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    currency        TEXT DEFAULT 'USD',
    "interval"      TEXT NOT NULL CHECK ("interval" IN ('month', 'year', 'week', 'day')),
    interval_count  INT DEFAULT 1 CHECK (interval_count > 0),
    features        JSONB DEFAULT '[]'::JSONB,
    free_trial_days INT DEFAULT 0 CHECK (free_trial_days >= 0),
    is_active       BOOLEAN DEFAULT TRUE,
    is_popular      BOOLEAN DEFAULT FALSE,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_plans_product ON plans(product_id);
CREATE INDEX idx_plans_price   ON plans(price_id);
CREATE INDEX idx_plans_active  ON plans(is_active, sort_order);

CREATE TABLE plan_features (
    plan_id         UUID REFERENCES plans(id) ON DELETE CASCADE,
    feature_key     TEXT NOT NULL CHECK (feature_key IN (
        'bookings_per_month', 'staff_members', 'services', 'locations',
        'ai_conversations_per_month', 'sms_notifications_per_month',
        'email_notifications_per_month', 'calendar_integrations',
        'social_channels', 'custom_forms', 'api_calls_per_day',
        'storage_mb', 'video_call_minutes_per_month',
        'packages_enabled', 'client_portal_enabled',
        'memberships_enabled', 'marketplace_listing',
        'remove_branding', 'white_label', 'sso', 'audit_log'
    )),
    value_type      TEXT CHECK (value_type IN ('int', 'boolean')),
    int_value       INT,
    bool_value      BOOLEAN,
    is_hard_limit   BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(plan_id, feature_key),
    CHECK (
        (value_type = 'int' AND int_value IS NOT NULL AND bool_value IS NULL) OR
        (value_type = 'boolean' AND bool_value IS NOT NULL AND int_value IS NULL)
    )
);

CREATE INDEX idx_plan_features_plan ON plan_features(plan_id);

CREATE TABLE subscriptions (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan_id                 UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
    stripe_subscription_id  TEXT NOT NULL UNIQUE,
    stripe_customer_id      TEXT NOT NULL,
    status                  subscription_status NOT NULL,
    billing_cycle           billing_cycle NOT NULL DEFAULT 'monthly',
    period_start            TIMESTAMPTZ NOT NULL,
    period_end              TIMESTAMPTZ NOT NULL,
    cancel_at_period_end    BOOLEAN DEFAULT FALSE,
    canceled_at             TIMESTAMPTZ,
    cancel_reason           TEXT,
    trial_start             TIMESTAMPTZ,
    trial_end               TIMESTAMPTZ,
    seats                   INT DEFAULT 1 CHECK (seats > 0),
    provider_sub_id         TEXT,
    provider_customer_id    TEXT,
    payment_method_id       UUID,  -- FK added after payment_methods
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, stripe_subscription_id),
    CHECK (period_end > period_start)
);

CREATE UNIQUE INDEX idx_one_active_subscription ON subscriptions(organization_id)
    WHERE status IN ('active', 'trialing') AND deleted_at IS NULL;
CREATE INDEX idx_subscriptions_org    ON subscriptions(organization_id);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_active ON subscriptions(organization_id, status)
    WHERE status IN ('active', 'trialing') AND deleted_at IS NULL;
CREATE INDEX idx_subscriptions_period ON subscriptions(period_end DESC) WHERE status IN ('active', 'trialing');

CREATE TABLE subscription_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    stripe_event_id     TEXT NOT NULL UNIQUE,
    event_type          TEXT NOT NULL,
    payload             JSONB NOT NULL,
    processed           BOOLEAN DEFAULT FALSE,
    processed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_sub_events_sub       ON subscription_events(subscription_id);
CREATE INDEX idx_sub_events_stripe    ON subscription_events(stripe_event_id);
CREATE INDEX idx_sub_events_processed ON subscription_events(processed, created_at);

CREATE TABLE usage_metrics (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    metric_key      TEXT NOT NULL,
    period_start    DATE NOT NULL,
    period_end      DATE NOT NULL,
    value           INT DEFAULT 0 CHECK (value >= 0),
    limit_value     INT,
    last_reset_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, metric_key, period_start),
    CHECK (period_end >= period_start)
);

CREATE INDEX idx_usage_metrics_org    ON usage_metrics(organization_id, period_start, period_end);
CREATE INDEX idx_usage_metrics_key    ON usage_metrics(metric_key, period_start);

-- Platform payouts to organizations
CREATE TABLE payouts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id),
    amount              NUMERIC(12,2) NOT NULL,
    currency            currency_code NOT NULL DEFAULT 'USD',
    status              payout_status NOT NULL DEFAULT 'pending',
    provider_payout_id  TEXT,
    period_start        TIMESTAMPTZ NOT NULL,
    period_end          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payouts_org ON payouts(organization_id, status);

-- ============================================================================
-- STAFF
-- ============================================================================
CREATE TABLE staff (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    primary_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    role                staff_role NOT NULL DEFAULT 'staff',
    display_name        TEXT NOT NULL,
    title               TEXT,
    bio                 TEXT,
    avatar              TEXT,
    avatar_url          TEXT,
    email               TEXT,
    phone               TEXT,
    color               TEXT DEFAULT '#3b82f6',
    specializations     TEXT[] DEFAULT '{}',
    booking_url_slug    TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    is_bookable         BOOLEAN DEFAULT TRUE,
    accepts_bookings    BOOLEAN DEFAULT TRUE,
    booking_priority    INT DEFAULT 0,
    sort_order          INT NOT NULL DEFAULT 0,
    rotation_order      SERIAL,
    commission_rate     NUMERIC(5,4),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, user_id),
    UNIQUE(organization_id, booking_url_slug)
);

CREATE INDEX idx_staff_org        ON staff(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_user       ON staff(user_id);
CREATE INDEX idx_staff_active     ON staff(organization_id, is_active, accepts_bookings);
CREATE INDEX idx_staff_priority   ON staff(organization_id, booking_priority DESC, is_active)
    WHERE accepts_bookings = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_staff_rotation   ON staff(organization_id, rotation_order)
    WHERE is_active = TRUE AND accepts_bookings = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_staff_location   ON staff(primary_location_id) WHERE primary_location_id IS NOT NULL;

-- Staff → many locations
CREATE TABLE staff_locations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(staff_id, location_id)
);

CREATE INDEX idx_staff_loc_staff    ON staff_locations(staff_id);
CREATE INDEX idx_staff_loc_location ON staff_locations(location_id);

-- Staff pools (round-robin, least-busy, skill-based)
CREATE TABLE staff_pools (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                    TEXT NOT NULL,
    assignment_strategy     assignment_strategy NOT NULL,
    max_bookings_per_staff  INT CHECK (max_bookings_per_staff > 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_staff_pools_org ON staff_pools(organization_id, assignment_strategy) WHERE deleted_at IS NULL;

CREATE TABLE staff_pool_members (
    pool_id     UUID NOT NULL REFERENCES staff_pools(id) ON DELETE CASCADE,
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    priority    INT DEFAULT 0,
    skills      TEXT[] DEFAULT '{}',
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (pool_id, staff_id)
);

CREATE INDEX idx_spm_pool   ON staff_pool_members(pool_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_spm_staff  ON staff_pool_members(staff_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_spm_skills ON staff_pool_members USING GIN (skills);

CREATE TABLE staff_assignment_state (
    pool_id                 UUID PRIMARY KEY REFERENCES staff_pools(id) ON DELETE CASCADE,
    last_assigned_staff_id  UUID REFERENCES staff(id) ON DELETE SET NULL,
    last_assigned_at        TIMESTAMPTZ DEFAULT NOW(),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sas_staff ON staff_assignment_state(last_assigned_staff_id);

-- ============================================================================
-- AVAILABILITIES
-- NOTE: No organization_id — scoped via JOIN staff.organization_id
-- ============================================================================
CREATE TABLE availabilities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (end_time > start_time),
    CONSTRAINT unique_staff_availability UNIQUE (staff_id, day_of_week, start_time, end_time)
);

ALTER TABLE availabilities ADD CONSTRAINT no_availability_overlap
    EXCLUDE USING gist (
        staff_id    WITH =,
        day_of_week WITH =,
        tsrange(
            ('2000-01-01'::date + start_time)::timestamp,
            ('2000-01-01'::date + end_time)::timestamp
        ) WITH &&
    ) WHERE (deleted_at IS NULL AND is_available = TRUE);

CREATE INDEX idx_avail_staff     ON availabilities(staff_id, day_of_week) WHERE is_available AND deleted_at IS NULL;
COMMENT ON TABLE availabilities IS 'No organization_id — filter via JOIN staff.organization_id';

CREATE TABLE availability_exceptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    date        DATE NOT NULL,
    start_time  TIME,
    end_time    TIME,
    is_available BOOLEAN NOT NULL DEFAULT FALSE,
    reason      TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (
        (is_available = FALSE) OR
        (is_available = TRUE AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
    ),
    CONSTRAINT unique_staff_exception UNIQUE (staff_id, date, start_time, end_time)
);

CREATE INDEX idx_avail_exc_staff ON availability_exceptions(staff_id, date) WHERE deleted_at IS NULL;
COMMENT ON TABLE availability_exceptions IS 'No organization_id — scoped by staff_id';

-- ============================================================================
-- SERVICE CATEGORIES
-- ============================================================================
CREATE TABLE service_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    slug            TEXT NOT NULL,
    description     TEXT,
    color           TEXT DEFAULT '#6366F1',
    icon            TEXT,
    image_url       TEXT,
    sort_order      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, slug)
);

CREATE INDEX idx_svc_cat_org ON service_categories(organization_id, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- SERVICES
-- ============================================================================
CREATE TABLE services (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    category_id                 UUID REFERENCES service_categories(id) ON DELETE SET NULL,
    name                        TEXT NOT NULL,
    slug                        TEXT NOT NULL,
    description                 TEXT,
    short_description           TEXT,
    duration                    INT NOT NULL CHECK (duration > 0),  -- minutes
    duration_minutes            INT GENERATED ALWAYS AS (duration) STORED,
    buffer_before               INT DEFAULT 0 CHECK (buffer_before >= 0),
    buffer_after                INT DEFAULT 0 CHECK (buffer_after >= 0),
    price                       NUMERIC(12,2) DEFAULT 0 CHECK (price >= 0),
    currency                    currency_code NOT NULL DEFAULT 'USD',
    is_free                     BOOLEAN NOT NULL DEFAULT FALSE,
    deposit_amount              NUMERIC(12,2) DEFAULT 0 CHECK (deposit_amount >= 0),
    deposit_type                TEXT CHECK (deposit_type IN ('fixed', 'percentage')),
    deposit_required            BOOLEAN NOT NULL DEFAULT FALSE,
    deposit_percentage          NUMERIC(5,2),
    color                       TEXT DEFAULT '#10b981',
    image                       TEXT,
    photo_urls                  TEXT[] DEFAULT '{}',
    category                    TEXT,  -- legacy text category (deprecated — use category_id)
    max_group_size              INT NOT NULL DEFAULT 1,
    is_group                    BOOLEAN NOT NULL DEFAULT FALSE,
    is_virtual                  BOOLEAN NOT NULL DEFAULT FALSE,
    is_active                   BOOLEAN DEFAULT TRUE,
    is_public                   BOOLEAN DEFAULT TRUE,
    is_listed                   BOOLEAN NOT NULL DEFAULT TRUE,
    requires_confirmation       BOOLEAN DEFAULT FALSE,
    confirmation_type           booking_confirmation NOT NULL DEFAULT 'instant',
    max_advance_booking_days    INT DEFAULT 60 CHECK (max_advance_booking_days > 0),
    min_booking_notice_hours    INT DEFAULT 24 CHECK (min_booking_notice_hours >= 0),
    max_bookings_per_day        INT CHECK (max_bookings_per_day > 0),
    max_attendees               INT DEFAULT 1 CHECK (max_attendees > 0),
    location_type               location_type,
    location_details            TEXT,
    staff_pool_id               UUID REFERENCES staff_pools(id) ON DELETE SET NULL,
    pre_booking_form_id         UUID,  -- FK added after forms
    post_booking_form_id        UUID,  -- FK added after forms
    intake_form_id              UUID,  -- FK added after forms
    requires_intake_form        BOOLEAN NOT NULL DEFAULT FALSE,
    video_integration_type      video_provider,
    video_provider              video_provider,
    sort_order                  INT NOT NULL DEFAULT 0,
    tags                        TEXT[] DEFAULT '{}',
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CHECK (
        deposit_type IS NULL OR
        deposit_type = 'percentage' OR
        (deposit_type = 'fixed' AND deposit_amount <= price)
    )
);

CREATE INDEX idx_services_org      ON services(organization_id, is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_slug     ON services(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_active   ON services(organization_id, is_active, is_public);
CREATE INDEX idx_services_category ON services(organization_id, category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_pool     ON services(staff_pool_id) WHERE staff_pool_id IS NOT NULL;
CREATE INDEX idx_services_tags     ON services USING GIN(tags);
CREATE INDEX idx_services_fts      ON services USING GIN(to_tsvector('english', name || ' ' || coalesce(description,'')));
CREATE INDEX idx_services_meta     ON services USING GIN(metadata);

-- Service → staff
CREATE TABLE service_staff (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    staff_id    UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    priority    INT DEFAULT 0,
    price       NUMERIC(12,2),  -- override price for this staff member
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE(service_id, staff_id)
);

CREATE INDEX idx_svc_staff_service ON service_staff(service_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_svc_staff_staff   ON service_staff(staff_id) WHERE deleted_at IS NULL;

-- Service → locations
CREATE TABLE service_locations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(service_id, location_id)
);

CREATE INDEX idx_svc_loc_service  ON service_locations(service_id);
CREATE INDEX idx_svc_loc_location ON service_locations(location_id);

-- ============================================================================
-- RESOURCES
-- ============================================================================
CREATE TABLE resources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id     UUID REFERENCES locations(id) ON DELETE SET NULL,
    type            resource_type NOT NULL DEFAULT 'room',
    name            TEXT NOT NULL,
    description     TEXT,
    capacity        INT CHECK (capacity > 0),
    color           TEXT DEFAULT '#94A3B8',
    is_active       BOOLEAN DEFAULT TRUE,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_resources_org      ON resources(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_type     ON resources(organization_id, type, is_active);
CREATE INDEX idx_resources_location ON resources(location_id) WHERE location_id IS NOT NULL;

-- Service → required resources
CREATE TABLE service_resources (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    quantity    INT NOT NULL DEFAULT 1,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(service_id, resource_id)
);

-- ============================================================================
-- BOOKING PAGES
-- ============================================================================
CREATE TABLE booking_pages (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id                 UUID REFERENCES locations(id) ON DELETE SET NULL,
    staff_id                    UUID REFERENCES staff(id) ON DELETE CASCADE,
    staff_pool_id               UUID REFERENCES staff_pools(id) ON DELETE SET NULL,
    service_id                  UUID REFERENCES services(id),
    type                        booking_page_type NOT NULL DEFAULT 'one_on_one',
    name                        TEXT NOT NULL,
    slug                        TEXT NOT NULL,
    description                 TEXT,
    welcome_message             TEXT,
    thank_you_message           TEXT,
    redirect_url                TEXT,
    cover_url                   TEXT,
    is_active                   BOOLEAN DEFAULT TRUE,
    is_public                   BOOLEAN DEFAULT TRUE,
    requires_login              BOOLEAN DEFAULT FALSE,
    password                    TEXT,
    custom_domain               TEXT,
    show_remaining_spots        BOOLEAN NOT NULL DEFAULT TRUE,
    hide_staff                  BOOLEAN NOT NULL DEFAULT FALSE,
    -- Scheduling controls (Calendly-parity)
    min_days_ahead              INT DEFAULT 0 CHECK (min_days_ahead >= 0),
    max_days_ahead              INT DEFAULT 60 CHECK (max_days_ahead > 0),
    client_timezone_detection   BOOLEAN DEFAULT TRUE,
    collective_required         BOOLEAN DEFAULT FALSE,
    buffer_minutes              INT DEFAULT 0 CHECK (buffer_minutes >= 0),
    embed_settings              JSONB DEFAULT '{}'::JSONB,
    custom_branding             JSONB DEFAULT '{}'::JSONB,
    seo_settings                JSONB DEFAULT '{}'::JSONB,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CHECK (max_days_ahead > min_days_ahead)
);

CREATE INDEX idx_bp_org         ON booking_pages(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bp_slug        ON booking_pages(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_bp_slug_active ON booking_pages(slug) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_bp_staff       ON booking_pages(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_bp_pool        ON booking_pages(staff_pool_id) WHERE staff_pool_id IS NOT NULL;
CREATE INDEX idx_bp_location    ON booking_pages(location_id) WHERE location_id IS NOT NULL;

-- Add FK for locations.booking_page_id
ALTER TABLE locations ADD CONSTRAINT fk_locations_booking_page
    FOREIGN KEY (booking_page_id) REFERENCES booking_pages(id) ON DELETE SET NULL;

-- Multiple staff per booking page
CREATE TABLE booking_page_staff (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_page_id UUID NOT NULL REFERENCES booking_pages(id) ON DELETE CASCADE,
    staff_id        UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(booking_page_id, staff_id)
);

-- Multiple services per booking page
CREATE TABLE booking_page_services (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_page_id UUID NOT NULL REFERENCES booking_pages(id) ON DELETE CASCADE,
    service_id      UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(booking_page_id, service_id)
);

CREATE INDEX idx_bps_page    ON booking_page_services(booking_page_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bps_service ON booking_page_services(service_id);

-- ============================================================================
-- CUSTOMERS
-- ============================================================================
CREATE TABLE customers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id                 UUID REFERENCES users(id) ON DELETE SET NULL,
    name                    TEXT NOT NULL,
    full_name               TEXT GENERATED ALWAYS AS (name) STORED,
    email                   VARCHAR(255) NOT NULL,
    phone                   TEXT,
    gender                  gender,
    date_of_birth           DATE,
    avatar                  TEXT,
    avatar_url              TEXT,
    segment                 customer_segment NOT NULL DEFAULT 'new',
    tags                    TEXT[],
    address                 JSONB,
    custom_fields           JSONB DEFAULT '{}'::JSONB,
    stripe_customer_id      TEXT,
    preferred_locale        TEXT DEFAULT 'en',
    preferred_timezone      TEXT,
    source                  booking_source DEFAULT 'booking_page',
    referral_code           TEXT,
    referred_by_id          UUID REFERENCES customers(id),
    loyalty_points          INT NOT NULL DEFAULT 0,
    is_blocked              BOOLEAN NOT NULL DEFAULT FALSE,
    block_reason            TEXT,
    -- Cached statistics (updated by trigger)
    total_bookings          INT DEFAULT 0 CHECK (total_bookings >= 0),
    total_no_shows          INT DEFAULT 0 CHECK (total_no_shows >= 0),
    total_cancellations     INT DEFAULT 0 CHECK (total_cancellations >= 0),
    total_spent             NUMERIC(12,2) DEFAULT 0 CHECK (total_spent >= 0),
    appointment_count       INT NOT NULL DEFAULT 0,
    no_show_count           INT NOT NULL DEFAULT 0,
    last_booking_at         TIMESTAMPTZ,
    last_visit_at           TIMESTAMPTZ,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    CONSTRAINT valid_customer_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    UNIQUE(organization_id, email)
);

CREATE INDEX idx_customers_org      ON customers(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_email    ON customers(organization_id, email) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_phone    ON customers(organization_id, phone) WHERE phone IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_customers_user     ON customers(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_customers_stripe   ON customers(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_customers_segment  ON customers(organization_id, segment) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_tags     ON customers USING GIN(tags);
CREATE INDEX idx_customers_custom   ON customers USING GIN(custom_fields);
CREATE INDEX idx_customers_fts      ON customers USING GIN(name);

-- Customer notes (threaded)
CREATE TABLE customer_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by      UUID REFERENCES users(id),
    content         TEXT NOT NULL,
    visibility      note_visibility NOT NULL DEFAULT 'internal',
    pinned          BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cust_notes_customer ON customer_notes(customer_id) WHERE deleted_at IS NULL;

-- Add FK: client_portal_tokens → customers
ALTER TABLE client_portal_tokens ADD CONSTRAINT fk_portal_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
CREATE INDEX idx_portal_tokens_customer ON client_portal_tokens(customer_id);

-- ============================================================================
-- APPOINTMENTS
-- ============================================================================
CREATE TABLE appointments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    booking_page_id     UUID REFERENCES booking_pages(id) ON DELETE SET NULL,
    service_id          UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    staff_id            UUID REFERENCES staff(id) ON DELETE SET NULL,
    location_id         UUID REFERENCES locations(id) ON DELETE SET NULL,
    customer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    resource_id         UUID REFERENCES resources(id) ON DELETE SET NULL,  -- primary resource
    customer_package_id UUID,  -- FK added after customer_packages
    title               TEXT NOT NULL,
    description         TEXT,
    starts_at           TIMESTAMPTZ,  -- alias start_time
    ends_at             TIMESTAMPTZ,  -- alias end_time
    start_time          TIMESTAMPTZ NOT NULL,
    end_time            TIMESTAMPTZ NOT NULL,
    timezone            TEXT NOT NULL,
    duration_minutes    INT NOT NULL,
    location            TEXT,
    location_type       location_type,
    meeting_url         TEXT,
    video_meeting_url   TEXT,
    video_provider      video_provider,
    video_meeting_id    TEXT,
    calendar_event_id   TEXT,
    status              appointment_status DEFAULT 'scheduled',
    source              booking_source DEFAULT 'booking_page',
    booked_via          booking_source GENERATED ALWAYS AS (source) STORED,
    price               NUMERIC(12,2) NOT NULL DEFAULT 0,
    deposit_paid        NUMERIC(12,2) DEFAULT 0,
    tip_amount          NUMERIC(12,2) DEFAULT 0,
    discount_amount     NUMERIC(12,2) DEFAULT 0,
    tax_amount          NUMERIC(12,2) DEFAULT 0,
    total_amount        NUMERIC(12,2) GENERATED ALWAYS AS (
                            price + COALESCE(tip_amount, 0) + COALESCE(tax_amount, 0) - COALESCE(discount_amount, 0)
                        ) STORED,
    currency            currency_code NOT NULL DEFAULT 'USD',
    payment_status      payment_status NOT NULL DEFAULT 'pending',
    confirmation_code   TEXT UNIQUE,
    recurrence_rule     TEXT,
    recurrence_parent_id UUID REFERENCES appointments(id),
    waitlist_position   INT,
    intake_form_submission_id UUID,  -- FK added after form_submissions
    cancellation_reason TEXT,
    cancelled_by        UUID REFERENCES users(id) ON DELETE SET NULL,
    cancelled_at        TIMESTAMPTZ,
    confirmed_at        TIMESTAMPTZ,
    checked_in_at       TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    no_show_at          TIMESTAMPTZ,
    reminder_sent_at    TIMESTAMPTZ,
    notes               TEXT,
    internal_notes      TEXT,
    custom_fields       JSONB DEFAULT '{}'::JSONB,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_appt_org           ON appointments(organization_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_customer      ON appointments(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_staff         ON appointments(staff_id, start_time) WHERE staff_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_service       ON appointments(service_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_location      ON appointments(location_id, start_time) WHERE location_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_status        ON appointments(status, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_date_range    ON appointments(organization_id, start_time, end_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_upcoming      ON appointments(organization_id, start_time)
    WHERE status IN ('scheduled', 'confirmed') AND deleted_at IS NULL;
CREATE INDEX idx_appt_staff_time    ON appointments(staff_id, start_time, end_time)
    WHERE deleted_at IS NULL AND status NOT IN ('cancelled', 'no_show');
CREATE INDEX idx_appt_source        ON appointments(organization_id, source, created_at DESC);
CREATE INDEX idx_appt_recurrence    ON appointments(recurrence_parent_id) WHERE recurrence_parent_id IS NOT NULL;
CREATE INDEX idx_appt_brin          ON appointments USING BRIN(start_time);

-- Appointment → multiple resources
CREATE TABLE appointment_resources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    resource_id     UUID NOT NULL REFERENCES resources(id),
    quantity        INT NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(appointment_id, resource_id)
);

-- Appointment notes (threaded)
CREATE TABLE appointment_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by      UUID REFERENCES users(id),
    content         TEXT NOT NULL,
    visibility      note_visibility NOT NULL DEFAULT 'internal',
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appt_notes_appt ON appointment_notes(appointment_id) WHERE deleted_at IS NULL;

-- Appointment history / audit trail
CREATE TABLE appointment_history (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id          UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    organization_id         UUID NOT NULL,
    action                  TEXT NOT NULL CHECK (action IN (
        'created', 'confirmed', 'rescheduled', 'cancelled',
        'completed', 'no_show', 'updated', 'checked_in'
    )),
    performed_by            UUID REFERENCES users(id) ON DELETE SET NULL,
    previous_start_time     TIMESTAMPTZ,
    previous_end_time       TIMESTAMPTZ,
    previous_staff_id       UUID,
    reason                  TEXT,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appt_hist_id      ON appointment_history(appointment_id);
CREATE INDEX idx_appt_hist_org     ON appointment_history(organization_id, created_at DESC);
CREATE INDEX idx_appt_hist_time    ON appointment_history(appointment_id, created_at DESC);
COMMENT ON COLUMN appointment_history.organization_id IS 'Denormalized from appointments for efficient RLS without JOIN';

-- Recurring patterns
CREATE TABLE recurring_patterns (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id          UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    frequency               recurrence_freq NOT NULL,
    interval                INT DEFAULT 1 CHECK (interval > 0),
    days_of_week            INT[],
    day_of_month            INT CHECK (day_of_month BETWEEN 1 AND 31),
    end_type                TEXT CHECK (end_type IN ('date', 'count', 'never')),
    end_date                DATE,
    occurrence_count        INT CHECK (occurrence_count > 0),
    occurrences_created     INT DEFAULT 0 CHECK (occurrences_created >= 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_recurring_appt ON recurring_patterns(appointment_id);

-- Group appointments
CREATE TABLE group_appointments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id      UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    max_attendees       INT NOT NULL CHECK (max_attendees > 0),
    current_attendees   INT DEFAULT 0 CHECK (current_attendees >= 0),
    allow_waitlist      BOOLEAN DEFAULT FALSE,
    waitlist_count      INT DEFAULT 0 CHECK (waitlist_count >= 0),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CHECK (current_attendees <= max_attendees OR allow_waitlist)
);

CREATE INDEX idx_group_appt ON group_appointments(appointment_id);

-- Group appointment attendees
CREATE TABLE appointment_attendees (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    status          TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'waitlist', 'no_show')),
    checked_in      BOOLEAN DEFAULT FALSE,
    checked_in_at   TIMESTAMPTZ,
    seat_number     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(appointment_id, customer_id)
);

CREATE INDEX idx_attendees_appt     ON appointment_attendees(appointment_id);
CREATE INDEX idx_attendees_customer ON appointment_attendees(customer_id);

-- Class registrations (v3.0 group class bookings)
CREATE TABLE class_registrations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    status          appointment_status NOT NULL DEFAULT 'confirmed',
    paid            BOOLEAN NOT NULL DEFAULT FALSE,
    attended        BOOLEAN,
    seat_number     TEXT,
    checked_in_at   TIMESTAMPTZ,
    cancelled_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(appointment_id, customer_id)
);

CREATE INDEX idx_class_reg_appt     ON class_registrations(appointment_id);
CREATE INDEX idx_class_reg_customer ON class_registrations(customer_id);

-- ============================================================================
-- WAITLIST
-- ============================================================================
CREATE TABLE waitlist_entries (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id             UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    service_id              UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    location_id             UUID REFERENCES locations(id) ON DELETE SET NULL,
    staff_id                UUID REFERENCES staff(id) ON DELETE SET NULL,
    preferred_date          DATE,
    preferred_time_start    TIME,
    preferred_time_end      TIME,
    preferred_times         JSONB,
    requested_date          DATE,
    position                INT,
    priority                INT DEFAULT 0,
    notified                BOOLEAN DEFAULT FALSE,
    notified_at             TIMESTAMPTZ,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at              TIMESTAMPTZ NOT NULL,
    appointment_created_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
    booked_appointment_id   UUID REFERENCES appointments(id) ON DELETE SET NULL,
    notes                   TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_waitlist_active    ON waitlist_entries(service_id, preferred_date, priority DESC)
    WHERE notified = FALSE AND deleted_at IS NULL;
CREATE INDEX idx_waitlist_customer  ON waitlist_entries(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_waitlist_expires   ON waitlist_entries(expires_at DESC) WHERE notified = FALSE;
CREATE INDEX idx_waitlist_org       ON waitlist_entries(organization_id) WHERE is_active;
CREATE INDEX idx_waitlist_location  ON waitlist_entries(location_id) WHERE is_active;
COMMENT ON TABLE waitlist_entries IS 'Flat entity (no separate waitlists parent table)';

-- ============================================================================
-- VIRTUAL QUEUE (walk-in management)
-- ============================================================================
CREATE TABLE queue_entries (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id             UUID REFERENCES locations(id),
    service_id              UUID REFERENCES services(id),
    staff_id                UUID REFERENCES staff(id),
    customer_id             UUID REFERENCES customers(id),
    customer_name           TEXT,
    customer_phone          TEXT,
    status                  queue_status NOT NULL DEFAULT 'waiting',
    position                INT NOT NULL,
    estimated_wait_minutes  INT,
    check_in_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    called_at               TIMESTAMPTZ,
    serving_started_at      TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    notes                   TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_queue_org_loc ON queue_entries(organization_id, location_id, status, position);

-- ============================================================================
-- PROMO CODES & DISCOUNTS
-- ============================================================================
CREATE TABLE promo_codes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    code                    TEXT NOT NULL,
    discount_type           discount_type NOT NULL,
    discount_value          NUMERIC(10,2) NOT NULL CHECK (discount_value >= 0),
    max_uses                INT CHECK (max_uses > 0),
    used_count              INT DEFAULT 0 CHECK (used_count >= 0),
    max_uses_per_customer   INT DEFAULT 1,
    valid_from              TIMESTAMPTZ NOT NULL,
    valid_until             TIMESTAMPTZ NOT NULL,
    starts_at               TIMESTAMPTZ,
    expires_at              TIMESTAMPTZ,
    min_purchase_amount     NUMERIC(10,2) DEFAULT 0 CHECK (min_purchase_amount >= 0),
    applicable_services     UUID[],
    applicable_service_ids  UUID[],
    is_active               BOOLEAN DEFAULT TRUE,
    is_public               BOOLEAN DEFAULT TRUE,
    description             TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, code),
    CHECK (valid_until > valid_from),
    CHECK (used_count <= max_uses OR max_uses IS NULL),
    CHECK (
        (discount_type = 'percentage' AND discount_value <= 100) OR
        discount_type IN ('fixed', 'free')
    )
);

CREATE INDEX idx_promo_org   ON promo_codes(organization_id, code) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_promo_valid ON promo_codes(organization_id, valid_from, valid_until) WHERE is_active;

CREATE TABLE promo_code_usage (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    promo_code_id   UUID NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    original_amount NUMERIC(10,2) NOT NULL CHECK (original_amount >= 0),
    discount_amount NUMERIC(10,2) NOT NULL CHECK (discount_amount >= 0),
    final_amount    NUMERIC(10,2) NOT NULL CHECK (final_amount >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(promo_code_id, appointment_id),
    CHECK (final_amount = original_amount - discount_amount)
);

CREATE INDEX idx_promo_usage_promo   ON promo_code_usage(promo_code_id);
CREATE INDEX idx_promo_usage_appt    ON promo_code_usage(appointment_id);
CREATE INDEX idx_promo_usage_cust    ON promo_code_usage(customer_id);

-- ============================================================================
-- MEETING POLLS (Doodle-equivalent)
-- ============================================================================
CREATE TABLE meeting_polls (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title                   TEXT NOT NULL,
    description             TEXT,
    service_id              UUID REFERENCES services(id) ON DELETE SET NULL,
    location_id             UUID REFERENCES locations(id) ON DELETE SET NULL,
    duration                INT NOT NULL CHECK (duration > 0),
    location_type           location_type,
    deadline                TIMESTAMPTZ NOT NULL,
    status                  poll_status DEFAULT 'active',
    created_appointment_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
    finalized_at            TIMESTAMPTZ,
    finalized_option_id     UUID,  -- FK added after meeting_poll_options
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    CHECK (deadline > created_at)
);

CREATE INDEX idx_polls_org    ON meeting_polls(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_polls_status ON meeting_polls(status, deadline) WHERE deleted_at IS NULL;
CREATE INDEX idx_polls_by     ON meeting_polls(created_by) WHERE deleted_at IS NULL;

CREATE TABLE meeting_poll_options (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id     UUID NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_poll_opts_poll ON meeting_poll_options(poll_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_opts_time ON meeting_poll_options(start_time, end_time);

ALTER TABLE meeting_polls ADD CONSTRAINT fk_poll_finalized_option
    FOREIGN KEY (finalized_option_id) REFERENCES meeting_poll_options(id) ON DELETE SET NULL;

CREATE TABLE meeting_poll_participants (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id             UUID NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    email               VARCHAR(255) NOT NULL,
    name                TEXT NOT NULL,
    is_required         BOOLEAN DEFAULT FALSE,
    invited_at          TIMESTAMPTZ DEFAULT NOW(),
    reminder_sent_at    TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(poll_id, email),
    CONSTRAINT valid_participant_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_poll_parts_poll  ON meeting_poll_participants(poll_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_parts_email ON meeting_poll_participants(email);

CREATE TABLE meeting_poll_votes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id             UUID NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    option_id           UUID NOT NULL REFERENCES meeting_poll_options(id) ON DELETE CASCADE,
    participant_email   VARCHAR(255) NOT NULL,
    participant_name    TEXT NOT NULL,
    voted_at            TIMESTAMPTZ DEFAULT NOW(),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_poll_votes_poll    ON meeting_poll_votes(poll_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_votes_option  ON meeting_poll_votes(option_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_votes_part    ON meeting_poll_votes(poll_id, participant_email) WHERE deleted_at IS NULL;

-- ============================================================================
-- INTAKE FORMS & WAIVERS
-- ============================================================================
CREATE TABLE forms (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    description     TEXT,
    fields          JSONB NOT NULL DEFAULT '{}'::JSONB,
    is_waiver       BOOLEAN NOT NULL DEFAULT FALSE,
    waiver_text     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    requires_resign_days INT,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_forms_org ON forms(organization_id) WHERE deleted_at IS NULL;

CREATE TABLE form_fields (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id         UUID NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
    label           TEXT NOT NULL,
    type            form_field_type NOT NULL DEFAULT 'text',
    placeholder     TEXT,
    help_text       TEXT,
    is_required     BOOLEAN NOT NULL DEFAULT FALSE,
    options         JSONB,
    validation_rules JSONB,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_form_fields_form ON form_fields(form_id);

CREATE TABLE form_assignments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id         UUID NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
    entity_type     TEXT NOT NULL CHECK (entity_type IN ('service', 'booking_page', 'appointment')),
    entity_id       UUID NOT NULL,
    required        BOOLEAN DEFAULT TRUE,
    display_order   INT DEFAULT 0,
    timing          TEXT DEFAULT 'pre_booking' CHECK (timing IN ('pre_booking', 'post_booking', 'during')),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(form_id, entity_type, entity_id)
);

CREATE INDEX idx_form_assignments_entity ON form_assignments(entity_type, entity_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_form_assignments_form   ON form_assignments(form_id) WHERE deleted_at IS NULL;

CREATE TABLE form_submissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    form_id         UUID NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
    appointment_id  UUID REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    status          form_submission_status NOT NULL DEFAULT 'submitted',
    data            JSONB NOT NULL DEFAULT '{}'::JSONB,
    responses       JSONB,  -- alias for data
    signature_url   TEXT,
    signed_at       TIMESTAMPTZ,
    ip_address      INET,
    user_agent      TEXT,
    waiver_status   waiver_status DEFAULT 'pending',
    submitted_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_form_sub_form  ON form_submissions(form_id);
CREATE INDEX idx_form_sub_appt  ON form_submissions(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_form_sub_cust  ON form_submissions(customer_id);
CREATE INDEX idx_form_sub_org   ON form_submissions(organization_id) WHERE deleted_at IS NULL;

-- Add FKs: services → forms
ALTER TABLE services
    ADD CONSTRAINT fk_services_pre_booking_form
    FOREIGN KEY (pre_booking_form_id) REFERENCES forms(id) ON DELETE SET NULL;
ALTER TABLE services
    ADD CONSTRAINT fk_services_post_booking_form
    FOREIGN KEY (post_booking_form_id) REFERENCES forms(id) ON DELETE SET NULL;
ALTER TABLE services
    ADD CONSTRAINT fk_services_intake_form
    FOREIGN KEY (intake_form_id) REFERENCES forms(id) ON DELETE SET NULL;
ALTER TABLE appointments
    ADD CONSTRAINT fk_appt_form_sub
    FOREIGN KEY (intake_form_submission_id) REFERENCES form_submissions(id);

-- ============================================================================
-- PAYMENTS & POS
-- ============================================================================

-- Payment methods stored on file
CREATE TABLE payment_methods (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id         UUID REFERENCES customers(id) ON DELETE CASCADE,
    type                payment_method_type NOT NULL,
    provider            TEXT NOT NULL DEFAULT 'stripe',
    provider_pm_id      TEXT,
    brand               TEXT,
    last_four           TEXT,
    exp_month           SMALLINT,
    exp_year            SMALLINT,
    is_default          BOOLEAN NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pm_customer ON payment_methods(customer_id) WHERE is_active;

-- Add FK: subscriptions → payment_methods
ALTER TABLE subscriptions ADD CONSTRAINT fk_sub_payment_method
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id);

-- Orders (POS — can span multiple appointments / products)
CREATE TABLE orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id     UUID REFERENCES customers(id),
    location_id     UUID REFERENCES locations(id),
    staff_id        UUID REFERENCES staff(id),
    status          payment_status NOT NULL DEFAULT 'pending',
    subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    tip_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) GENERATED ALWAYS AS (subtotal + tax_amount + tip_amount - discount_amount) STORED,
    currency        currency_code NOT NULL DEFAULT 'USD',
    source          booking_source DEFAULT 'pos',
    note            TEXT,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_org      ON orders(organization_id, created_at);
CREATE INDEX idx_orders_customer ON orders(customer_id);

CREATE TABLE order_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    appointment_id  UUID REFERENCES appointments(id),
    service_id      UUID REFERENCES services(id),
    product_id      UUID,  -- FK added after products
    description     TEXT NOT NULL,
    quantity        NUMERIC(10,3) NOT NULL DEFAULT 1,
    unit_price      NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_rate        NUMERIC(5,4) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price - discount_amount) STORED,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Payments
CREATE TABLE payments (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    order_id                    UUID REFERENCES orders(id),
    appointment_id              UUID REFERENCES appointments(id) ON DELETE SET NULL,
    customer_id                 UUID REFERENCES customers(id) ON DELETE SET NULL,
    payment_method_id           UUID REFERENCES payment_methods(id),
    stripe_payment_intent_id    TEXT UNIQUE,
    stripe_charge_id            TEXT,
    stripe_account_id           TEXT,
    type                        payment_method_type NOT NULL DEFAULT 'card',
    payment_type                TEXT NOT NULL DEFAULT 'full' CHECK (payment_type IN ('full', 'deposit', 'fee', 'subscription', 'package')),
    payment_method              TEXT,
    status                      payment_status NOT NULL,
    amount                      NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency                    currency_code NOT NULL DEFAULT 'USD',
    provider                    TEXT NOT NULL DEFAULT 'stripe',
    provider_payment_id         TEXT,
    provider_charge_id          TEXT,
    provider_receipt_url        TEXT,
    tip_amount                  NUMERIC(12,2) DEFAULT 0,
    refund_amount               NUMERIC(10,2) DEFAULT 0 CHECK (refund_amount >= 0),
    refunded_amount             NUMERIC(12,2) DEFAULT 0,
    application_fee_amount      NUMERIC(10,2) DEFAULT 0 CHECK (application_fee_amount >= 0),
    stripe_fee_amount           NUMERIC(10,2) DEFAULT 0 CHECK (stripe_fee_amount >= 0),
    transfer_id                 TEXT,
    failure_reason              TEXT,
    error_code                  TEXT,
    error_message               TEXT,
    captured_at                 TIMESTAMPTZ,
    refunded_at                 TIMESTAMPTZ,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    CHECK (refund_amount <= amount)
);

CREATE INDEX idx_payments_org           ON payments(organization_id, created_at);
CREATE INDEX idx_payments_appointment   ON payments(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_payments_customer      ON payments(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_payments_stripe_pi     ON payments(stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
CREATE INDEX idx_payments_status        ON payments(status, created_at DESC);
CREATE INDEX idx_payments_stripe_acct   ON payments(stripe_account_id, status, created_at DESC) WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_payments_provider      ON payments(provider, provider_payment_id) WHERE provider_payment_id IS NOT NULL;

-- Refunds
CREATE TABLE refunds (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    payment_id          UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    stripe_refund_id    TEXT UNIQUE,
    amount              NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency            currency_code NOT NULL DEFAULT 'USD',
    reason              refund_reason,
    description         TEXT,
    note                TEXT,
    status              TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
    failure_reason      TEXT,
    provider_refund_id  TEXT,
    issued_by           UUID REFERENCES users(id),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_refunds_payment ON refunds(payment_id);
CREATE INDEX idx_refunds_org     ON refunds(organization_id, created_at DESC);
CREATE INDEX idx_refunds_stripe  ON refunds(stripe_refund_id) WHERE stripe_refund_id IS NOT NULL;
CREATE INDEX idx_refunds_status  ON refunds(status);

-- Platform transactions
CREATE TABLE platform_transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    payment_id          UUID REFERENCES payments(id) ON DELETE SET NULL,
    stripe_transfer_id  TEXT UNIQUE,
    stripe_payout_id    TEXT,
    gross_amount        NUMERIC(10,2) NOT NULL CHECK (gross_amount >= 0),
    platform_fee        NUMERIC(10,2) NOT NULL CHECK (platform_fee >= 0),
    stripe_fee          NUMERIC(10,2) DEFAULT 0 CHECK (stripe_fee >= 0),
    net_amount          NUMERIC(10,2) NOT NULL CHECK (net_amount >= 0),
    currency            TEXT DEFAULT 'USD',
    transaction_type    TEXT NOT NULL CHECK (transaction_type IN ('payment', 'refund', 'adjustment', 'payout')),
    status              TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'reversed', 'cancelled')),
    transferred_at      TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_platform_tx_org     ON platform_transactions(organization_id);
CREATE INDEX idx_platform_tx_payment ON platform_transactions(payment_id) WHERE payment_id IS NOT NULL;
CREATE INDEX idx_platform_tx_status  ON platform_transactions(status, created_at DESC);
CREATE INDEX idx_platform_tx_type    ON platform_transactions(transaction_type, status);

-- Invoices
CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    order_id        UUID REFERENCES orders(id),
    customer_id     UUID REFERENCES customers(id),
    invoice_number  TEXT NOT NULL,
    status          invoice_status NOT NULL DEFAULT 'draft',
    due_date        DATE,
    subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) NOT NULL DEFAULT 0,
    currency        currency_code NOT NULL DEFAULT 'USD',
    notes           TEXT,
    pdf_url         TEXT,
    sent_at         TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    voided_at       TIMESTAMPTZ,
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, invoice_number)
);

-- Gift cards
CREATE TABLE gift_cards (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    code                        TEXT NOT NULL,
    initial_balance             NUMERIC(12,2) NOT NULL,
    balance                     NUMERIC(12,2) NOT NULL,
    currency                    currency_code NOT NULL DEFAULT 'USD',
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at                  TIMESTAMPTZ,
    purchased_by_customer_id    UUID REFERENCES customers(id),
    redeemed_by_customer_id     UUID REFERENCES customers(id),
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, code)
);

-- Loyalty points ledger
CREATE TABLE loyalty_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    appointment_id  UUID REFERENCES appointments(id),
    points          INT NOT NULL,
    balance_after   INT NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loyalty_customer ON loyalty_transactions(customer_id, created_at);

-- Business rules (cancellation, no-show policies)
CREATE TABLE business_rules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    rule_type           TEXT NOT NULL CHECK (rule_type IN ('cancellation', 'no_show', 'reschedule', 'deposit')),
    name                TEXT NOT NULL,
    description         TEXT,
    conditions          JSONB NOT NULL DEFAULT '{}'::JSONB,
    actions             JSONB NOT NULL DEFAULT '{}'::JSONB,
    hours_before        INT CHECK (hours_before >= 0),
    refund_type         TEXT CHECK (refund_type IN ('full', 'partial', 'none', 'credit')),
    refund_percentage   NUMERIC(5,2) CHECK (refund_percentage BETWEEN 0 AND 100),
    fee_amount          NUMERIC(10,2) CHECK (fee_amount >= 0),
    is_default          BOOLEAN DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    priority            INT NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_biz_rules_org     ON business_rules(organization_id) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_biz_rules_type    ON business_rules(organization_id, rule_type);
CREATE INDEX idx_biz_rules_default ON business_rules(organization_id, is_default) WHERE is_default;

CREATE TABLE service_business_rules (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id       UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    business_rule_id UUID NOT NULL REFERENCES business_rules(id) ON DELETE CASCADE,
    created_at       TIMESTAMPTZ DEFAULT NOW(),
    updated_at       TIMESTAMPTZ DEFAULT NOW(),
    deleted_at       TIMESTAMPTZ,
    UNIQUE(service_id, business_rule_id)
);

CREATE INDEX idx_svc_biz_rules ON service_business_rules(service_id);

-- Stripe events (idempotency)
CREATE TABLE stripe_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stripe_event_id TEXT NOT NULL UNIQUE,
    event_type      TEXT NOT NULL,
    account_id      TEXT,
    payload         JSONB NOT NULL,
    processed       BOOLEAN DEFAULT FALSE,
    processed_at    TIMESTAMPTZ,
    error_message   TEXT,
    retry_count     INT DEFAULT 0 CHECK (retry_count >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stripe_events_type      ON stripe_events(event_type);
CREATE INDEX idx_stripe_events_processed ON stripe_events(processed, created_at);
CREATE INDEX idx_stripe_events_account   ON stripe_events(account_id) WHERE account_id IS NOT NULL;

-- ============================================================================
-- PACKAGES & MEMBERSHIPS
-- ============================================================================
CREATE TABLE packages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    description         TEXT,
    package_type        package_type NOT NULL,
    total_sessions      INT CHECK (total_sessions > 0),
    valid_days          INT CHECK (valid_days > 0),
    price               NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    currency            currency_code NOT NULL DEFAULT 'USD',
    applicable_services UUID[],
    is_active           BOOLEAN DEFAULT TRUE,
    stripe_product_id   TEXT,
    stripe_price_id     TEXT,
    metadata            JSONB DEFAULT '{}'::JSONB,
    deleted_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CHECK (
        (package_type = 'sessions' AND total_sessions IS NOT NULL) OR
        (package_type IN ('time_based', 'unlimited'))
    )
);

CREATE INDEX idx_packages_org    ON packages(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_packages_active ON packages(organization_id, is_active) WHERE deleted_at IS NULL;

CREATE TABLE package_services (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_id  UUID NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
    service_id  UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    sessions    INT NOT NULL DEFAULT 1,
    UNIQUE(package_id, service_id)
);

CREATE TABLE customer_packages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    package_id          UUID NOT NULL REFERENCES packages(id) ON DELETE RESTRICT,
    payment_id          UUID REFERENCES payments(id) ON DELETE SET NULL,
    status              package_status NOT NULL DEFAULT 'active',
    sessions_total      INT,
    sessions_used       INT DEFAULT 0 CHECK (sessions_used >= 0),
    sessions_remaining  INT GENERATED ALWAYS AS (
        CASE WHEN sessions_total IS NOT NULL THEN sessions_total - sessions_used ELSE NULL END
    ) STORED,
    purchased_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at          TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    notes               TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CHECK (sessions_used <= sessions_total OR sessions_total IS NULL)
);

CREATE INDEX idx_custpkg_customer ON customer_packages(customer_id, status);
CREATE INDEX idx_custpkg_active   ON customer_packages(organization_id, customer_id) WHERE status = 'active';
CREATE INDEX idx_custpkg_expires  ON customer_packages(expires_at) WHERE status = 'active' AND expires_at IS NOT NULL;

CREATE TABLE package_usage (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_package_id     UUID NOT NULL REFERENCES customer_packages(id) ON DELETE CASCADE,
    appointment_id          UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    sessions_consumed       INT NOT NULL DEFAULT 1 CHECK (sessions_consumed > 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(customer_package_id, appointment_id)
);

CREATE INDEX idx_pkg_usage_pkg  ON package_usage(customer_package_id);
CREATE INDEX idx_pkg_usage_appt ON package_usage(appointment_id);

-- Add FK: appointments → customer_packages
ALTER TABLE appointments ADD CONSTRAINT fk_appt_customer_package
    FOREIGN KEY (customer_package_id) REFERENCES customer_packages(id) ON DELETE SET NULL;

-- Memberships (recurring subscriptions to the service)
CREATE TABLE memberships (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    description     TEXT,
    price           NUMERIC(12,2) NOT NULL,
    billing_cycle   billing_cycle NOT NULL DEFAULT 'monthly',
    currency        currency_code NOT NULL DEFAULT 'USD',
    trial_days      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE membership_benefits (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    membership_id       UUID NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
    type                membership_benefit_type NOT NULL,
    service_id          UUID REFERENCES services(id),
    discount_percentage NUMERIC(5,2),
    credits_per_month   INT,
    sessions_per_month  INT,
    description         TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE customer_memberships (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id             UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    membership_id           UUID NOT NULL REFERENCES memberships(id),
    status                  membership_status NOT NULL DEFAULT 'active',
    payment_method_id       UUID REFERENCES payment_methods(id),
    provider_sub_id         TEXT,
    current_period_start    TIMESTAMPTZ,
    current_period_end      TIMESTAMPTZ,
    trial_ends_at           TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_custmem_customer ON customer_memberships(customer_id, status);

-- ============================================================================
-- PRODUCTS (retail items for POS)
-- ============================================================================
CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    sku             TEXT,
    description     TEXT,
    price           NUMERIC(12,2) NOT NULL,
    cost            NUMERIC(12,2),
    currency        currency_code NOT NULL DEFAULT 'USD',
    category        TEXT,
    photo_urls      TEXT[] DEFAULT '{}',
    track_inventory BOOLEAN NOT NULL DEFAULT FALSE,
    stock_qty       INT NOT NULL DEFAULT 0,
    low_stock_threshold INT DEFAULT 5,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, sku)
);

ALTER TABLE order_items ADD CONSTRAINT fk_order_item_product FOREIGN KEY (product_id) REFERENCES products(id);

-- ============================================================================
-- REVIEWS & REPUTATION
-- ============================================================================
CREATE TABLE reviews (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    appointment_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
    customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    staff_id        UUID REFERENCES staff(id) ON DELETE SET NULL,
    service_id      UUID REFERENCES services(id) ON DELETE SET NULL,
    rating          INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title           TEXT,
    comment         TEXT,
    body            TEXT GENERATED ALWAYS AS (comment) STORED,
    status          review_status NOT NULL DEFAULT 'pending',
    is_public       BOOLEAN DEFAULT TRUE,
    is_verified     BOOLEAN DEFAULT FALSE,
    response        TEXT,
    staff_reply     TEXT,
    responded_at    TIMESTAMPTZ,
    staff_reply_at  TIMESTAMPTZ,
    responded_by    UUID REFERENCES staff(id) ON DELETE SET NULL,
    source          TEXT DEFAULT 'platform',
    external_review_id TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_reviews_org     ON reviews(organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_reviews_staff   ON reviews(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_reviews_service ON reviews(service_id) WHERE service_id IS NOT NULL;
CREATE INDEX idx_reviews_rating  ON reviews(organization_id, rating);
CREATE INDEX idx_reviews_public  ON reviews(is_public, created_at DESC) WHERE is_public;

-- Review requests
CREATE TABLE review_requests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    appointment_id  UUID NOT NULL REFERENCES appointments(id),
    customer_id     UUID NOT NULL REFERENCES customers(id),
    channel         channel_type NOT NULL DEFAULT 'email',
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    clicked_at      TIMESTAMPTZ,
    review_id       UUID REFERENCES reviews(id)
);

-- ============================================================================
-- MARKETPLACE & PUBLIC DIRECTORY
-- ============================================================================
CREATE TABLE marketplace_listings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    status          listing_status NOT NULL DEFAULT 'draft',
    tagline         TEXT,
    featured_photo_url TEXT,
    gallery_urls    TEXT[] DEFAULT '{}',
    category_tags   TEXT[] DEFAULT '{}',
    avg_rating      NUMERIC(3,2),
    review_count    INT NOT NULL DEFAULT 0,
    featured        BOOLEAN NOT NULL DEFAULT FALSE,
    featured_until  TIMESTAMPTZ,
    seo_title       TEXT,
    seo_description TEXT,
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id)
);

CREATE INDEX idx_marketplace_status ON marketplace_listings(status) WHERE status = 'published';
CREATE INDEX idx_marketplace_tags   ON marketplace_listings USING GIN(category_tags);
CREATE INDEX idx_marketplace_rating ON marketplace_listings(avg_rating DESC NULLS LAST);

-- ============================================================================
-- REFERRALS
-- ============================================================================
CREATE TABLE referrals (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    referrer_customer_id    UUID NOT NULL REFERENCES customers(id),
    referred_customer_id    UUID REFERENCES customers(id),
    referral_code           TEXT NOT NULL,
    status                  referral_status NOT NULL DEFAULT 'pending',
    reward_type             discount_type DEFAULT 'fixed',
    reward_value            NUMERIC(12,2),
    rewarded_at             TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, referral_code)
);

-- ============================================================================
-- CALENDAR INTEGRATIONS
-- ============================================================================
CREATE TABLE calendar_connections (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id                UUID REFERENCES staff(id),
    provider                calendar_provider NOT NULL,
    external_account_email  TEXT,
    access_token            TEXT,   -- ENCRYPTED
    refresh_token           TEXT,   -- ENCRYPTED
    token_expires_at        TIMESTAMPTZ,
    sync_status             calendar_sync_status NOT NULL DEFAULT 'synced',
    last_synced_at          TIMESTAMPTZ,
    sync_direction          TEXT NOT NULL DEFAULT 'both',
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(staff_id, provider, external_account_email)
);

CREATE TABLE calendar_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id            UUID REFERENCES staff(id),
    connection_id       UUID REFERENCES calendar_connections(id),
    appointment_id      UUID REFERENCES appointments(id),
    external_event_id   TEXT,
    external_calendar_id TEXT,
    title               TEXT,
    starts_at           TIMESTAMPTZ NOT NULL,
    ends_at             TIMESTAMPTZ NOT NULL,
    is_blocker          BOOLEAN NOT NULL DEFAULT FALSE,
    synced_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(connection_id, external_event_id)
);

CREATE INDEX idx_cal_events_staff ON calendar_events(staff_id, starts_at) WHERE is_blocker;

-- ============================================================================
-- INTEGRATIONS (Generic: calendar, social, CRM, etc.)
-- ============================================================================
CREATE TABLE integrations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id            UUID REFERENCES staff(id) ON DELETE SET NULL,
    integration_type    integration_type NOT NULL,
    provider            social_provider,
    provider_name       TEXT NOT NULL,
    external_id         TEXT NOT NULL,
    external_name       TEXT,
    access_token        TEXT,   -- ENCRYPTED
    refresh_token       TEXT,   -- ENCRYPTED
    token_expires_at    TIMESTAMPTZ,
    scope               TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    sync_enabled        BOOLEAN DEFAULT TRUE,
    sync_direction      sync_direction DEFAULT 'bidirectional',
    last_sync_at        TIMESTAMPTZ,
    sync_status         TEXT DEFAULT 'active' CHECK (sync_status IN ('active', 'error', 'paused', 'expired')),
    error_message       TEXT,
    ai_enabled          BOOLEAN DEFAULT FALSE,
    webhook_verified    BOOLEAN DEFAULT FALSE,
    config              JSONB DEFAULT '{}'::JSONB,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, integration_type, provider_name, external_id),
    CONSTRAINT unique_staff_provider UNIQUE (staff_id, integration_type, provider_name)
);

CREATE INDEX idx_integrations_org    ON integrations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_integrations_staff  ON integrations(staff_id) WHERE staff_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_integrations_type   ON integrations(integration_type, provider_name);
CREATE INDEX idx_integrations_active ON integrations(organization_id, is_active, ai_enabled);
CREATE INDEX idx_integrations_sync   ON integrations(sync_enabled, sync_status);

COMMENT ON COLUMN integrations.access_token IS 'ENCRYPTED: pgp_sym_encrypt(token, app.encryption_key)';
COMMENT ON COLUMN integrations.refresh_token IS 'ENCRYPTED: pgp_sym_encrypt(token, app.encryption_key)';

CREATE TABLE integration_sync_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id  UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
    sync_type       TEXT NOT NULL CHECK (sync_type IN ('import', 'export', 'delete', 'update')),
    event_count     INT DEFAULT 0 CHECK (event_count >= 0),
    success_count   INT DEFAULT 0 CHECK (success_count >= 0),
    error_count     INT DEFAULT 0 CHECK (error_count >= 0),
    errors          JSONB,
    started_at      TIMESTAMPTZ NOT NULL,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_sync_logs_integration ON integration_sync_logs(integration_id);
CREATE INDEX idx_sync_logs_started     ON integration_sync_logs(started_at DESC);

-- ============================================================================
-- SOCIAL CHANNEL CONFIGS
-- ============================================================================
CREATE TABLE social_channel_configs (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    integration_id          UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
    channel                 social_provider NOT NULL,
    phone_number_id         TEXT,
    waba_id                 TEXT,
    display_phone_number    TEXT,
    instagram_account_id    TEXT,
    facebook_page_id        TEXT,
    telegram_bot_token      TEXT,   -- ENCRYPTED
    telegram_bot_username   TEXT,
    daily_message_limit     INT DEFAULT 1000 CHECK (daily_message_limit > 0),
    messages_sent_today     INT DEFAULT 0 CHECK (messages_sent_today >= 0),
    last_rate_reset_at      DATE DEFAULT CURRENT_DATE,
    is_verified             BOOLEAN DEFAULT FALSE,
    verify_token            TEXT,
    webhook_url             TEXT,
    config                  JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, channel, integration_id)
);

CREATE INDEX idx_social_cfg_org         ON social_channel_configs(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_social_cfg_integration ON social_channel_configs(integration_id);
CREATE INDEX idx_social_cfg_channel     ON social_channel_configs(organization_id, channel);
COMMENT ON COLUMN social_channel_configs.telegram_bot_token IS 'ENCRYPTED at application layer';

-- Social channels (v3.0 — direct credentials per org/platform)
CREATE TABLE social_channels (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    platform            social_platform NOT NULL,
    external_account_id TEXT NOT NULL,
    account_name        TEXT,
    access_token        TEXT,   -- ENCRYPTED
    token_secret        TEXT,   -- ENCRYPTED (Twitter)
    webhook_secret      TEXT,
    page_id             TEXT,
    phone_number_id     TEXT,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    metadata            JSONB DEFAULT '{}'::JSONB,
    connected_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, platform, external_account_id)
);

CREATE INDEX idx_social_channels_org ON social_channels(organization_id, platform) WHERE is_active;

-- ============================================================================
-- WHATSAPP MESSAGE TEMPLATES (Meta required)
-- ============================================================================
CREATE TABLE whatsapp_message_templates (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    social_config_id    UUID NOT NULL REFERENCES social_channel_configs(id) ON DELETE CASCADE,
    template_name       TEXT NOT NULL,
    display_name        TEXT NOT NULL,
    category            template_category NOT NULL,
    language            TEXT NOT NULL DEFAULT 'en',
    status              template_status DEFAULT 'pending',
    meta_template_id    TEXT,
    rejection_reason    TEXT,
    header_type         TEXT CHECK (header_type IN ('text', 'image', 'video', 'document')),
    header_content      TEXT,
    body_text           TEXT NOT NULL,
    footer_text         TEXT,
    buttons             JSONB DEFAULT '[]'::JSONB,
    variables_schema    JSONB DEFAULT '[]'::JSONB,
    use_case            TEXT CHECK (use_case IN (
        'booking_confirmation', 'booking_reminder', 'booking_cancelled',
        'booking_rescheduled', 'payment_receipt', 'waitlist_available',
        'package_purchase', 'custom'
    )),
    submitted_at        TIMESTAMPTZ,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, template_name, language)
);

CREATE INDEX idx_wa_tmpl_org      ON whatsapp_message_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_wa_tmpl_status   ON whatsapp_message_templates(organization_id, status);
CREATE INDEX idx_wa_tmpl_usecase  ON whatsapp_message_templates(organization_id, use_case, status)
    WHERE status = 'approved' AND deleted_at IS NULL;

-- ============================================================================
-- MESSAGE OPT-OUTS (GDPR / LGPD / TCPA)
-- ============================================================================
CREATE TABLE message_opt_outs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
    channel         social_provider NOT NULL,
    contact_value   TEXT NOT NULL,
    opt_out_type    TEXT NOT NULL CHECK (opt_out_type IN (
        'all', 'marketing', 'reminders', 'ai_messages', 'transactional'
    )),
    opted_out_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    opted_out_via   TEXT CHECK (opted_out_via IN ('stop_reply', 'settings', 'staff', 'api', 'import')),
    opted_in_at     TIMESTAMPTZ,
    is_active       BOOLEAN DEFAULT TRUE,
    notes           TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, channel, contact_value, opt_out_type)
);

CREATE INDEX idx_opt_outs_lookup   ON message_opt_outs(organization_id, channel, contact_value) WHERE is_active;
CREATE INDEX idx_opt_outs_customer ON message_opt_outs(customer_id) WHERE customer_id IS NOT NULL;
COMMENT ON TABLE message_opt_outs IS 'Legal compliance: GDPR, LGPD, TCPA opt-out tracking per channel';

-- ============================================================================
-- VIDEO MEETING CONFIGS
-- ============================================================================
CREATE TABLE video_meeting_configs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id            UUID REFERENCES staff(id) ON DELETE CASCADE,
    provider            video_provider NOT NULL,
    access_token        TEXT,   -- ENCRYPTED
    refresh_token       TEXT,   -- ENCRYPTED
    token_expires_at    TIMESTAMPTZ,
    account_id          TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    is_default          BOOLEAN DEFAULT FALSE,
    config              JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, staff_id, provider)
);

CREATE INDEX idx_video_cfg_org     ON video_meeting_configs(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_video_cfg_staff   ON video_meeting_configs(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_video_cfg_active  ON video_meeting_configs(organization_id, is_active, is_default);

-- ============================================================================
-- AI AGENTS & CONVERSATIONS  ← KEY DIFFERENTIATOR
-- ============================================================================

-- AI Agents (v1.0 style: full config with tools, languages, knowledge)
CREATE TABLE agents (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                    TEXT NOT NULL DEFAULT 'Booking Assistant',
    description             TEXT,
    -- Type & Status (v3.0)
    type                    ai_agent_type NOT NULL DEFAULT 'booking',
    status                  ai_agent_status NOT NULL DEFAULT 'active',
    platform                social_platform,
    -- AI Config
    provider                ai_provider NOT NULL DEFAULT 'anthropic',
    model_name              TEXT NOT NULL DEFAULT 'claude-3-5-haiku-20241022',
    api_key                 TEXT,   -- ENCRYPTED
    temperature             NUMERIC(3,2) DEFAULT 0.7 CHECK (temperature BETWEEN 0 AND 2),
    max_tokens              INT DEFAULT 1000 CHECK (max_tokens > 0),
    -- Prompts & Behavior
    first_message           TEXT,
    greeting_message        TEXT,
    system_prompt           TEXT NOT NULL DEFAULT '',
    fallback_message        TEXT,
    allowed_tool_names      TEXT[] DEFAULT '{}',
    voices                  TEXT[] DEFAULT '{}',
    -- Multi-language
    language                TEXT NOT NULL DEFAULT 'es',
    additional_languages    TEXT[] DEFAULT '{}',
    -- Handoff
    handoff_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    handoff_after_turns     INT DEFAULT 5,
    -- Scope
    allowed_services        UUID[] DEFAULT '{}',
    allowed_locations       UUID[] DEFAULT '{}',
    timezone                TEXT DEFAULT 'UTC',
    -- Flags
    is_active               BOOLEAN DEFAULT TRUE,
    is_default              BOOLEAN DEFAULT FALSE,
    is_configured           BOOLEAN DEFAULT FALSE,
    is_integrated           BOOLEAN DEFAULT FALSE,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_agents_org      ON agents(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_active   ON agents(organization_id, is_active, is_default);
CREATE INDEX idx_agents_language ON agents(organization_id, language) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_agents_tools    ON agents USING GIN(allowed_tool_names);
CREATE INDEX idx_agents_platform ON agents(organization_id, platform) WHERE deleted_at IS NULL;
COMMENT ON COLUMN agents.api_key IS 'ENCRYPTED: pgp_sym_encrypt(api_key, app.encryption_key)';

-- Agent response templates
CREATE TABLE agent_response_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    intent          TEXT NOT NULL,
    language        TEXT DEFAULT 'en',
    template        TEXT NOT NULL,
    variables       JSONB DEFAULT '[]'::JSONB,
    is_active       BOOLEAN DEFAULT TRUE,
    priority        INT DEFAULT 0,
    use_count       INT DEFAULT 0 CHECK (use_count >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_art_org    ON agent_response_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_art_intent ON agent_response_templates(organization_id, intent, is_active);
CREATE INDEX idx_art_lang   ON agent_response_templates(language, is_active);

-- Knowledge base
CREATE TABLE knowledge_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    description         TEXT,
    type                knowledge_source_type NOT NULL DEFAULT 'text',
    language            TEXT NOT NULL DEFAULT 'en',
    raw_content         TEXT,
    source_url          TEXT,
    storage_path        TEXT,
    file_mime_type      TEXT,
    file_size_bytes     BIGINT,
    processing_model    TEXT,
    processing_prompt   TEXT,
    processed_at        TIMESTAMPTZ,
    summary             TEXT,
    key_details         JSONB DEFAULT '[]'::JSONB,
    token_estimate      INT DEFAULT 0 CHECK (token_estimate >= 0),
    status              knowledge_source_status NOT NULL DEFAULT 'uploaded',
    is_active           BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_ks_org    ON knowledge_sources(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_status ON knowledge_sources(organization_id, status, is_active) WHERE deleted_at IS NULL;

CREATE TABLE agent_knowledge_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id            UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    knowledge_source_id UUID NOT NULL REFERENCES knowledge_sources(id) ON DELETE CASCADE,
    priority            INT DEFAULT 0,
    is_active           BOOLEAN DEFAULT TRUE,
    attached_at         TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_agent_ks UNIQUE (agent_id, knowledge_source_id)
);

CREATE INDEX idx_aks_agent ON agent_knowledge_sources(agent_id) WHERE is_active;
CREATE INDEX idx_aks_ks    ON agent_knowledge_sources(knowledge_source_id) WHERE is_active;

-- Conversation flows (state machine definitions)
CREATE TABLE conversation_flows (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    description         TEXT,
    trigger_intent      TEXT NOT NULL,
    trigger_keywords    TEXT[],
    steps               JSONB NOT NULL,
    is_active           BOOLEAN DEFAULT TRUE,
    priority            INT DEFAULT 0,
    execution_count     INT DEFAULT 0 CHECK (execution_count >= 0),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_flows_org     ON conversation_flows(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_flows_trigger ON conversation_flows(organization_id, trigger_intent, is_active);
CREATE INDEX idx_flows_active  ON conversation_flows(is_active, priority);

-- AI conversations
CREATE TABLE conversations (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id                 UUID REFERENCES customers(id) ON DELETE SET NULL,
    integration_id              UUID REFERENCES integrations(id) ON DELETE CASCADE,
    channel_id                  UUID REFERENCES social_channels(id),
    agent_id                    UUID REFERENCES agents(id),
    channel                     social_provider NOT NULL,
    platform                    social_platform,
    external_id                 TEXT NOT NULL,
    external_thread_id          TEXT,
    external_user_id            TEXT,
    external_user_name          TEXT,
    status                      ai_conversation_status DEFAULT 'open',
    ai_enabled                  BOOLEAN DEFAULT TRUE,
    escalated_to_human          BOOLEAN DEFAULT FALSE,
    escalated_at                TIMESTAMPTZ,
    escalation_reason           TEXT,
    assigned_to                 UUID REFERENCES staff(id) ON DELETE SET NULL,
    handed_off_at               TIMESTAMPTZ,
    resolved_at                 TIMESTAMPTZ,
    last_message_at             TIMESTAMPTZ DEFAULT NOW(),
    last_ai_response_at         TIMESTAMPTZ,
    message_count               INT DEFAULT 0 CHECK (message_count >= 0),
    turn_count                  INT NOT NULL DEFAULT 0,
    intent                      TEXT,
    active_booking_session_id   UUID,  -- FK added after ai_booking_sessions
    resulting_appointment_id    UUID REFERENCES appointments(id),
    context                     JSONB DEFAULT '{}'::JSONB,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_conversations_org        ON conversations(organization_id, status, last_message_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_conversations_customer   ON conversations(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_conversations_integration ON conversations(integration_id) WHERE integration_id IS NOT NULL;
CREATE INDEX idx_conversations_status     ON conversations(status, last_message_at DESC);
CREATE INDEX idx_conversations_external   ON conversations(integration_id, external_id);
CREATE INDEX idx_conversations_assigned   ON conversations(assigned_to, status) WHERE assigned_to IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_conversations_escalated  ON conversations(organization_id, escalated_to_human) WHERE escalated_to_human;
CREATE INDEX idx_conversations_context    ON conversations USING GIN(context);
CREATE INDEX idx_conversations_channel    ON conversations(organization_id, channel, created_at DESC);

-- Messages
CREATE TABLE messages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    organization_id     UUID NOT NULL,  -- Denormalized for RLS
    role                ai_message_role,
    sender_type         message_sender_type NOT NULL,
    sender_id           UUID,
    content             TEXT NOT NULL,
    message_type        TEXT DEFAULT 'text' CHECK (message_type IN (
        'text', 'image', 'audio', 'video', 'document',
        'sticker', 'location', 'contact', 'template',
        'button_reply', 'list_reply', 'quick_reply'
    )),
    media_url           TEXT,
    media_urls          TEXT[] DEFAULT '{}',
    media_type          TEXT,
    external_id         TEXT,
    external_message_id TEXT,
    ai_intent           TEXT,
    ai_entities         JSONB,
    ai_confidence       NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    ai_processed_at     TIMESTAMPTZ,
    requires_human      BOOLEAN DEFAULT FALSE,
    function_call       JSONB,
    function_result     JSONB,
    tokens_used         INT,
    latency_ms          INT,
    status              TEXT DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
    error_message       TEXT,
    delivered_at        TIMESTAMPTZ,
    read_at             TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_messages_conv       ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_org        ON messages(organization_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_sender     ON messages(sender_type, sender_id);
CREATE INDEX idx_messages_intent     ON messages(ai_intent) WHERE ai_intent IS NOT NULL;
CREATE INDEX idx_messages_external   ON messages(external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_messages_human      ON messages(conversation_id, requires_human) WHERE requires_human;
CREATE INDEX idx_messages_entities   ON messages USING GIN(ai_entities);
COMMENT ON COLUMN messages.organization_id IS 'Denormalized from conversations for efficient RLS without JOIN';

-- AI Booking Sessions (multi-step booking state machine)
CREATE TABLE ai_booking_sessions (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id             UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    customer_id                 UUID REFERENCES customers(id) ON DELETE SET NULL,
    status                      booking_session_status NOT NULL DEFAULT 'collecting_service',
    current_step                INT DEFAULT 1 CHECK (current_step >= 1),
    selected_service_id         UUID REFERENCES services(id) ON DELETE SET NULL,
    selected_staff_id           UUID REFERENCES staff(id) ON DELETE SET NULL,
    selected_location_id        UUID REFERENCES locations(id) ON DELETE SET NULL,
    selected_start_time         TIMESTAMPTZ,
    selected_end_time           TIMESTAMPTZ,
    selected_timezone           TEXT,
    collected_name              TEXT,
    collected_email             TEXT,
    collected_phone             TEXT,
    custom_fields               JSONB DEFAULT '{}'::JSONB,
    promo_code                  TEXT,
    promo_discount_amount       NUMERIC(10,2),
    slots_offered               JSONB DEFAULT '[]'::JSONB,
    confirmation_sent_at        TIMESTAMPTZ,
    confirmation_expires_at     TIMESTAMPTZ,
    confirmed_at                TIMESTAMPTZ,
    appointment_id              UUID REFERENCES appointments(id) ON DELETE SET NULL,
    ai_confidence               NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    attempt_count               INT DEFAULT 0 CHECK (attempt_count >= 0),
    last_error                  TEXT,
    abandon_reason              TEXT,
    expires_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 minutes',
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_bs_conversation ON ai_booking_sessions(conversation_id);
CREATE INDEX idx_bs_org_status   ON ai_booking_sessions(organization_id, status)
    WHERE status NOT IN ('confirmed', 'abandoned');
CREATE INDEX idx_bs_customer     ON ai_booking_sessions(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_bs_expires      ON ai_booking_sessions(expires_at) WHERE status NOT IN ('confirmed', 'abandoned');
CREATE INDEX idx_bs_appointment  ON ai_booking_sessions(appointment_id) WHERE appointment_id IS NOT NULL;
COMMENT ON TABLE ai_booking_sessions IS 'Multi-step AI booking flow state machine. One active session per conversation.';

-- Add FK: conversations → ai_booking_sessions
ALTER TABLE conversations ADD CONSTRAINT fk_conv_booking_session
    FOREIGN KEY (active_booking_session_id) REFERENCES ai_booking_sessions(id) ON DELETE SET NULL;

-- AI Tool Calls audit log
CREATE TABLE ai_tool_calls (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    message_id      UUID REFERENCES messages(id) ON DELETE SET NULL,
    agent_id        UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    session_id      UUID REFERENCES ai_booking_sessions(id) ON DELETE SET NULL,
    tool_name       TEXT NOT NULL CHECK (tool_name IN (
        'check_availability', 'create_booking', 'cancel_booking',
        'reschedule_booking', 'get_services', 'get_service_details',
        'get_customer_info', 'create_customer', 'send_confirmation',
        'validate_promo_code', 'process_payment', 'check_package_balance',
        'get_booking_details', 'get_staff_list', 'get_locations'
    )),
    input_params    JSONB NOT NULL DEFAULT '{}'::JSONB,
    output_result   JSONB,
    success         BOOLEAN,
    error_message   TEXT,
    duration_ms     INT CHECK (duration_ms >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tool_calls_conv    ON ai_tool_calls(conversation_id, created_at DESC);
CREATE INDEX idx_tool_calls_org     ON ai_tool_calls(organization_id, created_at DESC);
CREATE INDEX idx_tool_calls_tool    ON ai_tool_calls(tool_name, success, created_at DESC);
CREATE INDEX idx_tool_calls_session ON ai_tool_calls(session_id) WHERE session_id IS NOT NULL;
CREATE INDEX idx_tool_calls_failed  ON ai_tool_calls(tool_name, created_at DESC) WHERE success = FALSE;
COMMENT ON TABLE ai_tool_calls IS 'Audit log of every tool/function called by AI agents. Essential for debugging.';

-- AI training data
CREATE TABLE ai_training_data (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id     UUID REFERENCES conversations(id) ON DELETE SET NULL,
    user_input          TEXT NOT NULL,
    ai_response         TEXT NOT NULL,
    intent              TEXT,
    entities            JSONB,
    feedback_rating     INT CHECK (feedback_rating BETWEEN 1 AND 5),
    feedback_comment    TEXT,
    was_corrected       BOOLEAN DEFAULT FALSE,
    corrected_response  TEXT,
    corrected_intent    TEXT,
    was_escalated       BOOLEAN DEFAULT FALSE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_training_org      ON ai_training_data(organization_id);
CREATE INDEX idx_training_intent   ON ai_training_data(intent) WHERE intent IS NOT NULL;
CREATE INDEX idx_training_created  ON ai_training_data(created_at DESC);
CREATE INDEX idx_training_feedback ON ai_training_data(feedback_rating) WHERE feedback_rating IS NOT NULL;

-- AI fallback rules
CREATE TABLE ai_fallback_rules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    condition       TEXT NOT NULL CHECK (condition IN (
        'low_confidence', 'unknown_intent', 'multiple_intents', 'error', 'timeout'
    )),
    threshold       NUMERIC(3,2) CHECK (threshold BETWEEN 0 AND 1),
    action          TEXT NOT NULL CHECK (action IN (
        'escalate', 'use_template', 'request_clarification', 'end_conversation', 'retry'
    )),
    template_message TEXT,
    notify_staff    BOOLEAN DEFAULT TRUE,
    is_active       BOOLEAN DEFAULT TRUE,
    priority        INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_fallback_org       ON ai_fallback_rules(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_fallback_condition ON ai_fallback_rules(condition, is_active);

-- AI agent metrics (daily aggregation)
CREATE TABLE ai_agent_metrics (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    agent_id                UUID NOT NULL REFERENCES agents(id),
    date                    DATE NOT NULL,
    conversations_total     INT NOT NULL DEFAULT 0,
    conversations_converted INT NOT NULL DEFAULT 0,
    conversations_handed_off INT NOT NULL DEFAULT 0,
    messages_sent           INT NOT NULL DEFAULT 0,
    avg_turns_to_convert    NUMERIC(5,2),
    avg_latency_ms          INT,
    tokens_used             INT NOT NULL DEFAULT 0,
    revenue_generated       NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agent_id, date)
);

CREATE INDEX idx_agent_metrics_org ON ai_agent_metrics(organization_id, date);

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================

-- Per-entity notification preferences
CREATE TABLE notification_preferences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    entity_type     TEXT NOT NULL,
    entity_id       UUID NOT NULL,
    event_type      TEXT NOT NULL,
    channel         channel_type NOT NULL,
    timing_type     notification_timing_type NOT NULL DEFAULT 'before',
    timing_minutes  INT NOT NULL DEFAULT 60,
    template_id     UUID,  -- FK added after communication_templates
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, entity_type, entity_id, event_type, channel, timing_minutes)
);

CREATE INDEX idx_notif_pref_org ON notification_preferences(organization_id);

-- Scheduled notifications (pre-appointment reminders)
CREATE TABLE notification_schedules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    channel         TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp', 'push')),
    timing_minutes  INT NOT NULL,
    subject         TEXT,
    message         TEXT NOT NULL,
    scheduled_for   TIMESTAMPTZ NOT NULL,
    sent_at         TIMESTAMPTZ,
    status          TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
    error_message   TEXT,
    attempts        INT DEFAULT 0 CHECK (attempts >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_notif_sched_appt    ON notification_schedules(appointment_id);
CREATE INDEX idx_notif_sched_pending ON notification_schedules(scheduled_for, status) WHERE status = 'pending';
CREATE INDEX idx_notif_sched_status  ON notification_schedules(status, scheduled_for);

-- In-app notifications
CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    type            TEXT NOT NULL CHECK (type IN ('email', 'sms', 'whatsapp', 'push', 'in_app')),
    category        notification_category NOT NULL,
    title           TEXT NOT NULL,
    message         TEXT NOT NULL,
    data            JSONB DEFAULT '{}'::JSONB,
    priority        INT DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    read_at         TIMESTAMPTZ,
    sent_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_notif_user    ON notifications(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_notif_org     ON notifications(organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_notif_unread  ON notifications(user_id, category, created_at DESC) WHERE read_at IS NULL AND deleted_at IS NULL;
CREATE INDEX idx_notif_created ON notifications(user_id, created_at DESC);

-- Communication templates
CREATE TABLE communication_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    type            template_type NOT NULL,
    template_type   TEXT,  -- alias for legacy compat
    channel         channel_type NOT NULL,
    subject         TEXT,
    body_html       TEXT,
    body_text       TEXT,
    body            TEXT,
    message         TEXT,
    variables       JSONB DEFAULT '[]'::JSONB,
    is_active       BOOLEAN DEFAULT TRUE,
    is_default      BOOLEAN DEFAULT FALSE,
    locale          TEXT DEFAULT 'en',
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_comm_tmpl_org     ON communication_templates(organization_id, type) WHERE deleted_at IS NULL;
CREATE INDEX idx_comm_tmpl_default ON communication_templates(organization_id, type, is_default) WHERE is_default;

-- Add FK: notification_preferences → communication_templates
ALTER TABLE notification_preferences ADD CONSTRAINT fk_notif_template
    FOREIGN KEY (template_id) REFERENCES communication_templates(id);

-- Notification delivery log (PARTITIONED)
CREATE TABLE notification_log (
    id              UUID DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    appointment_id  UUID,
    customer_id     UUID,
    template_id     UUID,
    channel         channel_type NOT NULL,
    recipient       TEXT NOT NULL,
    subject         TEXT,
    body            TEXT,
    status          TEXT NOT NULL DEFAULT 'sent',
    provider_message_id TEXT,
    error_message   TEXT,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at    TIMESTAMPTZ,
    opened_at       TIMESTAMPTZ,
    clicked_at      TIMESTAMPTZ,
    PRIMARY KEY (id, sent_at)
) PARTITION BY RANGE (sent_at);

CREATE TABLE notification_log_2025 PARTITION OF notification_log FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE notification_log_2026 PARTITION OF notification_log FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE notification_log_2027 PARTITION OF notification_log FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');
CREATE INDEX idx_notif_log_org  ON notification_log(organization_id, sent_at);
CREATE INDEX idx_notif_log_appt ON notification_log(appointment_id) WHERE appointment_id IS NOT NULL;

-- ============================================================================
-- TAGS
-- ============================================================================
CREATE TABLE tags (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    color           TEXT DEFAULT '#6b7280',
    entity_type     TEXT NOT NULL CHECK (entity_type IN ('customer', 'appointment', 'service', 'conversation', 'staff')),
    description     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(organization_id, name, entity_type)
);

CREATE INDEX idx_tags_org    ON tags(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tags_entity ON tags(organization_id, entity_type);

CREATE TABLE entity_tags (
    entity_type TEXT NOT NULL,
    entity_id   UUID NOT NULL,
    tag_id      UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (entity_type, entity_id, tag_id)
);

CREATE INDEX idx_entity_tags_tag    ON entity_tags(tag_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_entity_tags_entity ON entity_tags(entity_type, entity_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- WEBHOOKS
-- ============================================================================
CREATE TABLE webhooks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    url                 TEXT NOT NULL,
    events              webhook_event[],
    events_text         TEXT[],  -- legacy compat
    secret_hash         TEXT NOT NULL,  -- HMAC-SHA256, never plaintext
    is_active           BOOLEAN DEFAULT TRUE,
    description         TEXT,
    retry_count         INT NOT NULL DEFAULT 3,
    last_triggered_at   TIMESTAMPTZ,
    success_count       INT DEFAULT 0 CHECK (success_count >= 0),
    failure_count       INT DEFAULT 0 CHECK (failure_count >= 0),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_webhooks_org    ON webhooks(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_webhooks_active ON webhooks(is_active);
COMMENT ON COLUMN webhooks.secret_hash IS 'HMAC-SHA256 of the webhook secret. Never store plaintext.';

CREATE TABLE webhook_deliveries (
    id              UUID DEFAULT gen_random_uuid(),
    webhook_id      UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
    event           webhook_event,
    event_type      TEXT,
    payload         JSONB NOT NULL,
    response_code   INT,
    response_status INT,
    response_body   TEXT,
    response_headers JSONB,
    attempts        INT DEFAULT 1 CHECK (attempts > 0),
    max_attempts    INT DEFAULT 3 CHECK (max_attempts > 0),
    next_retry_at   TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    status          TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed', 'retrying')),
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE webhook_deliveries_2025 PARTITION OF webhook_deliveries FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE webhook_deliveries_2026 PARTITION OF webhook_deliveries FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE webhook_deliveries_2027 PARTITION OF webhook_deliveries FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');
CREATE INDEX idx_wh_del_webhook  ON webhook_deliveries(webhook_id, created_at);
CREATE INDEX idx_wh_del_status   ON webhook_deliveries(status, next_retry_at);
CREATE INDEX idx_wh_del_created  ON webhook_deliveries(created_at DESC);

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
-- FEATURE FLAGS
-- ============================================================================
CREATE TABLE feature_flags (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name                TEXT,
    feature_key         TEXT,
    description         TEXT,
    is_enabled          BOOLEAN DEFAULT FALSE,
    rollout_percentage  INT DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
    rules               JSONB DEFAULT '{}'::JSONB,
    config              JSONB DEFAULT '{}'::JSONB,
    enabled_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_ff_enabled ON feature_flags(is_enabled);
CREATE INDEX idx_ff_org     ON feature_flags(organization_id) WHERE organization_id IS NOT NULL;

ALTER TABLE feature_flags
ADD CONSTRAINT feature_flags_name_unique UNIQUE (name);

CREATE TABLE organization_features (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    feature_flag_id UUID NOT NULL REFERENCES feature_flags(id) ON DELETE CASCADE,
    is_enabled      BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(organization_id, feature_flag_id)
);

CREATE INDEX idx_org_features_org ON organization_features(organization_id);

-- ============================================================================
-- ANALYTICS (PARTITIONED)
-- ============================================================================

-- AI booking conversion funnel
CREATE TABLE ai_booking_analytics (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    channel                     social_provider NOT NULL,
    metric_date                 DATE NOT NULL,
    conversations_started       INT DEFAULT 0 CHECK (conversations_started >= 0),
    booking_intents_detected    INT DEFAULT 0 CHECK (booking_intents_detected >= 0),
    sessions_started            INT DEFAULT 0 CHECK (sessions_started >= 0),
    sessions_confirmed          INT DEFAULT 0 CHECK (sessions_confirmed >= 0),
    sessions_abandoned          INT DEFAULT 0 CHECK (sessions_abandoned >= 0),
    sessions_escalated          INT DEFAULT 0 CHECK (sessions_escalated >= 0),
    avg_steps_to_booking        NUMERIC(4,2),
    avg_session_duration_sec    INT,
    avg_ai_confidence           NUMERIC(3,2) CHECK (avg_ai_confidence BETWEEN 0 AND 1),
    total_tool_calls            INT DEFAULT 0 CHECK (total_tool_calls >= 0),
    failed_tool_calls           INT DEFAULT 0 CHECK (failed_tool_calls >= 0),
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, channel, metric_date)
);

CREATE INDEX idx_ai_ba_org     ON ai_booking_analytics(organization_id, metric_date DESC);
CREATE INDEX idx_ai_ba_channel ON ai_booking_analytics(organization_id, channel, metric_date DESC);

-- Daily metrics dashboard
CREATE TABLE daily_metrics (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id                 UUID REFERENCES locations(id),
    staff_id                    UUID REFERENCES staff(id),
    service_id                  UUID REFERENCES services(id),
    metric_date                 DATE NOT NULL,
    total_bookings              INT DEFAULT 0 CHECK (total_bookings >= 0),
    completed_bookings          INT DEFAULT 0 CHECK (completed_bookings >= 0),
    cancelled_bookings          INT DEFAULT 0 CHECK (cancelled_bookings >= 0),
    no_show_bookings            INT DEFAULT 0 CHECK (no_show_bookings >= 0),
    total_revenue               NUMERIC(12,2) DEFAULT 0 CHECK (total_revenue >= 0),
    refunded_amount             NUMERIC(12,2) DEFAULT 0 CHECK (refunded_amount >= 0),
    net_revenue                 NUMERIC(12,2) DEFAULT 0 CHECK (net_revenue >= 0),
    ai_conversations            INT DEFAULT 0 CHECK (ai_conversations >= 0),
    ai_bookings                 INT DEFAULT 0 CHECK (ai_bookings >= 0),
    ai_escalations              INT DEFAULT 0 CHECK (ai_escalations >= 0),
    ai_avg_confidence           NUMERIC(3,2) CHECK (ai_avg_confidence BETWEEN 0 AND 1),
    new_customers               INT DEFAULT 0 CHECK (new_customers >= 0),
    returning_customers         INT DEFAULT 0 CHECK (returning_customers >= 0),
    page_views                  INT DEFAULT 0 CHECK (page_views >= 0),
    booking_page_visits         INT DEFAULT 0 CHECK (booking_page_visits >= 0),
    booking_conversion_rate     NUMERIC(5,2) CHECK (booking_conversion_rate BETWEEN 0 AND 100),
    waitlist_joins              INT NOT NULL DEFAULT 0,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(organization_id, location_id, staff_id, service_id, metric_date)
);

CREATE INDEX idx_daily_org    ON daily_metrics(organization_id);
CREATE INDEX idx_daily_date   ON daily_metrics(metric_date DESC);
CREATE INDEX idx_daily_org_dt ON daily_metrics(organization_id, metric_date DESC);

-- Analytics events (PARTITIONED)
CREATE TABLE analytics_events (
    id              UUID DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    event_type      TEXT NOT NULL,
    event_category  TEXT NOT NULL CHECK (event_category IN ('booking', 'payment', 'engagement', 'ai', 'system', 'social')),
    entity_type     TEXT,
    entity_id       UUID,
    user_id         UUID,
    session_id      TEXT,
    properties      JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_ae_org      ON analytics_events(organization_id, created_at DESC);
CREATE INDEX idx_ae_type     ON analytics_events(event_type, created_at DESC);
CREATE INDEX idx_ae_entity   ON analytics_events(entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_ae_category ON analytics_events(event_category, created_at DESC);

-- Audit logs (PARTITIONED)
CREATE TABLE audit_logs (
    id              UUID DEFAULT gen_random_uuid(),
    organization_id UUID,
    user_id         UUID,
    action          TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'view', 'export', 'login', 'logout')),
    entity_type     TEXT NOT NULL,
    entity_id       UUID NOT NULL,
    changes         JSONB,
    old_data        JSONB,
    new_data        JSONB,
    ip_address      INET,
    user_agent      TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_audit_org    ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_user   ON audit_logs(user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);

-- ============================================================================
-- PERFORMANCE STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS appointments_org_time_stats    ON organization_id, start_time FROM appointments;
CREATE STATISTICS IF NOT EXISTS messages_conv_time_stats       ON conversation_id, created_at FROM messages;
CREATE STATISTICS IF NOT EXISTS payments_org_status_stats      ON organization_id, status FROM payments;
CREATE STATISTICS IF NOT EXISTS bookings_session_org_stats     ON organization_id, status FROM ai_booking_sessions;
CREATE STATISTICS IF NOT EXISTS service_locations_stats        ON service_id, location_id FROM service_locations;
CREATE STATISTICS IF NOT EXISTS staff_locations_stats          ON staff_id, location_id FROM staff_locations;
CREATE STATISTICS IF NOT EXISTS ai_conv_agent_status           ON agent_id, status FROM conversations;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- updated_at helper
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

-- Record failed login + lockout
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

-- Reset failed login count on successful auth
CREATE OR REPLACE FUNCTION reset_failed_login_count(p_user_id UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    UPDATE users SET failed_login_count = 0, locked_until = NULL, last_failed_login_at = NULL,
        last_login_at = NOW(), login_count = COALESCE(login_count, 0) + 1, updated_at = NOW()
    WHERE id = p_user_id;
END; $$;

-- Token reuse detection (OAuth 2.1)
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

-- Customer stats trigger function
CREATE OR REPLACE FUNCTION update_customer_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
        UPDATE customers SET
            total_bookings = total_bookings +
                CASE WHEN NEW.status = 'completed' THEN 1 WHEN OLD.status = 'completed' THEN -1 ELSE 0 END,
            appointment_count = appointment_count +
                CASE WHEN NEW.status = 'completed' THEN 1 WHEN OLD.status = 'completed' THEN -1 ELSE 0 END,
            total_no_shows = total_no_shows +
                CASE WHEN NEW.status = 'no_show' THEN 1 WHEN OLD.status = 'no_show' THEN -1 ELSE 0 END,
            no_show_count = no_show_count +
                CASE WHEN NEW.status = 'no_show' THEN 1 WHEN OLD.status = 'no_show' THEN -1 ELSE 0 END,
            total_cancellations = total_cancellations +
                CASE WHEN NEW.status = 'cancelled' THEN 1 WHEN OLD.status = 'cancelled' THEN -1 ELSE 0 END,
            last_booking_at = CASE
                WHEN NEW.status NOT IN ('cancelled', 'no_show') THEN NEW.created_at
                ELSE last_booking_at END,
            last_visit_at = CASE WHEN NEW.status = 'completed' THEN NEW.end_time ELSE last_visit_at END,
            segment = CASE
                WHEN total_bookings + CASE WHEN NEW.status = 'completed' THEN 1 ELSE 0 END >= 10 THEN 'vip'::customer_segment
                WHEN total_bookings + CASE WHEN NEW.status = 'completed' THEN 1 ELSE 0 END >= 2 THEN 'returning'::customer_segment
                ELSE segment END,
            updated_at = NOW()
        WHERE id = NEW.customer_id;
    ELSIF TG_OP = 'INSERT' THEN
        UPDATE customers SET
            last_booking_at = GREATEST(last_booking_at, NEW.created_at), updated_at = NOW()
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END; $$;

-- Customer total spent
CREATE OR REPLACE FUNCTION update_customer_total_spent()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status))
        AND NEW.customer_id IS NOT NULL THEN
        UPDATE customers SET
            total_spent = (
                SELECT COALESCE(SUM(p.amount), 0) FROM payments p
                WHERE p.customer_id = NEW.customer_id
                  AND p.status IN ('succeeded', 'captured') AND p.deleted_at IS NULL
            ), updated_at = NOW()
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END; $$;

-- Conversation stats
CREATE OR REPLACE FUNCTION update_conversation_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE conversations SET
        message_count = message_count + 1,
        turn_count = turn_count + CASE WHEN NEW.sender_type IN ('user', 'customer') THEN 1 ELSE 0 END,
        last_message_at = NEW.created_at,
        last_ai_response_at = CASE WHEN NEW.sender_type = 'ai_agent' THEN NEW.created_at ELSE last_ai_response_at END,
        updated_at = NOW()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END; $$;

-- Usage metrics
CREATE OR REPLACE FUNCTION update_usage_metrics()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_period_start DATE; v_period_end DATE;
BEGIN
    v_period_start := DATE_TRUNC('month', NEW.created_at)::DATE;
    v_period_end   := (DATE_TRUNC('month', NEW.created_at) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    INSERT INTO usage_metrics(organization_id, metric_key, period_start, period_end, value)
    VALUES(NEW.organization_id, 'bookings_per_month', v_period_start, v_period_end, 1)
    ON CONFLICT(organization_id, metric_key, period_start)
    DO UPDATE SET value = usage_metrics.value + 1, updated_at = NOW();
    RETURN NEW;
END; $$;

-- Plan limits enforcement
CREATE OR REPLACE FUNCTION check_plan_limits()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_plan_id UUID; v_limit INT; v_current_usage INT; v_is_hard_limit BOOLEAN;
BEGIN
    SELECT s.plan_id INTO v_plan_id FROM subscriptions s
    WHERE s.organization_id = NEW.organization_id AND s.status IN ('active', 'trialing')
      AND s.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 1;

    IF v_plan_id IS NULL THEN RETURN NEW; END IF; -- allow free tier

    SELECT int_value, is_hard_limit INTO v_limit, v_is_hard_limit
    FROM plan_features WHERE plan_id = v_plan_id AND feature_key = 'bookings_per_month' AND value_type = 'int';

    IF v_limit IS NOT NULL AND v_is_hard_limit THEN
        SELECT COALESCE(value, 0) INTO v_current_usage FROM usage_metrics
        WHERE organization_id = NEW.organization_id AND metric_key = 'bookings_per_month'
          AND period_start = DATE_TRUNC('month', NOW())::DATE FOR UPDATE;
        IF v_current_usage >= v_limit THEN
            RAISE EXCEPTION 'Monthly booking limit (%) reached for current plan', v_limit;
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Appointment conflict check
CREATE OR REPLACE FUNCTION check_appointment_conflicts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_conflict_count INT;
BEGIN
    IF NEW.staff_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_conflict_count FROM appointments
        WHERE staff_id = NEW.staff_id AND id != NEW.id AND deleted_at IS NULL
          AND status NOT IN ('cancelled', 'no_show')
          AND (NEW.start_time AT TIME ZONE 'UTC', NEW.end_time AT TIME ZONE 'UTC')
              OVERLAPS (start_time AT TIME ZONE 'UTC', end_time AT TIME ZONE 'UTC');
        IF v_conflict_count > 0 THEN
            RAISE EXCEPTION 'SLOT_CONFLICT: Staff % has a conflicting appointment', NEW.staff_id;
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Appointment history logging
CREATE OR REPLACE FUNCTION log_appointment_history()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_action TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO appointment_history(appointment_id, organization_id, action, metadata)
        VALUES(NEW.id, NEW.organization_id, 'created',
            jsonb_build_object('initial_status', NEW.status, 'source', NEW.source));
        RETURN NEW;
    END IF;
    IF OLD.status != NEW.status THEN
        v_action := CASE NEW.status
            WHEN 'confirmed' THEN 'confirmed' WHEN 'cancelled' THEN 'cancelled'
            WHEN 'completed' THEN 'completed' WHEN 'no_show' THEN 'no_show'
            WHEN 'rescheduled' THEN 'rescheduled' ELSE 'updated' END;
    ELSIF OLD.start_time != NEW.start_time OR OLD.end_time != NEW.end_time
          OR OLD.staff_id IS DISTINCT FROM NEW.staff_id THEN
        v_action := 'rescheduled';
    ELSE v_action := 'updated'; END IF;
    INSERT INTO appointment_history(appointment_id, organization_id, action,
        previous_start_time, previous_end_time, previous_staff_id, metadata)
    VALUES(NEW.id, NEW.organization_id, v_action, OLD.start_time, OLD.end_time, OLD.staff_id,
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status));
    RETURN NEW;
END; $$;

-- Group capacity check
CREATE OR REPLACE FUNCTION check_group_capacity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_max INT; v_current INT; v_waitlist BOOLEAN;
BEGIN
    SELECT max_attendees, current_attendees, allow_waitlist INTO v_max, v_current, v_waitlist
    FROM group_appointments WHERE appointment_id = NEW.appointment_id FOR UPDATE;
    IF NOT FOUND THEN RETURN NEW; END IF;
    IF v_current >= v_max AND NOT v_waitlist THEN
        RAISE EXCEPTION 'Group appointment is full (% / %)', v_current, v_max;
    END IF;
    UPDATE group_appointments SET current_attendees = current_attendees + 1, updated_at = NOW()
    WHERE appointment_id = NEW.appointment_id;
    RETURN NEW;
END; $$;

-- Waitlist auto-notify on cancellation
CREATE OR REPLACE FUNCTION notify_waitlist()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_next RECORD;
BEGIN
    IF OLD.status IN ('scheduled', 'confirmed') AND NEW.status = 'cancelled' THEN
        SELECT w.* INTO v_next FROM waitlist_entries w
        WHERE w.service_id = NEW.service_id AND w.notified = FALSE
          AND w.expires_at > NOW() AND w.deleted_at IS NULL
          AND (w.preferred_date IS NULL OR w.preferred_date = NEW.start_time::DATE)
        ORDER BY w.priority DESC, w.created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
        IF FOUND THEN
            UPDATE waitlist_entries SET notified = TRUE, notified_at = NOW(), updated_at = NOW()
            WHERE id = v_next.id;
            INSERT INTO notifications(user_id, organization_id, type, category, title, message, data)
            SELECT c.user_id, NEW.organization_id, 'email', 'booking',
                'Slot Available!',
                'A slot has opened up for ' || s.name || ' on ' || NEW.start_time::DATE,
                jsonb_build_object('waitlist_entry_id', v_next.id, 'service_id', NEW.service_id)
            FROM customers c JOIN services s ON s.id = NEW.service_id AND s.deleted_at IS NULL
            WHERE c.id = v_next.customer_id AND c.user_id IS NOT NULL;
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Subscription state validation
CREATE OR REPLACE FUNCTION validate_subscription_transition()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'canceled' AND NEW.status IN ('active', 'trialing') THEN
            RAISE EXCEPTION 'Cannot reactivate a canceled subscription';
        END IF;
        IF NEW.period_end <= NEW.period_start THEN
            RAISE EXCEPTION 'Invalid subscription period: end must be after start';
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Default availability on staff create
CREATE OR REPLACE FUNCTION create_default_availabilities()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO availabilities(staff_id, day_of_week, start_time, end_time, is_available)
    SELECT NEW.id, d, '09:00'::TIME, '17:00'::TIME, d NOT IN (0, 6) FROM generate_series(0, 6) AS d;
    RETURN NEW;
END; $$;

-- Promo code validation (atomic)
CREATE OR REPLACE FUNCTION validate_promo_code(p_org_id UUID, p_code TEXT, p_service_id UUID, p_amount NUMERIC)
RETURNS TABLE(is_valid BOOLEAN, discount_amount NUMERIC, final_amount NUMERIC, promo_code_id UUID, error_message TEXT)
LANGUAGE plpgsql AS $$
DECLARE v_promo RECORD; v_discount NUMERIC;
BEGIN
    SELECT * INTO v_promo FROM promo_codes
    WHERE organization_id = p_org_id AND code = p_code AND is_active AND deleted_at IS NULL
      AND NOW() BETWEEN valid_from AND valid_until
      AND (max_uses IS NULL OR used_count < max_uses)
      AND p_amount >= min_purchase_amount
      AND (applicable_services IS NULL OR p_service_id = ANY(applicable_services))
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 0::NUMERIC, p_amount, NULL::UUID, 'Invalid or expired promo code'::TEXT;
        RETURN;
    END IF;
    CASE v_promo.discount_type
        WHEN 'percentage' THEN v_discount := ROUND(p_amount * (v_promo.discount_value / 100), 2);
        WHEN 'fixed' THEN v_discount := LEAST(v_promo.discount_value, p_amount);
        WHEN 'free' THEN v_discount := p_amount;
    END CASE;
    UPDATE promo_codes SET used_count = used_count + 1, updated_at = NOW() WHERE id = v_promo.id;
    RETURN QUERY SELECT TRUE, v_discount, GREATEST(p_amount - v_discount, 0::NUMERIC), v_promo.id, NULL::TEXT;
END; $$;

-- Round-robin staff assignment
CREATE OR REPLACE FUNCTION assign_staff_round_robin(p_pool_id UUID, p_start TIMESTAMPTZ, p_end TIMESTAMPTZ)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE v_next_id UUID; v_last_order INT;
BEGIN
    SELECT s.rotation_order INTO v_last_order FROM staff_assignment_state sas
    JOIN staff s ON sas.last_assigned_staff_id = s.id WHERE sas.pool_id = p_pool_id;

    SELECT s.id INTO v_next_id FROM staff_pool_members spm
    JOIN staff s ON spm.staff_id = s.id
    WHERE spm.pool_id = p_pool_id AND s.is_active AND s.accepts_bookings
      AND spm.deleted_at IS NULL AND s.deleted_at IS NULL
      AND s.rotation_order > COALESCE(v_last_order, 0)
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.staff_id = s.id AND a.deleted_at IS NULL
          AND a.status NOT IN ('cancelled', 'no_show')
          AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end))
    ORDER BY s.rotation_order LIMIT 1;

    IF v_next_id IS NULL THEN
        SELECT s.id INTO v_next_id FROM staff_pool_members spm
        JOIN staff s ON spm.staff_id = s.id
        WHERE spm.pool_id = p_pool_id AND s.is_active AND s.accepts_bookings
          AND spm.deleted_at IS NULL AND s.deleted_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.staff_id = s.id AND a.deleted_at IS NULL
              AND a.status NOT IN ('cancelled', 'no_show')
              AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end))
        ORDER BY s.rotation_order LIMIT 1;
    END IF;

    IF v_next_id IS NOT NULL THEN
        INSERT INTO staff_assignment_state(pool_id, last_assigned_staff_id)
        VALUES(p_pool_id, v_next_id)
        ON CONFLICT(pool_id) DO UPDATE SET
            last_assigned_staff_id = v_next_id, last_assigned_at = NOW(), updated_at = NOW();
    END IF;
    RETURN v_next_id;
END; $$;

-- Rate limiting
CREATE OR REPLACE FUNCTION check_rate_limit(p_org_id UUID, p_identifier TEXT, p_endpoint TEXT,
    p_max_requests INT, p_window_minutes INT) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE v_count INT; v_window_start TIMESTAMPTZ;
BEGIN
    v_window_start := NOW() - (p_window_minutes || ' minutes')::INTERVAL;
    DELETE FROM rate_limits WHERE window_end < v_window_start;
    SELECT COALESCE(SUM(request_count), 0) INTO v_count FROM rate_limits
    WHERE organization_id = p_org_id AND identifier = p_identifier
      AND endpoint = p_endpoint AND window_start >= v_window_start;
    IF v_count >= p_max_requests THEN RETURN FALSE; END IF;
    INSERT INTO rate_limits(organization_id, identifier, endpoint, request_count, window_start, window_end)
    VALUES(p_org_id, p_identifier, p_endpoint, 1, NOW(), NOW() + (p_window_minutes || ' minutes')::INTERVAL)
    ON CONFLICT(organization_id, identifier, endpoint, window_start)
    DO UPDATE SET request_count = rate_limits.request_count + 1, updated_at = NOW();
    RETURN TRUE;
END; $$;

-- Refund total validation
CREATE OR REPLACE FUNCTION check_refund_total()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_total_refunded NUMERIC; v_payment_amount NUMERIC;
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total_refunded FROM refunds
    WHERE payment_id = NEW.payment_id AND status = 'succeeded' AND id != COALESCE(NEW.id, gen_random_uuid());
    SELECT amount INTO v_payment_amount FROM payments WHERE id = NEW.payment_id;
    IF v_total_refunded + NEW.amount > v_payment_amount THEN
        RAISE EXCEPTION 'Total refunds (%) would exceed payment amount (%)',
            v_total_refunded + NEW.amount, v_payment_amount;
    END IF;
    RETURN NEW;
END; $$;

-- Package balance validation
CREATE OR REPLACE FUNCTION check_package_balance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_pkg RECORD;
BEGIN
    SELECT cp.*, p.package_type INTO v_pkg FROM customer_packages cp
    JOIN packages p ON cp.package_id = p.id WHERE cp.id = NEW.customer_package_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer package not found'; END IF;
    IF v_pkg.status != 'active' THEN
        RAISE EXCEPTION 'Package is not active (status: %)', v_pkg.status;
    END IF;
    IF v_pkg.expires_at IS NOT NULL AND v_pkg.expires_at < NOW() THEN
        UPDATE customer_packages SET status = 'expired', updated_at = NOW() WHERE id = NEW.customer_package_id;
        RAISE EXCEPTION 'Package has expired';
    END IF;
    IF v_pkg.package_type = 'sessions' AND v_pkg.sessions_remaining <= 0 THEN
        RAISE EXCEPTION 'No sessions remaining in package';
    END IF;
    UPDATE customer_packages SET sessions_used = sessions_used + NEW.sessions_consumed,
        status = CASE WHEN v_pkg.package_type = 'sessions'
            AND (sessions_used + NEW.sessions_consumed) >= sessions_total THEN 'completed'::package_status
            ELSE status END, updated_at = NOW()
    WHERE id = NEW.customer_package_id;
    RETURN NEW;
END; $$;

-- Loyalty points accrual
CREATE OR REPLACE FUNCTION accrue_loyalty_points()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_points INT; v_balance INT;
BEGIN
    IF NEW.status IN ('captured', 'succeeded') AND OLD.status NOT IN ('captured', 'succeeded')
        AND NEW.customer_id IS NOT NULL THEN
        v_points := FLOOR(NEW.amount)::INT;
        UPDATE customers SET loyalty_points = loyalty_points + v_points
        WHERE id = NEW.customer_id RETURNING loyalty_points INTO v_balance;
        INSERT INTO loyalty_transactions(organization_id, customer_id, appointment_id, points, balance_after, description)
        VALUES(NEW.organization_id, NEW.customer_id, NEW.appointment_id, v_points, v_balance, 'Payment captured');
    END IF;
    RETURN NEW;
END; $$;

-- Marketplace rating refresh
CREATE OR REPLACE FUNCTION refresh_marketplace_rating()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE marketplace_listings SET
        avg_rating   = (SELECT AVG(rating) FROM reviews WHERE organization_id = NEW.organization_id AND status = 'approved'),
        review_count = (SELECT COUNT(*) FROM reviews WHERE organization_id = NEW.organization_id AND status = 'approved'),
        updated_at   = NOW()
    WHERE organization_id = NEW.organization_id;
    RETURN NEW;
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

-- Auto-finalize expired polls
CREATE OR REPLACE FUNCTION auto_finalize_expired_polls() RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    UPDATE meeting_polls SET status = 'expired', updated_at = NOW()
    WHERE status = 'active' AND deadline < NOW() AND deleted_at IS NULL;
END; $$;

-- Poll winner
CREATE OR REPLACE FUNCTION get_poll_winner(p_poll_id UUID)
RETURNS TABLE(option_id UUID, start_time TIMESTAMPTZ, end_time TIMESTAMPTZ, vote_count BIGINT)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT mpo.id, mpo.start_time, mpo.end_time, COUNT(mpv.id) AS votes
    FROM meeting_poll_options mpo
    LEFT JOIN meeting_poll_votes mpv ON mpo.id = mpv.option_id AND mpv.deleted_at IS NULL
    WHERE mpo.poll_id = p_poll_id AND mpo.deleted_at IS NULL
    GROUP BY mpo.id, mpo.start_time, mpo.end_time
    ORDER BY votes DESC, mpo.start_time LIMIT 1;
END; $$;

-- Maintenance functions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions() RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
    WITH d AS (DELETE FROM sessions WHERE access_token_expires_at < NOW() - INTERVAL '7 days' RETURNING id)
    SELECT COUNT(*) INTO n FROM d; RETURN n;
END; $$;

CREATE OR REPLACE FUNCTION cleanup_expired_verifications() RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
    WITH d AS (DELETE FROM verifications WHERE expires_at < NOW() - INTERVAL '5 minutes' AND verified_at IS NULL RETURNING id)
    SELECT COUNT(*) INTO n FROM d; RETURN n;
END; $$;

CREATE OR REPLACE FUNCTION cleanup_expired_booking_sessions() RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
    WITH u AS (UPDATE ai_booking_sessions SET status = 'abandoned', abandon_reason = 'session_expired', updated_at = NOW()
        WHERE expires_at < NOW() AND status NOT IN ('confirmed', 'abandoned') RETURNING id)
    SELECT COUNT(*) INTO n FROM u; RETURN n;
END; $$;

CREATE OR REPLACE FUNCTION archive_old_conversations() RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
    WITH u AS (UPDATE conversations SET status = 'archived', updated_at = NOW()
        WHERE status = 'active' AND last_message_at < NOW() - INTERVAL '90 days' RETURNING id)
    SELECT COUNT(*) INTO n FROM u; RETURN n;
END; $$;

CREATE OR REPLACE FUNCTION cleanup_expired_waitlist() RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
    WITH u AS (UPDATE waitlist_entries SET deleted_at = NOW()
        WHERE expires_at < NOW() AND notified = FALSE AND deleted_at IS NULL RETURNING id)
    SELECT COUNT(*) INTO n FROM u; RETURN n;
END; $$;

-- Full cleanup of soft-deleted rows > 90 days
CREATE OR REPLACE FUNCTION cleanup_everything() RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE r RECORD; total BIGINT := 0; grand_total BIGINT := 0;
BEGIN
    FOR r IN (SELECT DISTINCT t.tablename FROM pg_tables t
        JOIN information_schema.columns c ON c.table_name = t.tablename AND c.table_schema = t.schemaname
        WHERE t.schemaname = 'public' AND c.column_name = 'deleted_at'
          AND t.tablename NOT IN ('analytics_events', 'audit_logs', 'notification_log', 'webhook_deliveries'))
    LOOP
        EXECUTE format('WITH d AS (DELETE FROM %I WHERE deleted_at IS NOT NULL AND deleted_at < NOW() - INTERVAL ''90 days'' RETURNING id) SELECT COUNT(*) FROM d', r.tablename) INTO total;
        grand_total := grand_total + total;
    END LOOP;
    RETURN format('Cleanup completed: %s rows permanently removed (soft-deleted > 90 days)', grand_total);
END; $$;

-- Monthly partition creation
CREATE OR REPLACE FUNCTION create_monthly_partitions() RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE sd DATE; ed DATE; pn TEXT;
BEGIN
    FOR i IN 0..2 LOOP
        sd := DATE_TRUNC('month', NOW() + (i || ' months')::INTERVAL)::DATE;
        ed := (sd + INTERVAL '1 month')::DATE;
        pn := 'analytics_events_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format('CREATE TABLE %I PARTITION OF analytics_events FOR VALUES FROM (%L) TO (%L)', pn, sd, ed);
        END IF;
        pn := 'audit_logs_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format('CREATE TABLE %I PARTITION OF audit_logs FOR VALUES FROM (%L) TO (%L)', pn, sd, ed);
        END IF;
        pn := 'notification_log_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format('CREATE TABLE %I PARTITION OF notification_log FOR VALUES FROM (%L) TO (%L)', pn, sd, ed);
        END IF;
        pn := 'webhook_deliveries_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format('CREATE TABLE %I PARTITION OF webhook_deliveries FOR VALUES FROM (%L) TO (%L)', pn, sd, ed);
        END IF;
    END LOOP;
    RETURN 'Monthly partitions created successfully';
END; $$;

-- Health check
CREATE OR REPLACE FUNCTION health_check()
RETURNS TABLE(check_name TEXT, status TEXT, details TEXT)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY SELECT 'connections'::TEXT,
        CASE WHEN count(*) < 80 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        count(*)::TEXT || ' active connections'
    FROM pg_stat_activity;
    RETURN QUERY SELECT 'table_bloat'::TEXT,
        CASE WHEN COUNT(*) = 0 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        COUNT(*)::TEXT || ' tables with >20% dead tuples'
    FROM pg_stat_user_tables WHERE n_dead_tup > 1000
      AND ROUND(n_dead_tup * 100.0 / NULLIF(n_live_tup + n_dead_tup, 0), 2) > 20;
    RETURN QUERY SELECT 'long_queries'::TEXT,
        CASE WHEN COUNT(*) = 0 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        COUNT(*)::TEXT || ' queries running > 5 minutes'
    FROM pg_stat_activity WHERE state = 'active' AND NOW() - query_start > INTERVAL '5 minutes';
    RETURN QUERY SELECT 'abandoned_booking_sessions'::TEXT,
        CASE WHEN COUNT(*) < 100 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        COUNT(*)::TEXT || ' expired booking sessions pending cleanup'
    FROM ai_booking_sessions WHERE expires_at < NOW() AND status NOT IN ('confirmed', 'abandoned');
    RETURN QUERY SELECT 'opt_out_compliance'::TEXT,
        CASE WHEN COUNT(*) > 0 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        COUNT(*)::TEXT || ' opt-out records (GDPR/TCPA/LGPD)'
    FROM message_opt_outs WHERE is_active;
END; $$;

-- Helper: get user's organizations (for RLS)
CREATE OR REPLACE FUNCTION get_user_organizations(user_uuid UUID)
RETURNS TABLE(organization_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
    RETURN QUERY SELECT m.organization_id FROM members m
    WHERE m.user_id = user_uuid AND m.deleted_at IS NULL;
END; $$;

-- Helper: current user UUID from session context
CREATE OR REPLACE FUNCTION current_user_id() RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', TRUE), '')::UUID;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END; $$;

-- Confirmation code generator
CREATE OR REPLACE FUNCTION generate_confirmation_code()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.confirmation_code IS NULL THEN
        NEW.confirmation_code := UPPER(SUBSTRING(MD5(NEW.id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    END IF;
    RETURN NEW;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Security triggers
CREATE TRIGGER users_security_events_trigger
    AFTER UPDATE ON users FOR EACH ROW EXECUTE FUNCTION log_user_security_events();

CREATE TRIGGER accounts_security_events_trigger
    AFTER UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION log_account_security_events();

-- Auto updated_at for all mutable tables
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN
        SELECT DISTINCT c.table_name FROM information_schema.columns c
        JOIN pg_tables pt ON pt.tablename = c.table_name AND pt.schemaname = 'public'
        WHERE c.column_name = 'updated_at' AND c.table_schema = 'public'
          AND c.table_name NOT IN (
              'stripe_events', 'analytics_events', 'audit_logs', 'notification_log',
              'webhook_deliveries', 'ai_tool_calls', 'appointment_history',
              'package_usage', 'client_portal_tokens', 'login_attempts', 'security_events',
              'loyalty_transactions', 'class_registrations'
          )
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
            CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        ', t, t, t, t);
    END LOOP;
END $$;

-- Appointment lifecycle
CREATE TRIGGER trg_appt_confirmation_code
    BEFORE INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION generate_confirmation_code();

CREATE TRIGGER trg_appt_customer_stats
    AFTER INSERT OR UPDATE OF status ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_customer_stats();

CREATE TRIGGER trg_appt_total_spent
    AFTER INSERT OR UPDATE OF status ON payments
    FOR EACH ROW EXECUTE FUNCTION update_customer_total_spent();

CREATE TRIGGER trg_appt_usage_metrics
    AFTER INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION update_usage_metrics();

CREATE TRIGGER trg_appt_plan_limits
    BEFORE INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION check_plan_limits();

CREATE TRIGGER trg_appt_conflict
    BEFORE INSERT OR UPDATE OF start_time, end_time, staff_id ON appointments
    FOR EACH ROW EXECUTE FUNCTION check_appointment_conflicts();

CREATE TRIGGER trg_appt_history
    AFTER INSERT OR UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION log_appointment_history();

CREATE TRIGGER trg_group_capacity
    BEFORE INSERT ON appointment_attendees FOR EACH ROW EXECUTE FUNCTION check_group_capacity();

CREATE TRIGGER trg_waitlist_notify
    AFTER UPDATE OF status ON appointments FOR EACH ROW EXECUTE FUNCTION notify_waitlist();

CREATE TRIGGER trg_subscription_validate
    BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION validate_subscription_transition();

CREATE TRIGGER trg_staff_default_availability
    AFTER INSERT ON staff FOR EACH ROW EXECUTE FUNCTION create_default_availabilities();

CREATE TRIGGER trg_refund_total
    BEFORE INSERT OR UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION check_refund_total();

CREATE TRIGGER trg_package_balance
    BEFORE INSERT ON package_usage FOR EACH ROW EXECUTE FUNCTION check_package_balance();

CREATE TRIGGER trg_payment_loyalty
    AFTER UPDATE OF status ON payments
    FOR EACH ROW WHEN (NEW.status IN ('captured', 'succeeded') AND OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION accrue_loyalty_points();

CREATE TRIGGER trg_conversation_stats
    AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION update_conversation_stats();

CREATE TRIGGER trg_review_marketplace
    AFTER INSERT OR UPDATE OF status ON reviews FOR EACH ROW EXECUTE FUNCTION refresh_marketplace_rating();

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Security dashboard
CREATE OR REPLACE VIEW v_security_dashboard AS
SELECT DATE(created_at) AS event_date, event_type,
    COUNT(*) AS event_count, AVG(risk_score) AS avg_risk_score,
    COUNT(DISTINCT user_id) AS unique_users, COUNT(DISTINCT ip_address) AS unique_ips
FROM security_events WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY DATE(created_at), event_type ORDER BY event_date DESC, event_count DESC;

-- Compromised token families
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

-- High-risk activities
CREATE OR REPLACE VIEW v_high_risk_activities AS
SELECT se.user_id, u.email, se.event_type, se.ip_address,
    se.device_fingerprint, se.risk_score, se.created_at, se.metadata
FROM security_events se JOIN users u ON se.user_id = u.id
WHERE se.risk_score >= 70 AND se.created_at > NOW() - INTERVAL '7 days'
ORDER BY se.risk_score DESC, se.created_at DESC;

-- Available slots (multi-location)
CREATE OR REPLACE VIEW v_available_slots AS
SELECT s.id AS staff_id, s.display_name AS staff_name, s.organization_id,
    s.primary_location_id, sl.location_id,
    a.day_of_week, a.start_time, a.end_time, a.is_available
FROM staff s
INNER JOIN availabilities a ON s.id = a.staff_id AND a.deleted_at IS NULL AND a.is_available
LEFT JOIN staff_locations sl ON sl.staff_id = s.id
WHERE s.is_active AND s.accepts_bookings AND s.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM availability_exceptions ae
      WHERE ae.staff_id = s.id AND ae.date = CURRENT_DATE AND ae.is_available = FALSE AND ae.deleted_at IS NULL
  );

-- Upcoming appointments
CREATE OR REPLACE VIEW v_upcoming_appointments AS
SELECT a.id, a.organization_id, a.title, a.start_time, a.end_time, a.status, a.source,
    a.total_amount, a.payment_status, a.confirmation_code, a.location_type, a.meeting_url,
    c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone,
    s.display_name AS staff_name, s.avatar AS staff_avatar,
    svc.name AS service_name, svc.duration AS service_duration,
    sc.name AS category_name,
    l.name AS location_name, l.type
FROM appointments a
INNER JOIN customers c ON a.customer_id = c.id
LEFT JOIN staff s ON a.staff_id = s.id
INNER JOIN services svc ON a.service_id = svc.id
LEFT JOIN service_categories sc ON sc.id = svc.category_id
LEFT JOIN locations l ON a.location_id = l.id
WHERE a.start_time > NOW() AND a.status IN ('scheduled', 'confirmed') AND a.deleted_at IS NULL
ORDER BY a.start_time;

-- Staff performance
CREATE OR REPLACE VIEW v_staff_performance AS
SELECT s.id AS staff_id, s.display_name, s.organization_id,
    COUNT(DISTINCT a.id) AS total_appointments,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'completed') AS completed,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'no_show') AS no_show_count,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'cancelled') AS cancelled_count,
    COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS avg_rating,
    COUNT(DISTINCT r.id) AS total_reviews,
    COALESCE(SUM(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0) AS total_revenue,
    ARRAY_AGG(DISTINCT sl.location_id) FILTER (WHERE sl.location_id IS NOT NULL) AS location_ids
FROM staff s
LEFT JOIN appointments a ON s.id = a.staff_id AND a.deleted_at IS NULL
LEFT JOIN reviews r ON s.id = r.staff_id AND r.deleted_at IS NULL
LEFT JOIN payments p ON a.id = p.appointment_id AND p.deleted_at IS NULL
LEFT JOIN staff_locations sl ON sl.staff_id = s.id
WHERE s.deleted_at IS NULL
GROUP BY s.id, s.display_name, s.organization_id;

-- Service availability
CREATE OR REPLACE VIEW v_service_availability AS
SELECT svc.id AS service_id, svc.organization_id, svc.name AS service_name,
    svc.price, svc.duration,
    ARRAY_AGG(DISTINCT sl.location_id) FILTER (WHERE sl.location_id IS NOT NULL) AS available_location_ids,
    ARRAY_AGG(DISTINCT ss.staff_id) FILTER (WHERE ss.staff_id IS NOT NULL) AS staff_ids,
    ARRAY_AGG(DISTINCT sr.resource_id) FILTER (WHERE sr.resource_id IS NOT NULL) AS required_resource_ids
FROM services svc
LEFT JOIN service_locations sl ON sl.service_id = svc.id AND sl.is_active
LEFT JOIN service_staff ss ON ss.service_id = svc.id AND ss.deleted_at IS NULL
LEFT JOIN service_resources sr ON sr.service_id = svc.id AND sr.is_required
WHERE svc.deleted_at IS NULL AND svc.is_active
GROUP BY svc.id, svc.organization_id, svc.name, svc.price, svc.duration;

-- AI conversation metrics
CREATE OR REPLACE VIEW v_ai_conversation_metrics AS
SELECT c.organization_id, DATE(c.created_at) AS conversation_date, c.channel,
    COUNT(*) AS total_conversations,
    COUNT(*) FILTER (WHERE c.escalated_to_human) AS escalated_count,
    COUNT(*) FILTER (WHERE c.status = 'resolved') AS resolved_count,
    AVG(EXTRACT(EPOCH FROM (c.updated_at - c.created_at)) / 60)::NUMERIC(10,2) AS avg_duration_minutes,
    AVG(c.message_count)::NUMERIC(10,2) AS avg_messages_per_conversation
FROM conversations c WHERE c.deleted_at IS NULL
GROUP BY c.organization_id, DATE(c.created_at), c.channel;

-- AI agent funnel
CREATE OR REPLACE VIEW v_ai_agent_funnel AS
SELECT ag.id AS agent_id, ag.organization_id, ag.name AS agent_name, ag.platform,
    COUNT(c.id) AS total_conversations,
    COUNT(c.id) FILTER (WHERE c.status = 'resolved') AS resolved,
    COUNT(c.id) FILTER (WHERE c.resulting_appointment_id IS NOT NULL) AS converted_to_booking,
    COUNT(c.id) FILTER (WHERE c.handed_off_at IS NOT NULL) AS handed_off,
    ROUND(COUNT(c.id) FILTER (WHERE c.resulting_appointment_id IS NOT NULL)::NUMERIC / NULLIF(COUNT(c.id),0) * 100, 2) AS conversion_rate_pct,
    AVG(c.turn_count) AS avg_turns
FROM agents ag LEFT JOIN conversations c ON c.agent_id = ag.id
WHERE ag.deleted_at IS NULL GROUP BY ag.id, ag.organization_id, ag.name, ag.platform;

-- AI booking session funnel
CREATE OR REPLACE VIEW v_ai_booking_funnel AS
SELECT abs.organization_id, DATE(abs.created_at) AS session_date, c.channel,
    COUNT(*) AS total_sessions,
    COUNT(*) FILTER (WHERE abs.status = 'confirmed') AS confirmed,
    COUNT(*) FILTER (WHERE abs.status = 'abandoned') AS abandoned,
    COUNT(*) FILTER (WHERE abs.status NOT IN ('confirmed','abandoned')) AS in_progress,
    ROUND(COUNT(*) FILTER (WHERE abs.status = 'confirmed')::NUMERIC / NULLIF(COUNT(*),0) * 100, 2) AS conversion_rate_pct,
    AVG(abs.current_step)::NUMERIC(4,2) AS avg_steps_at_abandonment,
    AVG(abs.attempt_count)::NUMERIC(4,2) AS avg_attempts
FROM ai_booking_sessions abs JOIN conversations c ON abs.conversation_id = c.id
GROUP BY abs.organization_id, DATE(abs.created_at), c.channel;

-- Revenue summary (net correctly deducts stripe_fee)
CREATE OR REPLACE VIEW v_revenue_summary AS
SELECT p.organization_id, DATE_TRUNC('day', p.created_at) AS payment_date,
    COUNT(*) AS total_transactions,
    SUM(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS gross_revenue,
    SUM(p.application_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS platform_fees,
    SUM(p.stripe_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS stripe_fees,
    SUM(p.amount - COALESCE(p.application_fee_amount,0) - COALESCE(p.stripe_fee_amount,0))
        FILTER (WHERE p.status IN ('succeeded','captured')) AS net_revenue,
    SUM(p.amount) FILTER (WHERE p.payment_type = 'deposit') AS deposit_revenue,
    AVG(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS avg_transaction_value
FROM payments p WHERE p.deleted_at IS NULL
GROUP BY p.organization_id, DATE_TRUNC('day', p.created_at);

-- Customer lifetime value
CREATE OR REPLACE VIEW v_customer_lifetime_value AS
SELECT c.id AS customer_id, c.name AS customer_name, c.email, c.organization_id,
    c.total_bookings, c.total_spent, c.loyalty_points, c.segment,
    c.created_at AS customer_since,
    EXTRACT(DAYS FROM (NOW() - c.created_at))::INT AS days_as_customer,
    CASE WHEN c.total_bookings > 0 THEN (c.total_spent / c.total_bookings)::NUMERIC(10,2) ELSE 0 END AS avg_booking_value,
    c.last_booking_at,
    COALESCE(EXTRACT(DAYS FROM (NOW() - c.last_booking_at))::INT, 0) AS days_since_last_booking
FROM customers c WHERE c.deleted_at IS NULL;

-- Meeting poll results
CREATE OR REPLACE VIEW v_meeting_poll_results AS
SELECT mp.id AS poll_id, mp.title, mp.status, mp.deadline,
    mpo.id AS option_id, mpo.start_time, mpo.end_time,
    COUNT(mpv.id) AS vote_count,
    COUNT(DISTINCT mpv.participant_email) AS unique_voters,
    ARRAY_AGG(DISTINCT mpv.participant_email) AS voters
FROM meeting_polls mp
INNER JOIN meeting_poll_options mpo ON mp.id = mpo.poll_id AND mpo.deleted_at IS NULL
LEFT JOIN meeting_poll_votes mpv ON mpo.id = mpv.option_id AND mpv.deleted_at IS NULL
WHERE mp.deleted_at IS NULL
GROUP BY mp.id, mp.title, mp.status, mp.deadline, mpo.id, mpo.start_time, mpo.end_time;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'organizations', 'locations', 'staff', 'staff_locations', 'staff_pools', 'staff_pool_members',
        'service_categories', 'services', 'service_staff', 'service_locations', 'service_resources',
        'resources', 'booking_pages', 'booking_page_staff', 'booking_page_services',
        'customers', 'customer_notes', 'customer_packages', 'customer_memberships',
        'appointments', 'appointment_notes', 'appointment_resources', 'appointment_attendees',
        'class_registrations', 'group_appointments', 'recurring_patterns',
        'waitlist_entries', 'queue_entries',
        'forms', 'form_fields', 'form_assignments', 'form_submissions',
        'payment_methods', 'orders', 'payments', 'refunds', 'invoices', 'gift_cards',
        'loyalty_transactions', 'platform_transactions',
        'packages', 'memberships', 'membership_benefits',
        'products', 'promo_codes', 'promo_code_usage',
        'business_rules', 'service_business_rules',
        'reviews', 'review_requests', 'marketplace_listings', 'referrals',
        'meeting_polls', 'meeting_poll_options', 'meeting_poll_participants', 'meeting_poll_votes',
        'calendar_connections', 'calendar_events',
        'integrations', 'social_channel_configs', 'social_channels',
        'whatsapp_message_templates', 'message_opt_outs', 'video_meeting_configs',
        'agents', 'knowledge_sources', 'agent_knowledge_sources', 'agent_response_templates',
        'conversation_flows', 'conversations', 'ai_booking_sessions', 'ai_tool_calls',
        'ai_training_data', 'ai_fallback_rules', 'ai_agent_metrics', 'ai_booking_analytics',
        'notification_preferences', 'communication_templates', 'notification_schedules', 'notifications',
        'webhooks', 'tags', 'entity_tags',
        'subscriptions', 'usage_metrics', 'payouts',
        'api_keys', 'client_portal_tokens', 'feature_flags', 'organization_features',
        'daily_metrics', 'members', 'invitations'
    ]) LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        BEGIN
            EXECUTE format($p$
                DROP POLICY IF EXISTS %I_isolation_policy ON %I;
                CREATE POLICY %I_isolation_policy ON %I FOR ALL
                USING (organization_id IN (SELECT get_user_organizations(current_user_id())));
            $p$, t, t, t, t);
        EXCEPTION WHEN undefined_column THEN NULL; END;
    END LOOP;
END $$;

-- ============================================================================
-- SEED: Feature flags
-- ============================================================================
INSERT INTO feature_flags (name, feature_key, description, is_enabled, rollout_percentage) VALUES
    ('ai_conversations',        'ai_conversations',       'Enable AI-powered conversations',                     TRUE, 100),
    ('ai_autonomous_booking',   'ai_autonomous_booking',  'Enable AI autonomous booking via social media',       TRUE, 100),
    ('ai_tool_calls_log',       'ai_tool_calls_log',      'Enable AI tool call audit logging',                   TRUE, 100),
    ('stripe_connect',          'stripe_connect',         'Enable Stripe Connect for organizations',             TRUE, 100),
    ('calendar_sync',           'calendar_sync',          'Enable calendar integrations',                        TRUE, 100),
    ('group_bookings',          'group_bookings',         'Enable group appointments and class registrations',   TRUE, 100),
    ('recurring_appointments',  'recurring_appointments', 'Enable recurring bookings (RRULE)',                   TRUE, 100),
    ('video_calls',             'video_calls',            'Enable video call integration (Zoom/Meet/Teams)',     TRUE, 100),
    ('custom_forms',            'custom_forms',           'Enable custom intake forms and waivers',              TRUE, 100),
    ('webhooks',                'webhooks',               'Enable webhook integrations',                         TRUE, 100),
    ('advanced_analytics',      'advanced_analytics',     'Enable advanced analytics dashboard',                 TRUE, 100),
    ('multi_language',          'multi_language',         'Enable multi-language support',                       TRUE, 100),
    ('waitlist',                'waitlist',               'Enable waitlist and auto-fill',                       TRUE, 100),
    ('virtual_queue',           'virtual_queue',          'Enable virtual walk-in queue management',             TRUE, 100),
    ('promo_codes',             'promo_codes',            'Enable promotional codes',                            TRUE, 100),
    ('round_robin',             'round_robin',            'Enable round-robin staff assignment',                 TRUE, 100),
    ('meeting_polls',           'meeting_polls',          'Enable meeting polls (Doodle-equivalent)',            TRUE, 100),
    ('oauth2_1_security',       'oauth2_1_security',      'Enable OAuth 2.1 Security Standards',                 TRUE, 100),
    ('multiple_locations',      'multiple_locations',     'Enable multiple locations per organization',          TRUE, 100),
    ('packages',                'packages',               'Enable prepaid session packages',                     TRUE, 100),
    ('memberships',             'memberships',            'Enable recurring service memberships',                TRUE, 100),
    ('client_portal',           'client_portal',          'Enable tokenized client portal (no login required)',  TRUE, 100),
    ('whatsapp_templates',      'whatsapp_templates',     'Enable WhatsApp Business API template management',   TRUE, 100),
    ('pos',                     'pos',                    'Enable Point of Sale (orders, products, tips)',       TRUE, 100),
    ('invoices',                'invoices',               'Enable invoice generation and management',            TRUE, 100),
    ('gift_cards',              'gift_cards',             'Enable gift card issuance and redemption',            TRUE, 100),
    ('loyalty_program',         'loyalty_program',        'Enable loyalty points program',                       TRUE, 100),
    ('reviews',                 'reviews',                'Enable customer reviews and reputation management',   TRUE, 100),
    ('marketplace',             'marketplace',            'Enable public marketplace directory listing',         TRUE, 100),
    ('referrals',               'referrals',              'Enable customer referral program',                    TRUE, 100),
    ('white_label',             'white_label',            'Enable white-label / franchise mode',                 FALSE, 0),
    ('service_categories',      'service_categories',     'Enable service category management',                  TRUE, 100),
    ('multi_location_staff',    'multi_location_staff',   'Enable staff assignment to multiple locations',       TRUE, 100),
    ('multi_resource_booking',  'multi_resource_booking', 'Enable multiple resources per appointment',           TRUE, 100),
    ('notification_preferences','notification_preferences','Enable per-entity notification configuration',       TRUE, 100),
    ('appointment_notes',       'appointment_notes',      'Enable threaded notes per appointment',               TRUE, 100),
    ('customer_notes',          'customer_notes',         'Enable threaded notes per customer',                  TRUE, 100)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- ANALYZE
-- ============================================================================
ANALYZE;

-- ============================================================================
-- COMPLETION
-- ============================================================================
DO $$
BEGIN
    RAISE NOTICE '╔══════════════════════════════════════════════════════════════════╗';
    RAISE NOTICE '║              CLOCKEE v4.0 — Schema installed successfully        ║';
    RAISE NOTICE '╠══════════════════════════════════════════════════════════════════╣';
    RAISE NOTICE '║  Tables:     ~130  │  Indexes: 320+  │  Views:      16          ║';
    RAISE NOTICE '║  Functions:  45+   │  Triggers: 95+  │  ENUMs:      42          ║';
    RAISE NOTICE '║  RLS:        85+ tables  │  Partitions: 4 tables (yearly+monthly)║';
    RAISE NOTICE '╠══════════════════════════════════════════════════════════════════╣';
    RAISE NOTICE '║  FULL MERGER — v1.0 + v3.0 — zero omissions:                    ║';
    RAISE NOTICE '║  ✓ OAuth 2.1 auth (sessions, token rotation, PKCE)              ║';
    RAISE NOTICE '║  ✓ Security audit trail (risk scoring, device trust)             ║';
    RAISE NOTICE '║  ✓ Multi-tenant organizations (franchise, white-label)           ║';
    RAISE NOTICE '║  ✓ AI Agents (booking, support, upsell, follow-up)               ║';
    RAISE NOTICE '║  ✓ Social channels (WhatsApp, Instagram, Messenger, Telegram)    ║';
    RAISE NOTICE '║  ✓ AI booking sessions state machine                             ║';
    RAISE NOTICE '║  ✓ AI tool calls audit log                                       ║';
    RAISE NOTICE '║  ✓ WhatsApp Business API templates (Meta-compliant)              ║';
    RAISE NOTICE '║  ✓ GDPR/LGPD/TCPA opt-out management                            ║';
    RAISE NOTICE '║  ✓ Calendly features: polls, round-robin, collective, recurring  ║';
    RAISE NOTICE '║  ✓ Square features: POS orders, products, tips, terminals         ║';
    RAISE NOTICE '║  ✓ Packages (session bundles) + Memberships (recurring)          ║';
    RAISE NOTICE '║  ✓ Payments (Stripe + Square), refunds, invoices, gift cards     ║';
    RAISE NOTICE '║  ✓ Loyalty program (points ledger)                               ║';
    RAISE NOTICE '║  ✓ Reviews & Reputation + Marketplace directory                  ║';
    RAISE NOTICE '║  ✓ Virtual queue (walk-in management)                            ║';
    RAISE NOTICE '║  ✓ Intake forms, waivers (e-signature)                           ║';
    RAISE NOTICE '║  ✓ Multi-location staff + service availability matrices          ║';
    RAISE NOTICE '║  ✓ Calendar integrations (Google, Outlook, Apple, CalDAV)        ║';
    RAISE NOTICE '║  ✓ Video meeting configs (Zoom, Meet, Teams, Whereby)            ║';
    RAISE NOTICE '║  ✓ Analytics (partitioned), daily metrics, AI funnel analytics   ║';
    RAISE NOTICE '║  ✓ Referral program                                              ║';
    RAISE NOTICE '║  ✓ Rate limiting + API keys                                      ║';
    RAISE NOTICE '║  ✓ Feature flags (platform + per-org)                            ║';
    RAISE NOTICE '║  ✓ Audit logs + Analytics events (partitioned by month)          ║';
    RAISE NOTICE '╠══════════════════════════════════════════════════════════════════╣';
    RAISE NOTICE '║  NEXT STEPS:                                                     ║';
    RAISE NOTICE '║  1. SET app.encryption_key = ''your-256-bit-key''               ║';
    RAISE NOTICE '║  2. SET app.current_user_id in connection middleware              ║';
    RAISE NOTICE '║  3. Run: SELECT create_monthly_partitions();                     ║';
    RAISE NOTICE '║  4. Configure pg_cron for cleanup jobs                           ║';
    RAISE NOTICE '║  5. Run: SELECT health_check();                                  ║';
    RAISE NOTICE '║  6. Enable WAL archiving for PITR backups                        ║';
    RAISE NOTICE '╚══════════════════════════════════════════════════════════════════╝';
END; $$;
