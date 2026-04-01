-- ============================================================================
-- CLOCKEE - Notifications Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE notification_category AS ENUM ('booking', 'cancellation', 'reminder', 'payment', 'payout', 'system', 'ai');
CREATE TYPE notification_timing_type AS ENUM ('before', 'after', 'on_event');
CREATE TYPE template_type AS ENUM ('confirmation', 'reminder', 'cancellation', 'reschedule', 'follow_up', 'review_request', 'no_show', 'waitlist_available', 'payment_receipt', 'intake_form', 'welcome', 'booking_confirmation', 'booking_reminder', 'booking_cancelled', 'booking_rescheduled', 'payment_failed', 'payment_confirmation', 'package_purchase', 'package_expiring', 'custom');
CREATE TYPE channel_type AS ENUM ('email', 'sms', 'whatsapp', 'push', 'in_app', 'webhook', 'instagram_dm', 'messenger', 'telegram');

-- ============================================================================
-- NOTIFICATION PREFERENCES
-- ============================================================================
CREATE TABLE notification_preferences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    entity_type     TEXT NOT NULL,
    entity_id       UUID NOT NULL,
    event_type      TEXT NOT NULL,
    channel         channel_type NOT NULL,
    timing_type     notification_timing_type NOT NULL DEFAULT 'before',
    timing_minutes  INT NOT NULL DEFAULT 60,
    template_id     UUID,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, entity_type, entity_id, event_type, channel, timing_minutes)
);

CREATE INDEX idx_notif_pref_org ON notification_preferences(organization_id);

-- ============================================================================
-- NOTIFICATION SCHEDULES
-- ============================================================================
CREATE TABLE notification_schedules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL,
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

-- ============================================================================
-- IN-APP NOTIFICATIONS
-- ============================================================================
CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    organization_id UUID,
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

-- ============================================================================
-- COMMUNICATION TEMPLATES
-- ============================================================================
CREATE TABLE communication_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    type            template_type NOT NULL,
    template_type   TEXT,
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

-- ============================================================================
-- NOTIFICATION LOG (PARTITIONED)
-- ============================================================================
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
    clicked_at       TIMESTAMPTZ,
    PRIMARY KEY (id, sent_at)
) PARTITION BY RANGE (sent_at);

CREATE INDEX idx_notif_log_org  ON notification_log(organization_id, sent_at);
CREATE INDEX idx_notif_log_appt ON notification_log(appointment_id) WHERE appointment_id IS NOT NULL;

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
    FOR t IN SELECT 'notification_preferences', 'notification_schedules', 'notifications',
                     'communication_templates'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;
