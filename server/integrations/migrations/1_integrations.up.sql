-- ============================================================================
-- CLOCKEE - Integrations Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE integration_type AS ENUM ('calendar', 'social', 'crm', 'email', 'payment', 'video', 'custom');
CREATE TYPE social_provider AS ENUM ('whatsapp_business', 'instagram', 'facebook_messenger', 'telegram', 'twitter', 'webchat', 'custom');
CREATE TYPE social_platform AS ENUM ('instagram', 'whatsapp', 'messenger', 'telegram', 'tiktok', 'twitter', 'linkedin', 'google_business');
CREATE TYPE sync_direction AS ENUM ('import', 'export', 'bidirectional', 'none');
CREATE TYPE calendar_provider AS ENUM ('google', 'microsoft', 'apple', 'caldav', 'yahoo');
CREATE TYPE calendar_sync_status AS ENUM ('syncing', 'synced', 'error', 'disconnected', 'active', 'paused', 'expired');
CREATE TYPE video_provider AS ENUM ('zoom', 'google_meet', 'teams', 'whereby', 'daily', 'custom');
CREATE TYPE template_status AS ENUM ('pending', 'approved', 'rejected', 'paused');
CREATE TYPE template_category AS ENUM ('authentication', 'marketing', 'utility');

-- ============================================================================
-- CALENDAR INTEGRATIONS
-- ============================================================================
CREATE TABLE calendar_connections (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    staff_id                UUID,
    provider                calendar_provider NOT NULL,
    external_account_email  TEXT,
    access_token            TEXT,
    refresh_token           TEXT,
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
    organization_id     UUID NOT NULL,
    staff_id            UUID,
    connection_id       UUID,
    appointment_id      UUID,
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
-- GENERIC INTEGRATIONS
-- ============================================================================
CREATE TABLE integrations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    staff_id            UUID,
    integration_type    integration_type NOT NULL,
    provider            social_provider,
    provider_name       TEXT NOT NULL,
    external_id         TEXT NOT NULL,
    external_name       TEXT,
    access_token        TEXT,
    refresh_token       TEXT,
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

CREATE TABLE integration_sync_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id  UUID NOT NULL,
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
-- SOCIAL CHANNELS
-- ============================================================================
CREATE TABLE social_channel_configs (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    integration_id          UUID NOT NULL,
    channel                 social_provider NOT NULL,
    phone_number_id         TEXT,
    waba_id                 TEXT,
    display_phone_number    TEXT,
    instagram_account_id    TEXT,
    facebook_page_id        TEXT,
    telegram_bot_token      TEXT,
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

CREATE TABLE social_channels (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    platform            social_platform NOT NULL,
    external_account_id TEXT NOT NULL,
    account_name        TEXT,
    access_token        TEXT,
    token_secret        TEXT,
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
-- WHATSAPP TEMPLATES
-- ============================================================================
CREATE TABLE whatsapp_message_templates (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    social_config_id    UUID NOT NULL,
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

-- ============================================================================
-- OPT-OUTS (GDPR/TCPA/LGPD)
-- ============================================================================
CREATE TABLE message_opt_outs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id     UUID,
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

-- ============================================================================
-- VIDEO MEETING CONFIGS
-- ============================================================================
CREATE TABLE video_meeting_configs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    staff_id            UUID,
    provider            video_provider NOT NULL,
    access_token        TEXT,
    refresh_token       TEXT,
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
-- WEBHOOKS
-- ============================================================================
CREATE TABLE webhooks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    url                 TEXT NOT NULL,
    events              TEXT[],
    events_text         TEXT[],
    secret_hash         TEXT NOT NULL,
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

CREATE TABLE webhook_deliveries (
    id              UUID DEFAULT gen_random_uuid(),
    webhook_id      UUID NOT NULL,
    event           TEXT,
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

CREATE INDEX idx_wh_del_webhook  ON webhook_deliveries(webhook_id, created_at);
CREATE INDEX idx_wh_del_status   ON webhook_deliveries(status, next_retry_at);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'calendar_connections', 'calendar_events', 'integrations',
                     'integration_sync_logs', 'social_channel_configs', 'social_channels',
                     'whatsapp_message_templates', 'message_opt_outs', 'video_meeting_configs',
                     'webhooks', 'webhook_deliveries'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;
