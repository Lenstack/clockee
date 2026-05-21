-- ============================================================================
-- MICROSERVICE: payments
-- Version:      002
-- Description:  Row-Level Security for all payment tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 001
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION pay_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION pay_is_privileged()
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

CREATE OR REPLACE FUNCTION pay_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION pay_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION pay_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION pay_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'payment_methods', 'orders', 'order_items', 'payments',
        'refunds', 'platform_transactions', 'payouts', 'invoices',
        'gift_cards', 'promo_codes', 'promo_code_usage',
        'business_rules'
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

-- ── PAYMENT METHODS ─────────────────────────────────────────────────────────
CREATE POLICY pm_select ON payment_methods FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY pm_insert ON payment_methods FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY pm_update ON payment_methods FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── ORDERS ───────────────────────────────────────────────────────────────────
CREATE POLICY orders_select ON orders FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY orders_insert ON orders FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY orders_update ON orders FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── ORDER ITEMS (no organization_id, joined through order) ───────────────────
CREATE POLICY oi_select ON order_items FOR SELECT USING (
    pay_is_privileged()
    OR EXISTS (
        SELECT 1 FROM orders o
        WHERE o.id = order_id
        AND o.organization_id = ANY(pay_current_user_org_ids())
    )
);
CREATE POLICY oi_insert ON order_items FOR INSERT WITH CHECK (
    pay_is_privileged()
    OR EXISTS (
        SELECT 1 FROM orders o
        WHERE o.id = order_id
        AND o.organization_id = ANY(pay_current_user_org_ids())
    )
);

-- ── PAYMENTS ─────────────────────────────────────────────────────────────────
CREATE POLICY payments_select ON payments FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY payments_insert ON payments FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY payments_update ON payments FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY payments_delete ON payments FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── REFUNDS ──────────────────────────────────────────────────────────────────
CREATE POLICY refunds_select ON refunds FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY refunds_insert ON refunds FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY refunds_update ON refunds FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY refunds_delete ON refunds FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── PLATFORM TRANSACTIONS ────────────────────────────────────────────────────
CREATE POLICY platform_tx_select ON platform_transactions FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY platform_tx_insert ON platform_transactions FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY platform_tx_update ON platform_transactions FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY platform_tx_delete ON platform_transactions FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── PAYOUTS ──────────────────────────────────────────────────────────────────
CREATE POLICY payouts_select ON payouts FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY payouts_insert ON payouts FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY payouts_update ON payouts FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── INVOICES ─────────────────────────────────────────────────────────────────
CREATE POLICY invoices_select ON invoices FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY invoices_insert ON invoices FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY invoices_update ON invoices FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY invoices_delete ON invoices FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── GIFT CARDS ───────────────────────────────────────────────────────────────
CREATE POLICY gc_select ON gift_cards FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY gc_insert ON gift_cards FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY gc_update ON gift_cards FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── PROMO CODES ──────────────────────────────────────────────────────────────
CREATE POLICY promo_select ON promo_codes FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY promo_insert ON promo_codes FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY promo_update ON promo_codes FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY promo_delete ON promo_codes FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ── PROMO CODE USAGE (no organization_id, joined through promo code) ─────────
CREATE POLICY pu_select ON promo_code_usage FOR SELECT USING (
    pay_is_privileged()
    OR EXISTS (
        SELECT 1 FROM promo_codes pc
        WHERE pc.id = promo_code_id
        AND pc.organization_id = ANY(pay_current_user_org_ids())
    )
);
CREATE POLICY pu_insert ON promo_code_usage FOR INSERT WITH CHECK (
    pay_is_privileged()
    OR EXISTS (
        SELECT 1 FROM promo_codes pc
        WHERE pc.id = promo_code_id
        AND pc.organization_id = ANY(pay_current_user_org_ids())
    )
);

-- ── STRIPE EVENTS ────────────────────────────────────────────────────────────
-- Stripe events is a webhook audit log with no organization_id.
-- It is excluded from RLS — only service-role webhook handlers write to it.
-- Platform admins access it through the service role only.

-- ── BUSINESS RULES ───────────────────────────────────────────────────────────
CREATE POLICY biz_rules_select ON business_rules FOR SELECT USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY biz_rules_insert ON business_rules FOR INSERT WITH CHECK (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY biz_rules_update ON business_rules FOR UPDATE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);
CREATE POLICY biz_rules_delete ON business_rules FOR DELETE USING (
    pay_is_privileged() OR organization_id = ANY(pay_current_user_org_ids())
);

-- ============================================================================
ANALYZE;
