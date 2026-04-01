-- ============================================================================
-- CLOCKEE - Messaging Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE currency_code AS ENUM (
    'USD','EUR','GBP','COP','MXN','BRL','ARS','CLP','PEN','CAD','AUD'
);

CREATE TYPE webhook_event AS ENUM (
    'appointment.created','appointment.updated','appointment.cancelled',
    'appointment.completed','appointment.no_show',
    'payment.captured','payment.failed','payment.refunded',
    'customer.created','customer.updated',
    'review.submitted','waitlist.notified',
    'staff.created','staff.updated',
    'booking_page.viewed','booking_page.converted'
);

-- ============================================================================
-- FEATURE FLAGS
-- ============================================================================
CREATE TABLE feature_flags (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID,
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

ALTER TABLE feature_flags ADD CONSTRAINT feature_flags_name_unique UNIQUE (name);

CREATE TABLE organization_features (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    feature_flag_id UUID NOT NULL,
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
CREATE TABLE daily_metrics (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    location_id                 UUID,
    staff_id                    UUID,
    service_id                  UUID,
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

-- ============================================================================
-- AUDIT LOGS (PARTITIONED)
-- ============================================================================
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
-- PRODUCTS (POS)
-- ============================================================================
CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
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

CREATE INDEX idx_products_org    ON products(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_sku     ON products(organization_id, sku) WHERE sku IS NOT NULL;
CREATE INDEX idx_products_category ON products(organization_id, category) WHERE deleted_at IS NULL;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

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
    RETURN QUERY SELECT 'opt_out_compliance'::TEXT,
        CASE WHEN COUNT(*) > 0 THEN 'healthy'::TEXT ELSE 'warning'::TEXT END,
        COUNT(*)::TEXT || ' opt-out records (GDPR/TCPA/LGPD)'
    FROM message_opt_outs WHERE is_active;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'feature_flags', 'organization_features', 'daily_metrics',
                     'analytics_events', 'audit_logs', 'products'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;
