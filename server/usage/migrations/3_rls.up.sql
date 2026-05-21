-- ============================================================================
-- MICROSERVICE: usage
-- Version:      003
-- Description:  Row-Level Security for all usage & analytics tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 002
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION usage_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION usage_is_privileged()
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

CREATE OR REPLACE FUNCTION usage_current_user_org_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT COALESCE(
        (SELECT array_agg(trim(x)::UUID)
         FROM unnest(string_to_array(NULLIF(current_setting('app.current_user_org_ids', true), ''), ',')) AS x
         WHERE trim(x) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
        ARRAY[]::UUID[]
    );
$$;

-- ============================================================================
-- GRANTS
-- ============================================================================
GRANT EXECUTE ON FUNCTION usage_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION usage_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION usage_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'analytics_events', 'daily_metrics', 'ai_booking_analytics',
        'audit_logs', 'feature_usage', 'usage_metrics'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE IF EXISTS %I ENABLE ROW LEVEL SECURITY;', t);
        EXECUTE format('ALTER TABLE IF EXISTS %I FORCE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- ── ANALYTICS EVENTS (append-only) ────────────────────────────────────────────
CREATE POLICY ae_select ON analytics_events FOR SELECT USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
-- Insert is service-only (event pipeline), covered by is_privileged
CREATE POLICY ae_insert ON analytics_events FOR INSERT WITH CHECK (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);

-- ── DAILY METRICS ─────────────────────────────────────────────────────────────
CREATE POLICY dm_select ON daily_metrics FOR SELECT USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY dm_insert ON daily_metrics FOR INSERT WITH CHECK (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY dm_update ON daily_metrics FOR UPDATE USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);

-- ── AI BOOKING ANALYTICS ──────────────────────────────────────────────────────
CREATE POLICY aba_select ON ai_booking_analytics FOR SELECT USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY aba_insert ON ai_booking_analytics FOR INSERT WITH CHECK (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY aba_update ON ai_booking_analytics FOR UPDATE USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);

-- ── AUDIT LOGS (append-only, NOT NULL organization_id) ────────────────────────
-- organization_id is NULLable — system-level actions may not have an org.
-- For org-scoped entries, restrict by org. For system-wide, allow privileged only.
CREATE POLICY audit_select ON audit_logs FOR SELECT USING (
    usage_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(usage_current_user_org_ids())
    )
);
-- Insert is service-only (audit pipeline), covered by is_privileged
CREATE POLICY audit_insert ON audit_logs FOR INSERT WITH CHECK (
    usage_is_privileged()
);

-- ── FEATURE USAGE ─────────────────────────────────────────────────────────────
CREATE POLICY fu_select ON feature_usage FOR SELECT USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY fu_insert ON feature_usage FOR INSERT WITH CHECK (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY fu_update ON feature_usage FOR UPDATE USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);

-- ── USAGE METRICS (subscription metered billing) ──────────────────────────────
CREATE POLICY um_select ON usage_metrics FOR SELECT USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY um_insert ON usage_metrics FOR INSERT WITH CHECK (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);
CREATE POLICY um_update ON usage_metrics FOR UPDATE USING (
    usage_is_privileged() OR organization_id = ANY(usage_current_user_org_ids())
);

-- ============================================================================
-- SERVICE HEALTH SNAPSHOTS are platform-level (no organization_id).
-- They are intentionally excluded from RLS — only the monitoring service
-- and super_admins need access, controlled at the application layer.
-- ============================================================================

ANALYZE;
