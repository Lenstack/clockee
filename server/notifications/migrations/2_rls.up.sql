-- ============================================================================
-- MICROSERVICE: notifications
-- Version:      002
-- Description:  Row-Level Security for all notification tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 001
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION notif_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION notif_is_privileged()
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

CREATE OR REPLACE FUNCTION notif_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION notif_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION notif_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION notif_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'communication_templates', 'notification_preferences',
        'notification_schedules', 'notifications', 'notification_log',
        'push_device_tokens'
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

-- ── COMMUNICATION TEMPLATES ───────────────────────────────────────────────────
CREATE POLICY tmpl_select ON communication_templates FOR SELECT USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY tmpl_insert ON communication_templates FOR INSERT WITH CHECK (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY tmpl_update ON communication_templates FOR UPDATE USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY tmpl_delete ON communication_templates FOR DELETE USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);

-- ── NOTIFICATION PREFERENCES ──────────────────────────────────────────────────
CREATE POLICY prefs_select ON notification_preferences FOR SELECT USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY prefs_insert ON notification_preferences FOR INSERT WITH CHECK (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY prefs_update ON notification_preferences FOR UPDATE USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);

-- ── NOTIFICATION SCHEDULES ────────────────────────────────────────────────────
CREATE POLICY sched_select ON notification_schedules FOR SELECT USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY sched_insert ON notification_schedules FOR INSERT WITH CHECK (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY sched_update ON notification_schedules FOR UPDATE USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
CREATE POLICY sched_delete ON notification_schedules FOR DELETE USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);

-- ── NOTIFICATIONS (in-app) ────────────────────────────────────────────────────
-- organization_id is NULLable — some notifications are user-wide (not org-scoped).
-- For org-scoped notifications, restrict by org. For user-wide, restrict by user_id.
CREATE POLICY notif_select ON notifications FOR SELECT USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR (
        organization_id IS NULL
        AND user_id = notif_current_uid()
    )
);
CREATE POLICY notif_insert ON notifications FOR INSERT WITH CHECK (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
);
CREATE POLICY notif_update ON notifications FOR UPDATE USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR user_id = notif_current_uid()
);
CREATE POLICY notif_delete ON notifications FOR DELETE USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR user_id = notif_current_uid()
);

-- ── NOTIFICATION LOG (append-only) ────────────────────────────────────────────
CREATE POLICY notif_log_select ON notification_log FOR SELECT USING (
    notif_is_privileged() OR organization_id = ANY(notif_current_user_org_ids())
);
-- Insert is service-only (notification workers), covered by is_privileged
CREATE POLICY notif_log_insert ON notification_log FOR INSERT WITH CHECK (
    notif_is_privileged()
);

-- ── PUSH DEVICE TOKENS ────────────────────────────────────────────────────────
-- organization_id is NULLable — tokens may be personal (no org) or org-scoped.
CREATE POLICY push_select ON push_device_tokens FOR SELECT USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR (
        organization_id IS NULL
        AND user_id = notif_current_uid()
    )
);
CREATE POLICY push_insert ON push_device_tokens FOR INSERT WITH CHECK (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR user_id = notif_current_uid()
);
CREATE POLICY push_update ON push_device_tokens FOR UPDATE USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR user_id = notif_current_uid()
);
CREATE POLICY push_delete ON push_device_tokens FOR DELETE USING (
    notif_is_privileged()
    OR (
        organization_id IS NOT NULL
        AND organization_id = ANY(notif_current_user_org_ids())
    )
    OR user_id = notif_current_uid()
);

ANALYZE;
