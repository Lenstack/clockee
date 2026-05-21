-- ============================================================================
-- MICROSERVICE: customers
-- Version:      003
-- Description:  Row-Level Security for all customer tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migrations 001-002
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION cust_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION cust_is_privileged()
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

CREATE OR REPLACE FUNCTION cust_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION cust_current_uid()           TO PUBLIC;
GRANT EXECUTE ON FUNCTION cust_is_privileged()         TO PUBLIC;
GRANT EXECUTE ON FUNCTION cust_current_user_org_ids()  TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'customers', 'customer_notes', 'client_portal_tokens',
        'message_opt_outs', 'loyalty_ledger', 'referrals',
        'customer_tag_catalog', 'customer_tag_assignments',
        'customer_memberships', 'customer_packages'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- ── CUSTOMERS ────────────────────────────────────────────────────────────────
CREATE POLICY customers_select ON customers FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY customers_insert ON customers FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY customers_update ON customers FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY customers_delete ON customers FOR DELETE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── CUSTOMER NOTES ──────────────────────────────────────────────────────────
CREATE POLICY cust_notes_select ON customer_notes FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cust_notes_insert ON customer_notes FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cust_notes_update ON customer_notes FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cust_notes_delete ON customer_notes FOR DELETE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── CLIENT PORTAL TOKENS ────────────────────────────────────────────────────
CREATE POLICY portal_tokens_select ON client_portal_tokens FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY portal_tokens_insert ON client_portal_tokens FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── MESSAGE OPT-OUTS ─────────────────────────────────────────────────────────
CREATE POLICY opt_outs_select ON message_opt_outs FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY opt_outs_insert ON message_opt_outs FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY opt_outs_update ON message_opt_outs FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── LOYALTY LEDGER ──────────────────────────────────────────────────────────
-- Append-only ledger; UPDATE only by service
CREATE POLICY loyalty_select ON loyalty_ledger FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY loyalty_insert ON loyalty_ledger FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── REFERRALS ────────────────────────────────────────────────────────────────
CREATE POLICY referrals_select ON referrals FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY referrals_insert ON referrals FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY referrals_update ON referrals FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── CUSTOMER TAG CATALOG ─────────────────────────────────────────────────────
CREATE POLICY tag_catalog_select ON customer_tag_catalog FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY tag_catalog_insert ON customer_tag_catalog FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY tag_catalog_update ON customer_tag_catalog FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY tag_catalog_delete ON customer_tag_catalog FOR DELETE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── CUSTOMER TAG ASSIGNMENTS (no organization_id, joined through tag) ────────
CREATE POLICY tag_assign_select ON customer_tag_assignments FOR SELECT USING (
    cust_is_privileged()
    OR EXISTS (
        SELECT 1 FROM customer_tag_catalog tc
        WHERE tc.id = tag_id
        AND tc.organization_id = ANY(cust_current_user_org_ids())
    )
);
CREATE POLICY tag_assign_insert ON customer_tag_assignments FOR INSERT WITH CHECK (
    cust_is_privileged()
    OR EXISTS (
        SELECT 1 FROM customer_tag_catalog tc
        WHERE tc.id = tag_id
        AND tc.organization_id = ANY(cust_current_user_org_ids())
    )
);
CREATE POLICY tag_assign_delete ON customer_tag_assignments FOR DELETE USING (
    cust_is_privileged()
    OR EXISTS (
        SELECT 1 FROM customer_tag_catalog tc
        WHERE tc.id = tag_id
        AND tc.organization_id = ANY(cust_current_user_org_ids())
    )
);

-- ── CUSTOMER MEMBERSHIPS ─────────────────────────────────────────────────────
CREATE POLICY cm_select ON customer_memberships FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cm_insert ON customer_memberships FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cm_update ON customer_memberships FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cm_delete ON customer_memberships FOR DELETE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ── CUSTOMER PACKAGES ────────────────────────────────────────────────────────
CREATE POLICY cp_select ON customer_packages FOR SELECT USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cp_insert ON customer_packages FOR INSERT WITH CHECK (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cp_update ON customer_packages FOR UPDATE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);
CREATE POLICY cp_delete ON customer_packages FOR DELETE USING (
    cust_is_privileged() OR organization_id = ANY(cust_current_user_org_ids())
);

-- ============================================================================
ANALYZE;
