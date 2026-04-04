-- ============================================================================
-- MICROSERVICE: notifications
-- Version:      001
-- Description:  Omnichannel notification delivery. Covers per-entity
--               preferences, scheduled reminders, in-app notifications,
--               communication templates, and a partitioned delivery log
--               for high-volume retention. Business-logic agnostic.
-- PostgreSQL:   14+
-- Dependencies: organizations service
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'notifications', md5('notifications-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE notification_channel AS ENUM (
    'email', 'sms', 'whatsapp', 'push', 'in_app', 'webhook'
);

CREATE TYPE notification_category AS ENUM (
    'booking', 'cancellation', 'reminder', 'payment', 'payout',
    'system', 'ai', 'marketing', 'security'
);

CREATE TYPE notification_timing_type AS ENUM (
    'before', 'after', 'on_event', 'recurring'
);

CREATE TYPE notification_status AS ENUM (
    'pending', 'sent', 'delivered', 'read', 'failed', 'cancelled', 'bounced'
);

CREATE TYPE template_type AS ENUM (
    'confirmation', 'reminder', 'cancellation', 'reschedule',
    'follow_up', 'review_request', 'no_show', 'waitlist_available',
    'payment_receipt', 'payment_failed', 'payment_confirmation',
    'intake_form', 'welcome', 'custom'
);

