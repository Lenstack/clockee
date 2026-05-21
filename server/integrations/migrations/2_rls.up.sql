-- ============================================================================
-- MICROSERVICE: integrations
-- Version:      002
-- Description:  Row-Level Security for all integration tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 001
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION intg_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION intg_is_privileged()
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

CREATE OR REPLACE FUNCTION intg_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION intg_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION intg_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION intg_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'integrations', 'integration_sync_logs',
        'calendar_connections', 'calendar_events',
        'social_channel_configs', 'whatsapp_templates',
        'video_meeting_configs'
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

-- ── INTEGRATIONS ──────────────────────────────────────────────────────────────
CREATE POLICY intg_select ON integrations FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY intg_insert ON integrations FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY intg_update ON integrations FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY intg_delete ON integrations FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

-- ── INTEGRATION SYNC LOGS (no org_id, joined through integrations) ────────────
CREATE POLICY isl_select ON integration_sync_logs FOR SELECT USING (
    intg_is_privileged()
    OR EXISTS (
        SELECT 1 FROM integrations i
        WHERE i.id = integration_id
        AND i.organization_id = ANY(intg_current_user_org_ids())
    )
);
-- Insert is service-only (sync workers), covered by is_privileged
CREATE POLICY isl_insert ON integration_sync_logs FOR INSERT WITH CHECK (
    intg_is_privileged()
);

-- ── CALENDAR CONNECTIONS ──────────────────────────────────────────────────────
CREATE POLICY cal_conn_select ON calendar_connections FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_conn_insert ON calendar_connections FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_conn_update ON calendar_connections FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_conn_delete ON calendar_connections FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

-- ── CALENDAR EVENTS ───────────────────────────────────────────────────────────
CREATE POLICY cal_events_select ON calendar_events FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_events_insert ON calendar_events FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_events_update ON calendar_events FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY cal_events_delete ON calendar_events FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

-- ── SOCIAL CHANNEL CONFIGS ────────────────────────────────────────────────────
CREATE POLICY soc_cfg_select ON social_channel_configs FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY soc_cfg_insert ON social_channel_configs FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY soc_cfg_update ON social_channel_configs FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY soc_cfg_delete ON social_channel_configs FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

-- ── WHATSAPP TEMPLATES ────────────────────────────────────────────────────────
CREATE POLICY wa_tmpl_select ON whatsapp_templates FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY wa_tmpl_insert ON whatsapp_templates FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY wa_tmpl_update ON whatsapp_templates FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY wa_tmpl_delete ON whatsapp_templates FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

-- ── VIDEO MEETING CONFIGS ─────────────────────────────────────────────────────
CREATE POLICY video_cfg_select ON video_meeting_configs FOR SELECT USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY video_cfg_insert ON video_meeting_configs FOR INSERT WITH CHECK (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY video_cfg_update ON video_meeting_configs FOR UPDATE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);
CREATE POLICY video_cfg_delete ON video_meeting_configs FOR DELETE USING (
    intg_is_privileged() OR organization_id = ANY(intg_current_user_org_ids())
);

ANALYZE;
