-- ============================================================================
-- MICROSERVICE: payments
-- Version:      001
-- Description:  Production-grade payment ledger for any SaaS platform.
--               Covers payment methods, orders, payments, refunds,
--               platform fee split, invoices, gift cards, promo codes,
--               idempotent Stripe event processing, and business rules.
--               All Stripe/Square identifiers referenced by ID only.
-- PostgreSQL:   14+
-- Dependencies: organizations, customers services
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'payments', md5('payments-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE payment_status AS ENUM (
    'pending', 'processing', 'authorized', 'captured', 'succeeded',
    'failed', 'cancelled', 'refunded', 'partially_refunded',
    'requires_action', 'disputed'
);

CREATE TYPE payment_method_type AS ENUM (
    'card', 'cash', 'bank_transfer', 'crypto', 'gift_card',
    'loyalty_points', 'payment_link', 'terminal',
    'apple_pay', 'google_pay', 'paypal', 'other'
);

CREATE TYPE payment_type AS ENUM (
    'full', 'deposit', 'fee', 'subscription', 'package', 'refund_reversal'
);

CREATE TYPE refund_reason AS ENUM (
    'duplicate', 'fraudulent', 'requested_by_customer',
    'no_show', 'service_not_delivered', 'quality_issue',
    'duplicate_charge', 'other'
);

CREATE TYPE invoice_status AS ENUM (
    'draft', 'sent', 'paid', 'overdue', 'void', 'refunded'
);

CREATE TYPE discount_type AS ENUM (
    'percentage', 'fixed', 'free'
);

CREATE TYPE payout_status AS ENUM (
    'pending', 'in_transit', 'paid', 'failed', 'cancelled'
);

CREATE TYPE currency_code AS ENUM (
    'USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS',
    'CLP', 'PEN', 'CAD', 'AUD', 'JPY', 'CHF', 'INR'
);

