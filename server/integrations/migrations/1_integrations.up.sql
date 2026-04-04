-- ============================================================================
-- MICROSERVICE: integrations
-- Version:      001
-- Description:  Third-party integration registry for any SaaS platform.
--               Covers OAuth-connected providers (calendar, social, CRM,
--               video, payment, custom), sync state, channel configs,
--               and delivery/sync logs. Tokens encrypted at app layer.
-- PostgreSQL:   14+
-- Dependencies: organizations service
-- ============================================================================

BEGIN;

-- ============================================================================
-- SCHEMA VERSION
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     TEXT PRIMARY KEY,
    service     TEXT NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checksum    TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'integrations', md5('integrations-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE integration_type AS ENUM (
    'calendar', 'social', 'crm', 'email', 'payment',
    'video', 'sms', 'analytics', 'storage', 'custom'
);

CREATE TYPE sync_direction AS ENUM (
    'import', 'export', 'bidirectional', 'none'
);

CREATE TYPE sync_status AS ENUM (
    'idle', 'syncing', 'synced', 'error', 'paused', 'expired'
);

CREATE TYPE calendar_provider AS ENUM (
    'google', 'microsoft', 'apple', 'caldav', 'yahoo', 'custom'
);

CREATE TYPE social_platform AS ENUM (
    'instagram', 'whatsapp', 'messenger', 'telegram',
    'tiktok', 'twitter', 'linkedin', 'google_business', 'custom'
);

CREATE TYPE video_provider AS ENUM (
    'zoom', 'google_meet', 'teams', 'whereby', 'daily', 'custom'
);

CREATE TYPE whatsapp_template_status AS ENUM (
    'pending', 'approved', 'rejected', 'paused'
);

CREATE TYPE whatsapp_template_category AS ENUM (
    'authentication', 'marketing', 'utility'
);

-- ============================================================================
-- INTEGRATIONS  (core registry)
-- Tokens always encrypted at the application layer before INSERT/UPDATE.
-- ============================================================================
CREATE TABLE integrations (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID                NOT NULL,
    -- Optionally scoped to a staff/user within the org
    user_scoped_id      UUID,               -- e.g. staff_id or user_id
    integration_type    integration_type    NOT NULL,
    provider_name       TEXT                NOT NULL,   -- 'google', 'zoom', etc.
    external_id         TEXT                NOT NULL,   -- provider account/channel ID
    external_name       TEXT,                           -- human-readable provider label

    -- Encrypted credentials (application layer: AES-256-GCM or pgp_sym_encrypt)
    access_token        TEXT,               -- ENCRYPTED
    refresh_token       TEXT,               -- ENCRYPTED
    token_expires_at    TIMESTAMPTZ,
    scope               TEXT,

    -- Sync config
    sync_direction      sync_direction      NOT NULL DEFAULT 'bidirectional',
    sync_status         sync_status         NOT NULL DEFAULT 'idle',
    sync_enabled        BOOLEAN             NOT NULL DEFAULT TRUE,
    last_sync_at        TIMESTAMPTZ,
    last_error          TEXT,

    -- AI / automation enablement
    ai_enabled          BOOLEAN             NOT NULL DEFAULT FALSE,
    webhook_verified    BOOLEAN             NOT NULL DEFAULT FALSE,
    webhook_secret_hash TEXT,               -- HMAC-SHA256(raw_secret)

    -- Flags
    is_active           BOOLEAN             NOT NULL DEFAULT TRUE,

    -- Flexible config (provider-specific, non-sensitive)
    config              JSONB               NOT NULL DEFAULT '{}'::JSONB,
    metadata            JSONB               NOT NULL DEFAULT '{}'::JSONB,

    created_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT integrations_org_provider_ext_unique
        UNIQUE (organization_id, integration_type, provider_name, external_id),
    CONSTRAINT integrations_user_provider_unique
        UNIQUE NULLS NOT DISTINCT (user_scoped_id, integration_type, provider_name)
);

