-- ============================================================================
-- MICROSERVICE: usage
-- Version:      001
-- Description:  Analytics, metrics, and audit trail for any SaaS platform.
--               Covers partitioned analytics events, daily KPI snapshots,
--               AI funnel metrics, security/audit logs, and health checks.
--               All high-volume tables use RANGE partitioning by month.
-- PostgreSQL:   14+
-- Dependencies: organizations service (organization_id referenced)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'usage', md5('usage-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ANALYTICS EVENTS  (partitioned — high-volume append, never updated)
-- Each partition covers one calendar month.
-- ============================================================================
CREATE TABLE analytics_events (
    id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    event_type      TEXT        NOT NULL,
    event_category  TEXT        NOT NULL CHECK (event_category IN (
        'booking', 'payment', 'engagement', 'ai', 'system', 'social',
        'auth', 'subscription', 'notification', 'integration'
    )),
    -- Polymorphic entity reference
    entity_type     TEXT,
    entity_id       UUID,
    -- Actor (user, customer, staff, api_key)
    actor_type      TEXT,
    actor_id        UUID,
    session_id      TEXT,
    ip_address      INET,
    user_agent      TEXT,
    properties      JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_ae_org      ON analytics_events (organization_id, created_at DESC);
CREATE INDEX idx_ae_type     ON analytics_events (event_type, created_at DESC);
CREATE INDEX idx_ae_entity   ON analytics_events (entity_type, entity_id, created_at DESC)
    WHERE entity_id IS NOT NULL;
CREATE INDEX idx_ae_category ON analytics_events (event_category, created_at DESC);
CREATE INDEX idx_ae_actor    ON analytics_events (actor_type, actor_id, created_at DESC)
    WHERE actor_id IS NOT NULL;
CREATE INDEX idx_ae_brin     ON analytics_events USING BRIN (created_at);
CREATE INDEX idx_ae_props    ON analytics_events USING GIN (properties);

COMMENT ON TABLE analytics_events IS
    'Append-only event stream. Partitioned monthly. Never UPDATE/DELETE rows.';

-- ============================================================================
-- DAILY METRICS  (materialized KPI snapshot per org/location/staff/service)
-- ============================================================================
CREATE TABLE daily_metrics (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID        NOT NULL,
    -- Optional dimensional breakdown (NULL = org-level aggregate)
    location_id                 UUID,
    staff_id                    UUID,
    service_id                  UUID,
    metric_date                 DATE        NOT NULL,

    -- Bookings
    total_bookings              INT         NOT NULL DEFAULT 0 CHECK (total_bookings >= 0),
    completed_bookings          INT         NOT NULL DEFAULT 0,
    cancelled_bookings          INT         NOT NULL DEFAULT 0,
    no_show_bookings            INT         NOT NULL DEFAULT 0,
    rescheduled_bookings        INT         NOT NULL DEFAULT 0,

    -- Revenue
    gross_revenue               NUMERIC(12,2) NOT NULL DEFAULT 0,
    refunded_amount             NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_revenue                 NUMERIC(12,2) GENERATED ALWAYS AS
        (gross_revenue - refunded_amount) STORED,

    -- Customers
    new_customers               INT         NOT NULL DEFAULT 0,
    returning_customers         INT         NOT NULL DEFAULT 0,

    -- Channel / funnel
    booking_page_views          INT         NOT NULL DEFAULT 0,
    booking_page_conversions    INT         NOT NULL DEFAULT 0,
    booking_conversion_rate     NUMERIC(5,2) GENERATED ALWAYS AS (
        CASE WHEN booking_page_views > 0
             THEN ROUND(booking_page_conversions::NUMERIC / booking_page_views * 100, 2)
             ELSE 0 END
    ) STORED,

    -- AI
    ai_conversations            INT         NOT NULL DEFAULT 0,
    ai_bookings                 INT         NOT NULL DEFAULT 0,
    ai_escalations              INT         NOT NULL DEFAULT 0,
    ai_avg_confidence           NUMERIC(3,2),

    -- Waitlist
    waitlist_joins              INT         NOT NULL DEFAULT 0,
    waitlist_conversions        INT         NOT NULL DEFAULT 0,

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT daily_metrics_unique
        UNIQUE NULLS NOT DISTINCT (organization_id, location_id, staff_id, service_id, metric_date)
);

CREATE INDEX idx_daily_org      ON daily_metrics (organization_id, metric_date DESC);
CREATE INDEX idx_daily_date     ON daily_metrics (metric_date DESC);
CREATE INDEX idx_daily_location ON daily_metrics (location_id, metric_date DESC) WHERE location_id IS NOT NULL;
CREATE INDEX idx_daily_staff    ON daily_metrics (staff_id, metric_date DESC) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_daily_brin     ON daily_metrics USING BRIN (metric_date);

-- ============================================================================
-- AI BOOKING ANALYTICS  (per channel, per day — separate from daily_metrics
--                        for finer AI funnel granularity)
-- ============================================================================
CREATE TABLE ai_booking_analytics (
    id                          UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID    NOT NULL,
    channel                     TEXT    NOT NULL,   -- 'whatsapp', 'instagram', etc.
    metric_date                 DATE    NOT NULL,

    -- Funnel
    conversations_started       INT     NOT NULL DEFAULT 0,
    booking_intents_detected    INT     NOT NULL DEFAULT 0,
    sessions_started            INT     NOT NULL DEFAULT 0,
    sessions_confirmed          INT     NOT NULL DEFAULT 0,
    sessions_abandoned          INT     NOT NULL DEFAULT 0,
    sessions_escalated          INT     NOT NULL DEFAULT 0,

    -- Quality
    avg_steps_to_booking        NUMERIC(4,2),
    avg_session_duration_sec    INT,
    avg_ai_confidence           NUMERIC(3,2) CHECK (avg_ai_confidence BETWEEN 0 AND 1),
    total_tool_calls            INT     NOT NULL DEFAULT 0,
    failed_tool_calls           INT     NOT NULL DEFAULT 0,

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_ba_unique UNIQUE (organization_id, channel, metric_date)
);

CREATE INDEX idx_ai_ba_org     ON ai_booking_analytics (organization_id, metric_date DESC);
CREATE INDEX idx_ai_ba_channel ON ai_booking_analytics (organization_id, channel, metric_date DESC);

-- ============================================================================
-- AUDIT LOGS  (partitioned — compliance-grade, immutable)
-- ============================================================================
CREATE TABLE audit_logs (
    id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID,
    user_id         UUID,
    -- Action verb
    action          TEXT        NOT NULL CHECK (action IN (
        'create', 'update', 'delete', 'view', 'export',
        'login', 'logout', 'invite', 'revoke', 'approve', 'reject'
    )),
    entity_type     TEXT        NOT NULL,
    entity_id       UUID        NOT NULL,
    -- Diff
    old_data        JSONB,
    new_data        JSONB,
    changes         JSONB,
    -- Context
    ip_address      INET,
    user_agent      TEXT,
    session_id      TEXT,
    request_id      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_audit_org    ON audit_logs (organization_id, created_at DESC);
CREATE INDEX idx_audit_user   ON audit_logs (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_entity ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs (action, created_at DESC);
CREATE INDEX idx_audit_brin   ON audit_logs USING BRIN (created_at);

COMMENT ON TABLE audit_logs IS
    'Compliance-grade audit trail. Append-only. Partitioned monthly. NEVER modify rows.';

-- ============================================================================
-- SERVICE HEALTH SNAPSHOTS  (time-series for monitoring)
-- ============================================================================
CREATE TABLE service_health_snapshots (
    id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    service_name    TEXT        NOT NULL,
    status          TEXT        NOT NULL CHECK (status IN ('healthy', 'degraded', 'down')),
    latency_p50_ms  INT,
    latency_p95_ms  INT,
    latency_p99_ms  INT,
    error_rate_pct  NUMERIC(5,2),
    active_conns    INT,
    details         JSONB       NOT NULL DEFAULT '{}'::JSONB,
    measured_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, measured_at)
) PARTITION BY RANGE (measured_at);

CREATE INDEX idx_health_service ON service_health_snapshots (service_name, measured_at DESC);
CREATE INDEX idx_health_status  ON service_health_snapshots (status, measured_at DESC)
    WHERE status != 'healthy';
CREATE INDEX idx_health_brin    ON service_health_snapshots USING BRIN (measured_at);

-- ============================================================================
-- FEATURE USAGE TRACKING  (which features are actually used per org)
-- ============================================================================
CREATE TABLE feature_usage (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID    NOT NULL,
    feature_key     TEXT    NOT NULL,
    first_used_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    use_count       BIGINT  NOT NULL DEFAULT 1 CHECK (use_count >= 1),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT feature_usage_unique UNIQUE (organization_id, feature_key)
);

CREATE INDEX idx_feature_usage_org  ON feature_usage (organization_id);
CREATE INDEX idx_feature_usage_key  ON feature_usage (feature_key, last_used_at DESC);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION usage_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Create monthly partitions for all partitioned tables (run via pg_cron)
CREATE OR REPLACE FUNCTION usage_create_monthly_partitions()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    sd  DATE; ed DATE; pn TEXT;
    tables TEXT[] := ARRAY['analytics_events', 'audit_logs', 'service_health_snapshots'];
    t   TEXT;
BEGIN
    FOR i IN 0..2 LOOP
        sd := DATE_TRUNC('month', NOW() + (i || ' months')::INTERVAL)::DATE;
        ed := (sd + INTERVAL '1 month')::DATE;

        FOREACH t IN ARRAY tables LOOP
            pn := t || '_' || TO_CHAR(sd, 'YYYY_MM');
            IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
                EXECUTE format(
                    'CREATE TABLE %I PARTITION OF %I FOR VALUES FROM (%L) TO (%L)',
                    pn, t, sd, ed
                );
            END IF;
        END LOOP;
    END LOOP;
    RETURN 'Monthly partitions created for: ' || array_to_string(tables, ', ');
END;
$$;

-- Upsert daily metrics for an org (idempotent)
CREATE OR REPLACE FUNCTION usage_upsert_daily_metric(
    p_org_id        UUID,
    p_date          DATE,
    p_metric_json   JSONB       -- {"total_bookings": 1, "gross_revenue": 50.00, ...}
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    INSERT INTO daily_metrics (organization_id, metric_date)
    VALUES (p_org_id, p_date)
    ON CONFLICT (organization_id, location_id, staff_id, service_id, metric_date)
    DO NOTHING;

    -- Increment each supplied metric using dynamic SQL
    -- Application layer should call specific column updates for type safety
    UPDATE daily_metrics
    SET
        total_bookings       = total_bookings       + COALESCE((p_metric_json->>'total_bookings')::INT, 0),
        completed_bookings   = completed_bookings   + COALESCE((p_metric_json->>'completed_bookings')::INT, 0),
        cancelled_bookings   = cancelled_bookings   + COALESCE((p_metric_json->>'cancelled_bookings')::INT, 0),
        no_show_bookings     = no_show_bookings     + COALESCE((p_metric_json->>'no_show_bookings')::INT, 0),
        gross_revenue        = gross_revenue        + COALESCE((p_metric_json->>'gross_revenue')::NUMERIC, 0),
        refunded_amount      = refunded_amount      + COALESCE((p_metric_json->>'refunded_amount')::NUMERIC, 0),
        new_customers        = new_customers        + COALESCE((p_metric_json->>'new_customers')::INT, 0),
        returning_customers  = returning_customers  + COALESCE((p_metric_json->>'returning_customers')::INT, 0),
        ai_conversations     = ai_conversations     + COALESCE((p_metric_json->>'ai_conversations')::INT, 0),
        ai_bookings          = ai_bookings          + COALESCE((p_metric_json->>'ai_bookings')::INT, 0),
        ai_escalations       = ai_escalations       + COALESCE((p_metric_json->>'ai_escalations')::INT, 0),
        updated_at           = NOW()
    WHERE organization_id = p_org_id
      AND metric_date     = p_date
      AND location_id IS NULL
      AND staff_id   IS NULL
      AND service_id IS NULL;
END;
$$;

-- Track feature usage (upsert)
CREATE OR REPLACE FUNCTION usage_track_feature(
    p_org_id        UUID,
    p_feature_key   TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    INSERT INTO feature_usage (organization_id, feature_key, first_used_at, last_used_at, use_count)
    VALUES (p_org_id, p_feature_key, NOW(), NOW(), 1)
    ON CONFLICT (organization_id, feature_key)
    DO UPDATE SET last_used_at = NOW(),
                  use_count    = feature_usage.use_count + 1,
                  updated_at   = NOW();
END;
$$;

-- Drop old partitions beyond retention window
CREATE OR REPLACE FUNCTION usage_drop_old_partitions(
    p_retention_months  INT     DEFAULT 24,
    p_dry_run           BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (partition_name TEXT, action TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    cutoff_date DATE;
    r           RECORD;
BEGIN
    cutoff_date := DATE_TRUNC('month', NOW() - (p_retention_months || ' months')::INTERVAL)::DATE;

    FOR r IN
        SELECT schemaname, tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND (tablename LIKE 'analytics_events_%'
               OR tablename LIKE 'audit_logs_%'
               OR tablename LIKE 'service_health_snapshots_%')
          AND SUBSTRING(tablename FROM '.+_(\d{4}_\d{2})$') IS NOT NULL
          AND TO_DATE(SUBSTRING(tablename FROM '.+_(\d{4}_\d{2})$'), 'YYYY_MM') < cutoff_date
    LOOP
        IF p_dry_run THEN
            RETURN QUERY SELECT r.tablename, 'would drop'::TEXT;
        ELSE
            EXECUTE format('DROP TABLE IF EXISTS %I', r.tablename);
            RETURN QUERY SELECT r.tablename, 'dropped'::TEXT;
        END IF;
    END LOOP;
END;
$$;

-- Health check function (returns current system state)
CREATE OR REPLACE FUNCTION usage_health_check()
RETURNS TABLE (
    check_name  TEXT,
    status      TEXT,
    details     TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    -- DB connections
    RETURN QUERY
    SELECT 'db_connections'::TEXT,
        CASE WHEN COUNT(*) < 80 THEN 'healthy' ELSE 'warning' END,
        COUNT(*)::TEXT || ' active connections'
    FROM pg_stat_activity WHERE state = 'active';

    -- Table bloat
    RETURN QUERY
    SELECT 'table_bloat'::TEXT,
        CASE WHEN COUNT(*) = 0 THEN 'healthy' ELSE 'warning' END,
        COUNT(*)::TEXT || ' tables with >20% dead tuples'
    FROM pg_stat_user_tables
    WHERE n_dead_tup > 1000
      AND ROUND(n_dead_tup * 100.0 / NULLIF(n_live_tup + n_dead_tup, 0), 2) > 20;

    -- Long-running queries
    RETURN QUERY
    SELECT 'long_queries'::TEXT,
        CASE WHEN COUNT(*) = 0 THEN 'healthy' ELSE 'warning' END,
        COUNT(*)::TEXT || ' queries running > 5 minutes'
    FROM pg_stat_activity
    WHERE state = 'active'
      AND NOW() - query_start > INTERVAL '5 minutes';

    -- Missing current-month partitions
    RETURN QUERY
    SELECT 'partitions_current_month'::TEXT,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_tables
                WHERE tablename = 'analytics_events_' || TO_CHAR(NOW(), 'YYYY_MM')
            ) THEN 'healthy' ELSE 'critical'
        END,
        'analytics_events partition for ' || TO_CHAR(NOW(), 'YYYY-MM');
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'daily_metrics', 'ai_booking_analytics', 'feature_usage'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION usage_set_updated_at();',
            t
        );
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_daily_revenue_trend AS
SELECT
    organization_id,
    metric_date,
    gross_revenue,
    refunded_amount,
    net_revenue,
    total_bookings,
    completed_bookings,
    ROUND(completed_bookings::NUMERIC / NULLIF(total_bookings, 0) * 100, 1) AS completion_rate_pct,
    SUM(gross_revenue) OVER (
        PARTITION BY organization_id
        ORDER BY metric_date
        ROWS BETWEEN 29 PRECEDING AND CURRENT ROW
    ) AS rolling_30d_revenue
FROM daily_metrics
WHERE location_id IS NULL AND staff_id IS NULL AND service_id IS NULL
ORDER BY organization_id, metric_date DESC;

CREATE OR REPLACE VIEW v_ai_funnel_summary AS
SELECT
    organization_id,
    channel,
    metric_date,
    conversations_started,
    sessions_started,
    sessions_confirmed,
    sessions_abandoned,
    ROUND(sessions_confirmed::NUMERIC / NULLIF(sessions_started, 0) * 100, 2) AS conversion_rate_pct,
    ROUND(sessions_abandoned::NUMERIC / NULLIF(sessions_started, 0) * 100, 2) AS abandonment_rate_pct,
    avg_ai_confidence,
    CASE WHEN total_tool_calls > 0
         THEN ROUND(failed_tool_calls::NUMERIC / total_tool_calls * 100, 2)
         ELSE 0 END AS tool_failure_rate_pct
FROM ai_booking_analytics
ORDER BY metric_date DESC, organization_id;

CREATE OR REPLACE VIEW v_feature_adoption AS
SELECT
    feature_key,
    COUNT(DISTINCT organization_id)         AS orgs_using,
    SUM(use_count)                          AS total_uses,
    AVG(use_count)::NUMERIC(10,1)           AS avg_uses_per_org,
    MAX(last_used_at)                       AS last_used_globally,
    MIN(first_used_at)                      AS first_used_globally
FROM feature_usage
GROUP BY feature_key
ORDER BY total_uses DESC;

CREATE OR REPLACE VIEW v_org_kpi_snapshot AS
SELECT
    dm.organization_id,
    dm.metric_date,
    dm.total_bookings,
    dm.completed_bookings,
    dm.gross_revenue,
    dm.net_revenue,
    dm.new_customers,
    dm.returning_customers,
    dm.ai_conversations,
    dm.ai_bookings,
    ROUND(dm.ai_bookings::NUMERIC / NULLIF(dm.ai_conversations, 0) * 100, 2) AS ai_conversion_pct,
    dm.booking_conversion_rate
FROM daily_metrics dm
WHERE dm.location_id IS NULL
  AND dm.staff_id    IS NULL
  AND dm.service_id  IS NULL
  AND dm.metric_date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY dm.organization_id, dm.metric_date DESC;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE daily_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY daily_metrics_isolation ON daily_metrics FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE ai_booking_analytics ENABLE ROW LEVEL SECURITY;
CREATE POLICY ai_ba_isolation ON ai_booking_analytics FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_isolation ON audit_logs FOR SELECT
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY analytics_events_isolation ON analytics_events FOR SELECT
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE feature_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY feature_usage_isolation ON feature_usage FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ANALYZE;

COMMIT;
