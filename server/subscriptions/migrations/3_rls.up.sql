-- ============================================================================
-- MICROSERVICE: subscriptions
-- Version:      003
-- Description:  Row-Level Security for all subscription & billing tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 002
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION subs_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION subs_is_privileged()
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

CREATE OR REPLACE FUNCTION subs_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION subs_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION subs_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION subs_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'subscriptions', 'subscription_events', 'packages',
        'customer_packages', 'package_usage', 'memberships',
        'membership_benefits', 'customer_memberships',
        'usage_metrics', 'promo_codes', 'promo_code_redemptions'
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

-- ── SUBSCRIPTIONS ─────────────────────────────────────────────────────────────
CREATE POLICY subs_select ON subscriptions FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY subs_insert ON subscriptions FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY subs_update ON subscriptions FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY subs_delete ON subscriptions FOR DELETE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── SUBSCRIPTION EVENTS (no org_id, joined through subscriptions) ─────────────
CREATE POLICY sub_events_select ON subscription_events FOR SELECT USING (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM subscriptions s
        WHERE s.id = subscription_id
        AND s.organization_id = ANY(subs_current_user_org_ids())
    )
);
CREATE POLICY sub_events_insert ON subscription_events FOR INSERT WITH CHECK (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM subscriptions s
        WHERE s.id = subscription_id
        AND s.organization_id = ANY(subs_current_user_org_ids())
    )
);
CREATE POLICY sub_events_update ON subscription_events FOR UPDATE USING (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM subscriptions s
        WHERE s.id = subscription_id
        AND s.organization_id = ANY(subs_current_user_org_ids())
    )
);

-- ── PACKAGES ──────────────────────────────────────────────────────────────────
CREATE POLICY packages_select ON packages FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY packages_insert ON packages FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY packages_update ON packages FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY packages_delete ON packages FOR DELETE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── CUSTOMER PACKAGES ─────────────────────────────────────────────────────────
CREATE POLICY cust_pkg_select ON customer_packages FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY cust_pkg_insert ON customer_packages FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY cust_pkg_update ON customer_packages FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── PACKAGE USAGE (no org_id, joined through customer_packages) ───────────────
CREATE POLICY pkg_usage_select ON package_usage FOR SELECT USING (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM customer_packages cp
        JOIN packages p ON cp.package_id = p.id
        WHERE cp.id = customer_package_id
        AND p.organization_id = ANY(subs_current_user_org_ids())
    )
);
CREATE POLICY pkg_usage_insert ON package_usage FOR INSERT WITH CHECK (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM customer_packages cp
        JOIN packages p ON cp.package_id = p.id
        WHERE cp.id = customer_package_id
        AND p.organization_id = ANY(subs_current_user_org_ids())
    )
);

-- ── MEMBERSHIPS ───────────────────────────────────────────────────────────────
CREATE POLICY memberships_select ON memberships FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY memberships_insert ON memberships FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY memberships_update ON memberships FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY memberships_delete ON memberships FOR DELETE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── MEMBERSHIP BENEFITS (no org_id, joined through memberships) ───────────────
CREATE POLICY mb_select ON membership_benefits FOR SELECT USING (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM memberships m
        WHERE m.id = membership_id
        AND m.organization_id = ANY(subs_current_user_org_ids())
    )
);
CREATE POLICY mb_insert ON membership_benefits FOR INSERT WITH CHECK (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM memberships m
        WHERE m.id = membership_id
        AND m.organization_id = ANY(subs_current_user_org_ids())
    )
);
CREATE POLICY mb_update ON membership_benefits FOR UPDATE USING (
    subs_is_privileged()
    OR EXISTS (
        SELECT 1 FROM memberships m
        WHERE m.id = membership_id
        AND m.organization_id = ANY(subs_current_user_org_ids())
    )
);

-- ── CUSTOMER MEMBERSHIPS ──────────────────────────────────────────────────────
CREATE POLICY cust_mem_select ON customer_memberships FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY cust_mem_insert ON customer_memberships FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY cust_mem_update ON customer_memberships FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── USAGE METRICS ─────────────────────────────────────────────────────────────
CREATE POLICY um_select ON usage_metrics FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY um_insert ON usage_metrics FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY um_update ON usage_metrics FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── PROMO CODES ───────────────────────────────────────────────────────────────
CREATE POLICY pc_select ON promo_codes FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY pc_insert ON promo_codes FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY pc_update ON promo_codes FOR UPDATE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY pc_delete ON promo_codes FOR DELETE USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ── PROMO CODE REDEMPTIONS ────────────────────────────────────────────────────
CREATE POLICY pcr_select ON promo_code_redemptions FOR SELECT USING (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);
CREATE POLICY pcr_insert ON promo_code_redemptions FOR INSERT WITH CHECK (
    subs_is_privileged() OR organization_id = ANY(subs_current_user_org_ids())
);

-- ============================================================================
-- PLANS & PLAN FEATURES are global catalog tables (no organization_id).
-- They are intentionally excluded from RLS — any authenticated user can
-- browse available plans. If per-org plan visibility is needed, add a
-- separate visibility table and policy.
-- ============================================================================

ANALYZE;
