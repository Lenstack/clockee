-- ============================================================================
-- MICROSERVICE: usage
-- Version:      002
-- Description:  Subscription usage tracking table for metered billing.
--               Tracks metric values per organization with period-based
--               resets and plan limits.
-- PostgreSQL:   14+
-- ============================================================================

BEGIN;

-- ============================================================================
-- USAGE METRICS  (subscription metered billing)
-- ============================================================================
CREATE TABLE usage_metrics (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    metric_key      TEXT        NOT NULL,   -- e.g. 'api_calls', 'bookings', 'ai_messages'
    value           INT         NOT NULL DEFAULT 0 CHECK (value >= 0),
    limit_value     INT,                    -- NULL = unlimited
    period_start    TIMESTAMPTZ NOT NULL,
    period_end      TIMESTAMPTZ NOT NULL,
    last_reset_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT usage_metrics_unique UNIQUE (organization_id, metric_key, period_start)
);

CREATE INDEX idx_usage_metrics_org     ON usage_metrics (organization_id, metric_key);
CREATE INDEX idx_usage_metrics_period  ON usage_metrics (period_start DESC, period_end DESC);
CREATE INDEX idx_usage_metrics_key     ON usage_metrics (metric_key, organization_id);

COMMENT ON TABLE usage_metrics IS
    'Tracks subscription usage for metered billing. One row per (org, metric_key, period).';

-- ============================================================================
-- TRIGGERS
-- ============================================================================
CREATE TRIGGER trg_usage_metrics_updated_at
    BEFORE UPDATE ON usage_metrics
    FOR EACH ROW
    EXECUTE FUNCTION usage_set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE usage_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY usage_metrics_isolation ON usage_metrics FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ANALYZE;

COMMIT;