-- ============================================================================
-- PAYMENT METHODS  (stored on file)
-- ============================================================================
CREATE TABLE payment_methods (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID                NOT NULL,
    customer_id         UUID,               -- FK → customers service (nullable for org-level)
    type                payment_method_type NOT NULL,
    provider            TEXT                NOT NULL DEFAULT 'stripe',
    provider_pm_id      TEXT,               -- e.g. Stripe pm_xxx
    brand               TEXT,               -- visa, mastercard, amex
    last_four           TEXT,
    exp_month           SMALLINT            CHECK (exp_month BETWEEN 1 AND 12),
    exp_year            SMALLINT            CHECK (exp_year >= 2020),
    is_default          BOOLEAN             NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN             NOT NULL DEFAULT TRUE,
    metadata            JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pm_org      ON payment_methods (organization_id, is_active);
CREATE INDEX idx_pm_customer ON payment_methods (customer_id, is_active) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_pm_provider ON payment_methods (provider, provider_pm_id) WHERE provider_pm_id IS NOT NULL;

-- ============================================================================
-- ORDERS  (POS / multi-item baskets)
-- ============================================================================
CREATE TABLE orders (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    customer_id     UUID,
    location_id     UUID,
    staff_id        UUID,
    status          payment_status  NOT NULL DEFAULT 'pending',
    subtotal        NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    tax_amount      NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    tip_amount      NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (tip_amount >= 0),
    discount_amount NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    total           NUMERIC(12,2)   GENERATED ALWAYS AS (
        subtotal + tax_amount + tip_amount - discount_amount
    ) STORED,
    currency        currency_code   NOT NULL DEFAULT 'USD',
    source          TEXT            NOT NULL DEFAULT 'api',
    note            TEXT,
    metadata        JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_org      ON orders (organization_id, created_at DESC);
CREATE INDEX idx_orders_customer ON orders (customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_orders_status   ON orders (organization_id, status);

CREATE TABLE order_items (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    -- References to domain entities (IDs only, no FK — cross-service)
    entity_type     TEXT,       -- 'appointment', 'product', 'package', 'service'
    entity_id       UUID,
    description     TEXT        NOT NULL,
    quantity        NUMERIC(10,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price      NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    tax_rate        NUMERIC(5,4)  NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
    total           NUMERIC(12,2) GENERATED ALWAYS AS (
        quantity * unit_price - discount_amount
    ) STORED,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order  ON order_items (order_id);
CREATE INDEX idx_order_items_entity ON order_items (entity_type, entity_id) WHERE entity_id IS NOT NULL;

-- ============================================================================
-- PAYMENTS
-- ============================================================================
CREATE TABLE payments (
    id                          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID            NOT NULL,
    order_id                    UUID            REFERENCES orders (id) ON DELETE SET NULL,
    customer_id                 UUID,
    payment_method_id           UUID            REFERENCES payment_methods (id) ON DELETE SET NULL,

    -- Entity reference (e.g. appointment, subscription)
    entity_type                 TEXT,
    entity_id                   UUID,

    -- Provider references (IDs only, no secrets)
    provider                    TEXT            NOT NULL DEFAULT 'stripe',
    provider_payment_id         TEXT,           -- Stripe PaymentIntent ID
    provider_charge_id          TEXT,
    provider_receipt_url        TEXT,
    stripe_account_id           TEXT,           -- Connect account

    -- Classification
    type                        payment_method_type NOT NULL DEFAULT 'card',
    payment_type                payment_type    NOT NULL DEFAULT 'full',
    status                      payment_status  NOT NULL,
    currency                    currency_code   NOT NULL DEFAULT 'USD',

    -- Amounts
    amount                      NUMERIC(12,2)   NOT NULL CHECK (amount >= 0),
    tip_amount                  NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (tip_amount >= 0),
    refunded_amount             NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
    application_fee_amount      NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (application_fee_amount >= 0),
    stripe_fee_amount           NUMERIC(12,2)   NOT NULL DEFAULT 0 CHECK (stripe_fee_amount >= 0),

    -- Error / result
    failure_reason              TEXT,
    error_code                  TEXT,
    error_message               TEXT,

    -- Timestamps
    captured_at                 TIMESTAMPTZ,
    refunded_at                 TIMESTAMPTZ,

    metadata                    JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT payments_refund_lte_amount CHECK (refunded_amount <= amount),
    CONSTRAINT payments_provider_id_unique UNIQUE (provider, provider_payment_id)
);

CREATE INDEX idx_payments_org        ON payments (organization_id, created_at DESC);
CREATE INDEX idx_payments_customer   ON payments (customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_payments_entity     ON payments (entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_payments_provider   ON payments (provider, provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE INDEX idx_payments_status     ON payments (status, created_at DESC);
CREATE INDEX idx_payments_stripe_acct ON payments (stripe_account_id, status, created_at DESC)
    WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_payments_brin       ON payments USING BRIN (created_at);

-- ============================================================================
-- REFUNDS
-- ============================================================================
CREATE TABLE refunds (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    payment_id          UUID            NOT NULL REFERENCES payments (id) ON DELETE CASCADE,
    provider_refund_id  TEXT,
    amount              NUMERIC(12,2)   NOT NULL CHECK (amount > 0),
    currency            currency_code   NOT NULL DEFAULT 'USD',
    reason              refund_reason,
    description         TEXT,
    status              TEXT            NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
    failure_reason      TEXT,
    issued_by           UUID,           -- FK → auth.users
    metadata            JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_refunds_payment ON refunds (payment_id);
CREATE INDEX idx_refunds_org     ON refunds (organization_id, created_at DESC);
CREATE INDEX idx_refunds_status  ON refunds (status);

-- ============================================================================
-- PLATFORM TRANSACTIONS  (fee split / Stripe Connect transfer ledger)
-- ============================================================================
CREATE TABLE platform_transactions (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID    NOT NULL,
    payment_id          UUID    REFERENCES payments (id) ON DELETE SET NULL,
    stripe_transfer_id  TEXT,
    stripe_payout_id    TEXT,
    gross_amount        NUMERIC(12,2) NOT NULL CHECK (gross_amount >= 0),
    platform_fee        NUMERIC(12,2) NOT NULL CHECK (platform_fee >= 0),
    stripe_fee          NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (stripe_fee >= 0),
    net_amount          NUMERIC(12,2) NOT NULL CHECK (net_amount >= 0),
    currency            currency_code NOT NULL DEFAULT 'USD',
    transaction_type    TEXT    NOT NULL CHECK (transaction_type IN (
        'payment', 'refund', 'adjustment', 'payout'
    )),
    status              TEXT    NOT NULL CHECK (status IN (
        'pending', 'paid', 'failed', 'reversed', 'cancelled'
    )),
    transferred_at      TIMESTAMPTZ,
    metadata            JSONB   NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT platform_tx_net CHECK (net_amount = gross_amount - platform_fee - stripe_fee)
);

CREATE INDEX idx_platform_tx_org     ON platform_transactions (organization_id, created_at DESC);
CREATE INDEX idx_platform_tx_payment ON platform_transactions (payment_id) WHERE payment_id IS NOT NULL;
CREATE INDEX idx_platform_tx_status  ON platform_transactions (status, created_at DESC);
CREATE INDEX idx_platform_tx_type    ON platform_transactions (transaction_type, status);

-- ============================================================================
-- PAYOUTS  (org → bank)
-- ============================================================================
CREATE TABLE payouts (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    amount              NUMERIC(12,2)   NOT NULL CHECK (amount > 0),
    currency            currency_code   NOT NULL DEFAULT 'USD',
    status              payout_status   NOT NULL DEFAULT 'pending',
    provider_payout_id  TEXT,
    period_start        TIMESTAMPTZ     NOT NULL,
    period_end          TIMESTAMPTZ     NOT NULL,
    metadata            JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT payouts_period CHECK (period_end > period_start)
);

CREATE INDEX idx_payouts_org    ON payouts (organization_id, status);
CREATE INDEX idx_payouts_status ON payouts (status, created_at DESC);

-- ============================================================================
-- INVOICES
-- ============================================================================
CREATE TABLE invoices (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    order_id        UUID            REFERENCES orders (id) ON DELETE SET NULL,
    customer_id     UUID,
    invoice_number  TEXT            NOT NULL,
    status          invoice_status  NOT NULL DEFAULT 'draft',
    due_date        DATE,
    subtotal        NUMERIC(12,2)   NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(12,2)   NOT NULL DEFAULT 0,
    total           NUMERIC(12,2)   NOT NULL DEFAULT 0,
    currency        currency_code   NOT NULL DEFAULT 'USD',
    notes           TEXT,
    pdf_url         TEXT,
    sent_at         TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    voided_at       TIMESTAMPTZ,
    metadata        JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT invoices_number_unique UNIQUE (organization_id, invoice_number)
);

CREATE INDEX idx_invoices_org      ON invoices (organization_id, status);
CREATE INDEX idx_invoices_customer ON invoices (customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_invoices_due      ON invoices (due_date) WHERE status IN ('sent', 'overdue');

-- ============================================================================
-- GIFT CARDS
-- ============================================================================
CREATE TABLE gift_cards (
    id                          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID            NOT NULL,
    code                        TEXT            NOT NULL,
    initial_balance             NUMERIC(12,2)   NOT NULL CHECK (initial_balance > 0),
    balance                     NUMERIC(12,2)   NOT NULL CHECK (balance >= 0),
    currency                    currency_code   NOT NULL DEFAULT 'USD',
    is_active                   BOOLEAN         NOT NULL DEFAULT TRUE,
    expires_at                  TIMESTAMPTZ,
    purchased_by_customer_id    UUID,
    redeemed_by_customer_id     UUID,
    created_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT gift_cards_code_unique UNIQUE (organization_id, code),
    CONSTRAINT gift_cards_balance CHECK (balance <= initial_balance)
);

CREATE INDEX idx_gift_cards_org  ON gift_cards (organization_id, is_active);
CREATE INDEX idx_gift_cards_code ON gift_cards (organization_id, code);

-- ============================================================================
-- PROMO CODES
-- ============================================================================
CREATE TABLE promo_codes (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,
    code                    TEXT            NOT NULL,
    discount_type           discount_type   NOT NULL,
    discount_value          NUMERIC(10,2)   NOT NULL CHECK (discount_value >= 0),
    max_uses                INT             CHECK (max_uses > 0),
    used_count              INT             NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    max_uses_per_customer   INT             NOT NULL DEFAULT 1,
    valid_from              TIMESTAMPTZ     NOT NULL,
    valid_until             TIMESTAMPTZ     NOT NULL,
    min_purchase_amount     NUMERIC(10,2)   NOT NULL DEFAULT 0,
    applicable_entity_ids   UUID[]          DEFAULT NULL, -- NULL = all services/products
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    description             TEXT,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT promo_codes_unique UNIQUE (organization_id, code),
    CONSTRAINT promo_codes_period CHECK (valid_until > valid_from),
    CONSTRAINT promo_codes_pct_max CHECK (
        discount_type != 'percentage' OR discount_value <= 100
    )
);

CREATE INDEX idx_promo_org   ON promo_codes (organization_id, code) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_promo_valid ON promo_codes (organization_id, valid_from, valid_until) WHERE is_active;

CREATE TABLE promo_code_usage (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    promo_code_id   UUID        NOT NULL REFERENCES promo_codes (id) ON DELETE CASCADE,
    entity_type     TEXT        NOT NULL,   -- 'appointment', 'order', etc.
    entity_id       UUID        NOT NULL,
    customer_id     UUID        NOT NULL,
    original_amount NUMERIC(10,2) NOT NULL CHECK (original_amount >= 0),
    discount_amount NUMERIC(10,2) NOT NULL CHECK (discount_amount >= 0),
    final_amount    NUMERIC(10,2) NOT NULL CHECK (final_amount >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT promo_usage_unique UNIQUE (promo_code_id, entity_type, entity_id),
    CONSTRAINT promo_usage_calc  CHECK (final_amount = original_amount - discount_amount)
);

CREATE INDEX idx_promo_usage_promo    ON promo_code_usage (promo_code_id);
CREATE INDEX idx_promo_usage_entity   ON promo_code_usage (entity_type, entity_id);
CREATE INDEX idx_promo_usage_customer ON promo_code_usage (customer_id);

-- ============================================================================
-- STRIPE EVENTS  (idempotency store)
-- ============================================================================
CREATE TABLE stripe_events (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    stripe_event_id TEXT    NOT NULL,
    event_type      TEXT    NOT NULL,
    account_id      TEXT,               -- for Connect events
    payload         JSONB   NOT NULL,
    processed       BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at    TIMESTAMPTZ,
    error_message   TEXT,
    retry_count     SMALLINT NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT stripe_events_id_unique UNIQUE (stripe_event_id)
);

CREATE INDEX idx_stripe_events_type      ON stripe_events (event_type);
CREATE INDEX idx_stripe_events_processed ON stripe_events (processed, created_at DESC);
CREATE INDEX idx_stripe_events_account   ON stripe_events (account_id) WHERE account_id IS NOT NULL;
CREATE INDEX idx_stripe_events_retry     ON stripe_events (processed, retry_count, created_at)
    WHERE processed = FALSE;

-- ============================================================================
-- BUSINESS RULES  (cancellation, no-show, deposit policies)
-- ============================================================================
CREATE TABLE business_rules (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID    NOT NULL,
    rule_type           TEXT    NOT NULL CHECK (rule_type IN (
        'cancellation', 'no_show', 'reschedule', 'deposit', 'late_arrival'
    )),
    name                TEXT    NOT NULL,
    description         TEXT,
    hours_before        INT     CHECK (hours_before >= 0),
    refund_type         TEXT    CHECK (refund_type IN ('full', 'partial', 'none', 'credit')),
    refund_percentage   NUMERIC(5,2) CHECK (refund_percentage BETWEEN 0 AND 100),
    fee_amount          NUMERIC(10,2) CHECK (fee_amount >= 0),
    conditions          JSONB   NOT NULL DEFAULT '{}'::JSONB,
    actions             JSONB   NOT NULL DEFAULT '{}'::JSONB,
    is_default          BOOLEAN NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    priority            INT     NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_biz_rules_org     ON business_rules (organization_id, rule_type) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_biz_rules_default ON business_rules (organization_id, is_default) WHERE is_default = TRUE;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION pay_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Validate promo code atomically (locks row to prevent race conditions)
CREATE OR REPLACE FUNCTION pay_validate_promo_code(
    p_org_id    UUID,
    p_code      TEXT,
    p_amount    NUMERIC,
    p_entity_id UUID    DEFAULT NULL,
    p_customer_id UUID  DEFAULT NULL
)
RETURNS TABLE (
    is_valid        BOOLEAN,
    discount_amount NUMERIC,
    final_amount    NUMERIC,
    promo_code_id   UUID,
    error_msg       TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_promo     RECORD;
    v_discount  NUMERIC;
    v_customer_uses INT;
BEGIN
    SELECT * INTO v_promo
    FROM promo_codes
    WHERE organization_id = p_org_id
      AND code            = p_code
      AND is_active       = TRUE
      AND deleted_at      IS NULL
      AND NOW() BETWEEN valid_from AND valid_until
      AND (max_uses IS NULL OR used_count < max_uses)
      AND p_amount >= min_purchase_amount
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 0::NUMERIC, p_amount, NULL::UUID, 'Invalid or expired promo code'::TEXT;
        RETURN;
    END IF;

    -- Per-customer limit check
    IF p_customer_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_customer_uses
        FROM promo_code_usage
        WHERE promo_code_id = v_promo.id AND customer_id = p_customer_id;
        IF v_customer_uses >= v_promo.max_uses_per_customer THEN
            RETURN QUERY SELECT FALSE, 0::NUMERIC, p_amount, NULL::UUID, 'Promo code already used'::TEXT;
            RETURN;
        END IF;
    END IF;

    CASE v_promo.discount_type
        WHEN 'percentage' THEN v_discount := ROUND(p_amount * v_promo.discount_value / 100, 2);
        WHEN 'fixed'      THEN v_discount := LEAST(v_promo.discount_value, p_amount);
        WHEN 'free'       THEN v_discount := p_amount;
    END CASE;

    UPDATE promo_codes SET used_count = used_count + 1, updated_at = NOW() WHERE id = v_promo.id;

    RETURN QUERY SELECT TRUE, v_discount, GREATEST(p_amount - v_discount, 0::NUMERIC), v_promo.id, NULL::TEXT;
END;
$$;

-- Validate that total refunds don't exceed payment amount
CREATE OR REPLACE FUNCTION pay_check_refund_total()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_total_refunded    NUMERIC;
    v_payment_amount    NUMERIC;
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total_refunded
    FROM refunds
    WHERE payment_id = NEW.payment_id
      AND status     = 'succeeded'
      AND id         IS DISTINCT FROM NEW.id;

    SELECT amount INTO v_payment_amount FROM payments WHERE id = NEW.payment_id;

    IF v_total_refunded + NEW.amount > v_payment_amount THEN
        RAISE EXCEPTION 'Total refunds (%) exceed payment amount (%)',
            v_total_refunded + NEW.amount, v_payment_amount;
    END IF;
    RETURN NEW;
END;
$$;

-- Revenue summary function
CREATE OR REPLACE FUNCTION pay_revenue_summary(
    p_org_id        UUID,
    p_from          TIMESTAMPTZ DEFAULT NOW() - INTERVAL '30 days',
    p_to            TIMESTAMPTZ DEFAULT NOW()
)
RETURNS TABLE (
    total_transactions  BIGINT,
    gross_revenue       NUMERIC,
    platform_fees       NUMERIC,
    stripe_fees         NUMERIC,
    net_revenue         NUMERIC,
    refunded_amount     NUMERIC,
    avg_transaction     NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*)                                                            AS total_transactions,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0),
        COALESCE(SUM(p.application_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0),
        COALESCE(SUM(p.stripe_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0),
        COALESCE(SUM(p.amount - p.application_fee_amount - p.stripe_fee_amount)
            FILTER (WHERE p.status IN ('succeeded','captured')), 0),
        COALESCE(SUM(p.refunded_amount), 0),
        COALESCE(AVG(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0)
    FROM payments p
    WHERE p.organization_id = p_org_id
      AND p.created_at BETWEEN p_from AND p_to
      AND p.deleted_at IS NULL;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'orders', 'payments', 'refunds', 'platform_transactions',
        'payouts', 'invoices', 'gift_cards', 'promo_codes',
        'stripe_events', 'business_rules', 'payment_methods'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION pay_set_updated_at();',
            t
        );
    END LOOP;
END $$;

CREATE TRIGGER trg_refunds_check_total
    BEFORE INSERT OR UPDATE ON refunds
    FOR EACH ROW
    EXECUTE FUNCTION pay_check_refund_total();

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_payments_revenue AS
SELECT
    p.organization_id,
    DATE_TRUNC('day', p.created_at)                             AS payment_date,
    COUNT(*)                                                    AS total_transactions,
    SUM(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS gross_revenue,
    SUM(p.application_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS platform_fees,
    SUM(p.stripe_fee_amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS stripe_fees,
    SUM(p.amount - p.application_fee_amount - p.stripe_fee_amount)
        FILTER (WHERE p.status IN ('succeeded','captured'))     AS net_revenue,
    AVG(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')) AS avg_transaction
FROM payments p
WHERE p.deleted_at IS NULL
GROUP BY p.organization_id, DATE_TRUNC('day', p.created_at);

CREATE OR REPLACE VIEW v_stripe_events_pending AS
SELECT id, stripe_event_id, event_type, account_id, retry_count, created_at
FROM stripe_events
WHERE processed = FALSE
ORDER BY created_at;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_isolation ON payments FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY orders_isolation ON orders FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY refunds_isolation ON refunds FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_isolation ON invoices FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY promo_codes_isolation ON promo_codes FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_payments_org_status
    ON organization_id, status FROM payments;

ANALYZE;

COMMIT;