CREATE INDEX idx_intg_org     ON integrations (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_intg_type    ON integrations (integration_type, provider_name) WHERE deleted_at IS NULL;
CREATE INDEX idx_intg_user    ON integrations (user_scoped_id) WHERE user_scoped_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_intg_active  ON integrations (organization_id, is_active, ai_enabled) WHERE deleted_at IS NULL;
CREATE INDEX idx_intg_sync    ON integrations (sync_enabled, sync_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_intg_config  ON integrations USING GIN (config);

COMMENT ON COLUMN integrations.access_token   IS 'ENCRYPTED at application layer. Never stored plaintext.';
COMMENT ON COLUMN integrations.refresh_token  IS 'ENCRYPTED at application layer. Never stored plaintext.';
COMMENT ON COLUMN integrations.webhook_secret_hash IS 'HMAC-SHA256(raw_secret). Raw secret never stored.';

-- ============================================================================
-- INTEGRATION SYNC LOGS
-- ============================================================================
CREATE TABLE integration_sync_logs (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id  UUID    NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
    sync_type       TEXT    NOT NULL CHECK (sync_type IN ('import', 'export', 'delete', 'update', 'full')),
    event_count     INT     NOT NULL DEFAULT 0 CHECK (event_count >= 0),
    success_count   INT     NOT NULL DEFAULT 0 CHECK (success_count >= 0),
    error_count     INT     NOT NULL DEFAULT 0 CHECK (error_count >= 0),
    errors          JSONB,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sync_logs_integration ON integration_sync_logs (integration_id, started_at DESC);
CREATE INDEX idx_sync_logs_errors      ON integration_sync_logs (integration_id, error_count DESC)
    WHERE error_count > 0;
CREATE INDEX idx_sync_logs_brin        ON integration_sync_logs USING BRIN (started_at);

-- ============================================================================
-- CALENDAR CONNECTIONS  (extends integrations for calendar-specific data)
-- ============================================================================
CREATE TABLE calendar_connections (
    id                      UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id          UUID                NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
    organization_id         UUID                NOT NULL,
    user_scoped_id          UUID,
    provider                calendar_provider   NOT NULL,
    external_account_email  TEXT,
    sync_status             sync_status         NOT NULL DEFAULT 'idle',
    sync_direction          TEXT                NOT NULL DEFAULT 'bidirectional',
    last_synced_at          TIMESTAMPTZ,
    metadata                JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT cal_conn_unique UNIQUE (integration_id)
);

CREATE INDEX idx_cal_conn_org   ON calendar_connections (organization_id);
CREATE INDEX idx_cal_conn_user  ON calendar_connections (user_scoped_id) WHERE user_scoped_id IS NOT NULL;

-- Calendar events (imported/exported from provider)
CREATE TABLE calendar_events (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID        NOT NULL,
    connection_id           UUID        NOT NULL REFERENCES calendar_connections (id) ON DELETE CASCADE,
    user_scoped_id          UUID,
    -- Reference to internal scheduling entity (if any)
    internal_event_id       UUID,
    internal_event_type     TEXT,       -- 'appointment', 'block', etc.
    -- Provider data
    external_event_id       TEXT        NOT NULL,
    external_calendar_id    TEXT,
    title                   TEXT,
    starts_at               TIMESTAMPTZ NOT NULL,
    ends_at                 TIMESTAMPTZ NOT NULL,
    is_blocker              BOOLEAN     NOT NULL DEFAULT FALSE,
    synced_at               TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT cal_events_unique UNIQUE (connection_id, external_event_id),
    CONSTRAINT cal_events_timing CHECK (ends_at > starts_at)
);

CREATE INDEX idx_cal_events_conn    ON calendar_events (connection_id, starts_at);
CREATE INDEX idx_cal_events_user    ON calendar_events (user_scoped_id, starts_at) WHERE user_scoped_id IS NOT NULL;
CREATE INDEX idx_cal_events_blocker ON calendar_events (user_scoped_id, starts_at, ends_at) WHERE is_blocker = TRUE;
CREATE INDEX idx_cal_events_internal ON calendar_events (internal_event_type, internal_event_id)
    WHERE internal_event_id IS NOT NULL;

-- ============================================================================
-- SOCIAL CHANNEL CONFIGS  (WhatsApp Business, Instagram, etc.)
-- ============================================================================
CREATE TABLE social_channel_configs (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id          UUID            NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
    organization_id         UUID            NOT NULL,
    platform                social_platform NOT NULL,

    -- WhatsApp Business API
    phone_number_id         TEXT,
    waba_id                 TEXT,
    display_phone_number    TEXT,

    -- Instagram / Facebook
    instagram_account_id    TEXT,
    facebook_page_id        TEXT,

    -- Telegram (token ENCRYPTED)
    telegram_bot_token      TEXT,           -- ENCRYPTED
    telegram_bot_username   TEXT,

    -- Rate limiting
    daily_message_limit     INT             NOT NULL DEFAULT 1000 CHECK (daily_message_limit > 0),
    messages_sent_today     INT             NOT NULL DEFAULT 0 CHECK (messages_sent_today >= 0),
    last_rate_reset_date    DATE            NOT NULL DEFAULT CURRENT_DATE,

    -- Verification
    is_verified             BOOLEAN         NOT NULL DEFAULT FALSE,
    verify_token            TEXT,
    webhook_url             TEXT,

    config                  JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT social_cfg_unique UNIQUE (organization_id, platform, integration_id)
);

CREATE INDEX idx_social_cfg_org         ON social_channel_configs (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_social_cfg_integration ON social_channel_configs (integration_id);
CREATE INDEX idx_social_cfg_platform    ON social_channel_configs (organization_id, platform);

COMMENT ON COLUMN social_channel_configs.telegram_bot_token IS 'ENCRYPTED at application layer.';

-- ============================================================================
-- WHATSAPP MESSAGE TEMPLATES  (Meta Business API — approval workflow)
-- ============================================================================
CREATE TABLE whatsapp_templates (
    id                  UUID                            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID                            NOT NULL,
    social_config_id    UUID                            NOT NULL
        REFERENCES social_channel_configs (id) ON DELETE CASCADE,
    template_name       TEXT                            NOT NULL,
    display_name        TEXT                            NOT NULL,
    category            whatsapp_template_category      NOT NULL,
    language            TEXT                            NOT NULL DEFAULT 'en',
    status              whatsapp_template_status        NOT NULL DEFAULT 'pending',
    meta_template_id    TEXT,
    rejection_reason    TEXT,

    -- Structure
    header_type         TEXT CHECK (header_type IN ('text', 'image', 'video', 'document')),
    header_content      TEXT,
    body_text           TEXT                            NOT NULL,
    footer_text         TEXT,
    buttons             JSONB                           NOT NULL DEFAULT '[]'::JSONB,
    variables_schema    JSONB                           NOT NULL DEFAULT '[]'::JSONB,

    -- Lifecycle
    submitted_at        TIMESTAMPTZ,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ                     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ                     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT wa_templates_unique UNIQUE (organization_id, template_name, language)
);

CREATE INDEX idx_wa_tmpl_org     ON whatsapp_templates (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_wa_tmpl_status  ON whatsapp_templates (organization_id, status);
CREATE INDEX idx_wa_tmpl_approved ON whatsapp_templates (organization_id, status)
    WHERE status = 'approved' AND deleted_at IS NULL;

-- ============================================================================
-- VIDEO MEETING CONFIGS  (Zoom, Google Meet, Teams, etc.)
-- ============================================================================
CREATE TABLE video_meeting_configs (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id  UUID            NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
    organization_id UUID            NOT NULL,
    user_scoped_id  UUID,
    provider        video_provider  NOT NULL,
    account_id      TEXT,
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    is_default      BOOLEAN         NOT NULL DEFAULT FALSE,
    config          JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT video_cfg_unique UNIQUE (organization_id, user_scoped_id, provider)
);

CREATE INDEX idx_video_cfg_org    ON video_meeting_configs (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_video_cfg_user   ON video_meeting_configs (user_scoped_id) WHERE user_scoped_id IS NOT NULL;
CREATE INDEX idx_video_cfg_active ON video_meeting_configs (organization_id, is_active, is_default);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION intg_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Reset daily message counters (run via pg_cron at midnight UTC)
CREATE OR REPLACE FUNCTION intg_reset_daily_message_counters()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE n INT;
BEGIN
    WITH u AS (
        UPDATE social_channel_configs
        SET messages_sent_today  = 0,
            last_rate_reset_date = CURRENT_DATE,
            updated_at           = NOW()
        WHERE last_rate_reset_date < CURRENT_DATE
        RETURNING id
    )
    SELECT COUNT(*) INTO n FROM u;
    RETURN n;
END;
$$;

-- Mark integration as errored with message
CREATE OR REPLACE FUNCTION intg_mark_error(p_integration_id UUID, p_error TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    UPDATE integrations
    SET sync_status = 'error',
        last_error  = p_error,
        updated_at  = NOW()
    WHERE id = p_integration_id;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'integrations', 'calendar_connections', 'calendar_events',
        'social_channel_configs', 'whatsapp_templates', 'video_meeting_configs'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION intg_set_updated_at();',
            t
        );
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_integrations_status AS
SELECT
    i.id, i.organization_id, i.integration_type, i.provider_name,
    i.external_name, i.sync_status, i.sync_direction, i.is_active,
    i.ai_enabled, i.last_sync_at, i.last_error,
    l.last_sync_errors
FROM integrations i
LEFT JOIN LATERAL (
    SELECT error_count AS last_sync_errors
    FROM integration_sync_logs
    WHERE integration_id = i.id
    ORDER BY started_at DESC LIMIT 1
) l ON TRUE
WHERE i.deleted_at IS NULL;

CREATE OR REPLACE VIEW v_calendar_connections_status AS
SELECT
    cc.id, cc.organization_id, cc.user_scoped_id,
    cc.provider, cc.external_account_email,
    cc.sync_status, cc.last_synced_at,
    COUNT(ce.id)                    AS total_events,
    COUNT(ce.id) FILTER (WHERE ce.is_blocker) AS blocker_events
FROM calendar_connections cc
LEFT JOIN calendar_events ce ON ce.connection_id = cc.id
GROUP BY cc.id, cc.organization_id, cc.user_scoped_id,
         cc.provider, cc.external_account_email,
         cc.sync_status, cc.last_synced_at;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY integrations_isolation ON integrations
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE social_channel_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY social_cfg_isolation ON social_channel_configs
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY wa_templates_isolation ON whatsapp_templates
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE calendar_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY cal_conn_isolation ON calendar_connections
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ANALYZE;

COMMIT;