-- ============================================================================
-- COMMUNICATION TEMPLATES
-- ============================================================================
CREATE TABLE communication_templates (
    id              UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID                NOT NULL,
    name            TEXT                NOT NULL,
    template_type   template_type       NOT NULL,
    channel         notification_channel NOT NULL,
    subject         TEXT,               -- for email
    body_html       TEXT,               -- for email
    body_text       TEXT,               -- fallback / SMS / WhatsApp
    -- Variable slots: [{"key": "customer_name", "label": "Customer Name"}]
    variables       JSONB               NOT NULL DEFAULT '[]'::JSONB,
    locale          TEXT                NOT NULL DEFAULT 'en',
    is_active       BOOLEAN             NOT NULL DEFAULT TRUE,
    is_default      BOOLEAN             NOT NULL DEFAULT FALSE,
    metadata        JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_tmpl_org     ON communication_templates (organization_id, template_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_tmpl_channel ON communication_templates (organization_id, channel) WHERE deleted_at IS NULL;
CREATE INDEX idx_tmpl_default ON communication_templates (organization_id, template_type, is_default)
    WHERE is_default = TRUE;
CREATE INDEX idx_tmpl_locale  ON communication_templates (organization_id, locale) WHERE deleted_at IS NULL;

COMMENT ON TABLE  communication_templates IS 'Reusable notification templates per org and channel.';
COMMENT ON COLUMN communication_templates.variables IS 'JSON array of variable definitions for template interpolation.';

-- ============================================================================
-- NOTIFICATION PREFERENCES  (per entity: org, service, staff, customer, etc.)
-- ============================================================================
CREATE TABLE notification_preferences (
    id              UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID                    NOT NULL,
    -- Polymorphic owner
    entity_type     TEXT                    NOT NULL,   -- 'organization', 'service', 'staff', 'customer'
    entity_id       UUID                    NOT NULL,
    event_type      TEXT                    NOT NULL,   -- e.g. 'booking.confirmed', 'payment.failed'
    channel         notification_channel    NOT NULL,
    timing_type     notification_timing_type NOT NULL DEFAULT 'on_event',
    timing_minutes  INT                     NOT NULL DEFAULT 0,
    template_id     UUID                    REFERENCES communication_templates (id) ON DELETE SET NULL,
    is_active       BOOLEAN                 NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),

    CONSTRAINT notif_prefs_unique
        UNIQUE (organization_id, entity_type, entity_id, event_type, channel, timing_minutes)
);

CREATE INDEX idx_notif_pref_org    ON notification_preferences (organization_id);
CREATE INDEX idx_notif_pref_entity ON notification_preferences (entity_type, entity_id);
CREATE INDEX idx_notif_pref_event  ON notification_preferences (organization_id, event_type, is_active);

-- ============================================================================
-- NOTIFICATION SCHEDULES  (queued future sends: reminders, follow-ups)
-- ============================================================================
CREATE TABLE notification_schedules (
    id              UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID                    NOT NULL,
    -- Reference to the triggering entity (appointment, payment, etc.)
    entity_type     TEXT                    NOT NULL,
    entity_id       UUID                    NOT NULL,
    recipient_type  TEXT                    NOT NULL DEFAULT 'customer',
    recipient_id    UUID                    NOT NULL,
    recipient_contact TEXT                  NOT NULL,   -- email or phone
    channel         notification_channel    NOT NULL,
    template_id     UUID                    REFERENCES communication_templates (id) ON DELETE SET NULL,
    timing_minutes  INT                     NOT NULL,
    subject         TEXT,
    body            TEXT                    NOT NULL,
    template_vars   JSONB                   NOT NULL DEFAULT '{}'::JSONB,
    scheduled_for   TIMESTAMPTZ             NOT NULL,
    status          notification_status     NOT NULL DEFAULT 'pending',
    sent_at         TIMESTAMPTZ,
    error_message   TEXT,
    attempts        SMALLINT                NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    max_attempts    SMALLINT                NOT NULL DEFAULT 3,
    created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_notif_sched_pending ON notification_schedules (scheduled_for, status)
    WHERE status = 'pending';
CREATE INDEX idx_notif_sched_entity  ON notification_schedules (entity_type, entity_id);
CREATE INDEX idx_notif_sched_org     ON notification_schedules (organization_id, status);
CREATE INDEX idx_notif_sched_recip   ON notification_schedules (recipient_id);
CREATE INDEX idx_notif_sched_brin    ON notification_schedules USING BRIN (scheduled_for);

-- ============================================================================
-- IN-APP NOTIFICATIONS
-- ============================================================================
CREATE TABLE notifications (
    id              UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID                    NOT NULL,   -- FK → auth.users
    organization_id UUID,
    category        notification_category   NOT NULL,
    title           TEXT                    NOT NULL,
    message         TEXT                    NOT NULL,
    action_url      TEXT,
    icon            TEXT,
    -- Priority: 1=low, 5=critical
    priority        SMALLINT                NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    data            JSONB                   NOT NULL DEFAULT '{}'::JSONB,
    read_at         TIMESTAMPTZ,
    sent_at         TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_notif_user   ON notifications (user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_notif_unread ON notifications (user_id, category, created_at DESC)
    WHERE read_at IS NULL AND deleted_at IS NULL;
CREATE INDEX idx_notif_org    ON notifications (organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_notif_brin   ON notifications USING BRIN (created_at);

-- ============================================================================
-- NOTIFICATION DELIVERY LOG  (partitioned by month — append-only)
-- ============================================================================
CREATE TABLE notification_log (
    id                  UUID                    NOT NULL DEFAULT gen_random_uuid(),
    organization_id     UUID                    NOT NULL,
    -- Reference to triggering entity
    entity_type         TEXT,
    entity_id           UUID,
    recipient_id        UUID,
    template_id         UUID,
    channel             notification_channel    NOT NULL,
    recipient_contact   TEXT                    NOT NULL,
    subject             TEXT,
    body                TEXT,
    status              notification_status     NOT NULL DEFAULT 'sent',
    provider            TEXT,                   -- 'sendgrid', 'twilio', 'meta', etc.
    provider_message_id TEXT,
    error_message       TEXT,
    sent_at             TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    delivered_at        TIMESTAMPTZ,
    opened_at           TIMESTAMPTZ,
    clicked_at          TIMESTAMPTZ,
    PRIMARY KEY (id, sent_at)
) PARTITION BY RANGE (sent_at);

CREATE INDEX idx_notif_log_org    ON notification_log (organization_id, sent_at DESC);
CREATE INDEX idx_notif_log_entity ON notification_log (entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_notif_log_recip  ON notification_log (recipient_id) WHERE recipient_id IS NOT NULL;
CREATE INDEX idx_notif_log_status ON notification_log (status, sent_at DESC);
CREATE INDEX idx_notif_log_brin   ON notification_log USING BRIN (sent_at);

-- ============================================================================
-- PUSH DEVICE TOKENS  (FCM / APNs)
-- ============================================================================
CREATE TABLE push_device_tokens (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID    NOT NULL,   -- FK → auth.users
    organization_id UUID,
    platform        TEXT    NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
    provider        TEXT    NOT NULL CHECK (provider IN ('fcm', 'apns', 'web_push')),
    token           TEXT    NOT NULL,
    device_name     TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT push_tokens_unique UNIQUE (user_id, provider, token)
);

CREATE INDEX idx_push_tokens_user ON push_device_tokens (user_id, is_active);
CREATE INDEX idx_push_tokens_org  ON push_device_tokens (organization_id) WHERE organization_id IS NOT NULL;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION notif_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Create monthly partitions (run via pg_cron)
CREATE OR REPLACE FUNCTION notif_create_monthly_partitions()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    sd DATE; ed DATE; pn TEXT;
BEGIN
    FOR i IN 0..2 LOOP
        sd := DATE_TRUNC('month', NOW() + (i || ' months')::INTERVAL)::DATE;
        ed := (sd + INTERVAL '1 month')::DATE;
        pn := 'notification_log_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format('CREATE TABLE %I PARTITION OF notification_log FOR VALUES FROM (%L) TO (%L)', pn, sd, ed);
        END IF;
    END LOOP;
    RETURN 'Notification log partitions created';
END;
$$;

-- Mark a notification schedule as sent
CREATE OR REPLACE FUNCTION notif_mark_sent(
    p_schedule_id   UUID,
    p_provider_msg  TEXT    DEFAULT NULL,
    p_error         TEXT    DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    UPDATE notification_schedules
    SET status        = CASE WHEN p_error IS NULL THEN 'sent' ELSE 'failed' END,
        sent_at       = CASE WHEN p_error IS NULL THEN NOW() ELSE sent_at END,
        error_message = p_error,
        attempts      = attempts + 1,
        updated_at    = NOW()
    WHERE id = p_schedule_id;
END;
$$;

-- Retrieve pending schedules for a worker batch
CREATE OR REPLACE FUNCTION notif_get_pending_schedules(p_batch_size INT DEFAULT 100)
RETURNS SETOF notification_schedules
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM notification_schedules
    WHERE status = 'pending'
      AND scheduled_for <= NOW()
      AND attempts < max_attempts
      AND deleted_at IS NULL
    ORDER BY scheduled_for
    LIMIT p_batch_size
    FOR UPDATE SKIP LOCKED;
END;
$$;

-- Delivery stats per channel (last 30 days)
CREATE OR REPLACE FUNCTION notif_delivery_stats(p_org_id UUID)
RETURNS TABLE (
    channel             notification_channel,
    total_sent          BIGINT,
    total_delivered     BIGINT,
    total_failed        BIGINT,
    delivery_rate_pct   NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN QUERY
    SELECT
        nl.channel,
        COUNT(*)                                        AS total_sent,
        COUNT(*) FILTER (WHERE nl.status = 'delivered') AS total_delivered,
        COUNT(*) FILTER (WHERE nl.status = 'failed')    AS total_failed,
        ROUND(
            COUNT(*) FILTER (WHERE nl.status = 'delivered')::NUMERIC
            / NULLIF(COUNT(*), 0) * 100, 2
        )                                               AS delivery_rate_pct
    FROM notification_log nl
    WHERE nl.organization_id = p_org_id
      AND nl.sent_at > NOW() - INTERVAL '30 days'
    GROUP BY nl.channel;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'communication_templates', 'notification_preferences',
        'notification_schedules', 'notifications', 'push_device_tokens'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION notif_set_updated_at();',
            t
        );
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_notification_queue AS
SELECT
    ns.id, ns.organization_id, ns.entity_type, ns.entity_id,
    ns.channel, ns.recipient_contact,
    ns.scheduled_for, ns.status, ns.attempts, ns.max_attempts
FROM notification_schedules ns
WHERE ns.status = 'pending'
  AND ns.scheduled_for <= NOW() + INTERVAL '5 minutes'
  AND ns.deleted_at IS NULL
ORDER BY ns.scheduled_for;

CREATE OR REPLACE VIEW v_unread_notifications AS
SELECT
    n.id, n.user_id, n.organization_id, n.category,
    n.title, n.message, n.priority, n.action_url,
    n.created_at
FROM notifications n
WHERE n.read_at IS NULL
  AND n.deleted_at IS NULL
ORDER BY n.priority DESC, n.created_at DESC;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE communication_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY tmpl_org_isolation ON communication_templates FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY notif_pref_isolation ON notification_preferences FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_own ON notifications FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') IN ('admin', 'super_admin'));

ALTER TABLE notification_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY notif_sched_isolation ON notification_schedules FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ANALYZE;

COMMIT;
