-- ============================================================================
-- CLOCKEE - Payments Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE payment_status AS ENUM ('pending', 'processing', 'authorized', 'captured', 'succeeded', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'requires_action', 'disputed');
CREATE TYPE payment_method_type AS ENUM ('card', 'cash', 'bank_transfer', 'crypto', 'gift_card', 'loyalty_points', 'payment_link', 'square_terminal', 'stripe_terminal', 'apple_pay', 'google_pay', 'paypal', 'other');
CREATE TYPE refund_reason AS ENUM ('duplicate', 'fraudulent', 'requested_by_customer', 'customer_request', 'no_show', 'service_not_delivered', 'quality_issue', 'duplicate_charge', 'other');
CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'void', 'refunded');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');
CREATE TYPE tip_basis AS ENUM ('percentage', 'fixed_amount');
CREATE TYPE package_type AS ENUM ('sessions', 'time_based', 'unlimited');
CREATE TYPE package_status AS ENUM ('active', 'expired', 'cancelled', 'completed', 'paused', 'exhausted');
CREATE TYPE membership_status AS ENUM ('active', 'paused', 'cancelled', 'expired', 'pending');
CREATE TYPE membership_benefit_type AS ENUM ('unlimited_bookings', 'discounted_bookings', 'priority_booking', 'free_services', 'credits', 'custom');
CREATE TYPE billing_cycle AS ENUM ('monthly', 'yearly');

-- ============================================================================
-- PAYMENT METHODS
-- ============================================================================
CREATE TABLE payment_methods (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    customer_id         UUID,
    type                payment_method_type NOT NULL,
    provider            TEXT NOT NULL DEFAULT 'stripe',
    provider_pm_id      TEXT,
    brand               TEXT,
    last_four           TEXT,
    exp_month           SMALLINT,
    exp_year            SMALLINT,
    is_default          BOOLEAN NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pm_customer ON payment_methods(customer_id) WHERE is_active;

-- ============================================================================
-- ORDERS (POS)
-- ============================================================================
CREATE TABLE orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id     UUID,
    location_id     UUID,
    staff_id        UUID,
    status          payment_status NOT NULL DEFAULT 'pending',
    subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    tip_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) GENERATED ALWAYS AS (subtotal + tax_amount + tip_amount - discount_amount) STORED,
    currency        currency_code NOT NULL DEFAULT 'USD',
    source          TEXT DEFAULT 'pos',
    note            TEXT,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_org      ON orders(organization_id, created_at);
CREATE INDEX idx_orders_customer ON orders(customer_id);

CREATE TABLE order_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL,
    appointment_id  UUID,
    service_id      UUID,
    product_id      UUID,
    description     TEXT NOT NULL,
    quantity        NUMERIC(10,3) NOT NULL DEFAULT 1,
    unit_price      NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_rate        NUMERIC(5,4) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price - discount_amount) STORED,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- PAYMENTS
-- ============================================================================
CREATE TABLE payments (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    order_id                    UUID,
    appointment_id              UUID,
    customer_id                 UUID,
    payment_method_id           UUID,
    stripe_payment_intent_id    TEXT UNIQUE,
    stripe_charge_id            TEXT,
    stripe_account_id           TEXT,
    type                        payment_method_type NOT NULL DEFAULT 'card',
    payment_type                TEXT NOT NULL DEFAULT 'full' CHECK (payment_type IN ('full', 'deposit', 'fee', 'subscription', 'package')),
    payment_method              TEXT,
    status                      payment_status NOT NULL,
    amount                      NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency                    currency_code NOT NULL DEFAULT 'USD',
    provider                    TEXT NOT NULL DEFAULT 'stripe',
    provider_payment_id         TEXT,
    provider_charge_id          TEXT,
    provider_receipt_url        TEXT,
    tip_amount                  NUMERIC(12,2) DEFAULT 0,
    refund_amount               NUMERIC(10,2) DEFAULT 0 CHECK (refund_amount >= 0),
    refunded_amount             NUMERIC(12,2) DEFAULT 0,
    application_fee_amount      NUMERIC(10,2) DEFAULT 0 CHECK (application_fee_amount >= 0),
    stripe_fee_amount           NUMERIC(10,2) DEFAULT 0 CHECK (stripe_fee_amount >= 0),
    transfer_id                 TEXT,
    failure_reason              TEXT,
    error_code                  TEXT,
    error_message               TEXT,
    captured_at                 TIMESTAMPTZ,
    refunded_at                 TIMESTAMPTZ,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    CHECK (refund_amount <= amount)
);

CREATE INDEX idx_payments_org           ON payments(organization_id, created_at);
CREATE INDEX idx_payments_appointment   ON payments(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_payments_customer      ON payments(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_payments_stripe_pi     ON payments(stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
CREATE INDEX idx_payments_status        ON payments(status, created_at DESC);
CREATE INDEX idx_payments_stripe_acct   ON payments(stripe_account_id, status, created_at DESC) WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_payments_provider      ON payments(provider, provider_payment_id) WHERE provider_payment_id IS NOT NULL;

-- ============================================================================
-- REFUNDS
-- ============================================================================
CREATE TABLE refunds (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    payment_id          UUID NOT NULL,
    stripe_refund_id    TEXT UNIQUE,
    amount              NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency            currency_code NOT NULL DEFAULT 'USD',
    reason              refund_reason,
    description         TEXT,
    note                TEXT,
    status              TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
    failure_reason      TEXT,
    provider_refund_id  TEXT,
    issued_by           UUID,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_refunds_payment ON refunds(payment_id);
CREATE INDEX idx_refunds_org     ON refunds(organization_id, created_at DESC);
CREATE INDEX idx_refunds_stripe  ON refunds(stripe_refund_id) WHERE stripe_refund_id IS NOT NULL;
CREATE INDEX idx_refunds_status  ON refunds(status);

-- ============================================================================
-- PLATFORM TRANSACTIONS
-- ============================================================================
CREATE TABLE platform_transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    payment_id          UUID,
    stripe_transfer_id  TEXT UNIQUE,
    stripe_payout_id    TEXT,
    gross_amount        NUMERIC(10,2) NOT NULL CHECK (gross_amount >= 0),
    platform_fee        NUMERIC(10,2) NOT NULL CHECK (platform_fee >= 0),
    stripe_fee          NUMERIC(10,2) DEFAULT 0 CHECK (stripe_fee >= 0),
    net_amount          NUMERIC(10,2) NOT NULL CHECK (net_amount >= 0),
    currency            TEXT DEFAULT 'USD',
    transaction_type    TEXT NOT NULL CHECK (transaction_type IN ('payment', 'refund', 'adjustment', 'payout')),
    status              TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'reversed', 'cancelled')),
    transferred_at      TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_platform_tx_org     ON platform_transactions(organization_id);
CREATE INDEX idx_platform_tx_payment ON platform_transactions(payment_id) WHERE payment_id IS NOT NULL;
CREATE INDEX idx_platform_tx_status  ON platform_transactions(status, created_at DESC);

-- ============================================================================
-- INVOICES
-- ============================================================================
CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    order_id        UUID,
    customer_id     UUID,
    invoice_number  TEXT NOT NULL,
    status          invoice_status NOT NULL DEFAULT 'draft',
    due_date        DATE,
    subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) NOT NULL DEFAULT 0,
    currency        currency_code NOT NULL DEFAULT 'USD',
    notes           TEXT,
    pdf_url         TEXT,
    sent_at         TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    voided_at       TIMESTAMPTZ,
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, invoice_number)
);

CREATE INDEX idx_invoices_org       ON invoices(organization_id, status);
CREATE INDEX idx_invoices_customer  ON invoices(customer_id);

-- ============================================================================
-- GIFT CARDS
-- ============================================================================
CREATE TABLE gift_cards (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    code                        TEXT NOT NULL,
    initial_balance             NUMERIC(12,2) NOT NULL,
    balance                     NUMERIC(12,2) NOT NULL,
    currency                    currency_code NOT NULL DEFAULT 'USD',
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at                  TIMESTAMPTZ,
    purchased_by_customer_id    UUID,
    redeemed_by_customer_id     UUID,
    deleted_at                  TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, code)
);

CREATE INDEX idx_gift_cards_org      ON gift_cards(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_gift_cards_code     ON gift_cards(code) WHERE is_active;

-- ============================================================================
-- LOYALTY POINTS
-- ============================================================================
CREATE TABLE loyalty_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id     UUID NOT NULL,
    appointment_id  UUID,
    points          INT NOT NULL,
    balance_after   INT NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loyalty_customer ON loyalty_transactions(customer_id, created_at);

-- ============================================================================
-- PACKAGES
-- ============================================================================
CREATE TABLE packages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    name                TEXT NOT NULL,
    description         TEXT,
    package_type        package_type NOT NULL,
    total_sessions      INT CHECK (total_sessions > 0),
    valid_days          INT CHECK (valid_days > 0),
    price               NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    currency            currency_code NOT NULL DEFAULT 'USD',
    applicable_services UUID[],
    is_active           BOOLEAN DEFAULT TRUE,
    stripe_product_id   TEXT,
    stripe_price_id     TEXT,
    metadata            JSONB DEFAULT '{}'::JSONB,
    deleted_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CHECK (
        (package_type = 'sessions' AND total_sessions IS NOT NULL) OR
        (package_type IN ('time_based', 'unlimited'))
    )
);

CREATE INDEX idx_packages_org    ON packages(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_packages_active ON packages(organization_id, is_active) WHERE deleted_at IS NULL;

CREATE TABLE package_services (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_id  UUID NOT NULL,
    service_id  UUID NOT NULL,
    sessions    INT NOT NULL DEFAULT 1,
    UNIQUE(package_id, service_id)
);

CREATE TABLE customer_packages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    customer_id         UUID NOT NULL,
    package_id          UUID NOT NULL,
    payment_id          UUID,
    status              package_status NOT NULL DEFAULT 'active',
    sessions_total      INT,
    sessions_used       INT DEFAULT 0 CHECK (sessions_used >= 0),
    sessions_remaining  INT GENERATED ALWAYS AS (
        CASE WHEN sessions_total IS NOT NULL THEN sessions_total - sessions_used ELSE NULL END
    ) STORED,
    purchased_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at          TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    notes               TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CHECK (sessions_used <= sessions_total OR sessions_total IS NULL)
);

CREATE INDEX idx_custpkg_customer ON customer_packages(customer_id, status);
CREATE INDEX idx_custpkg_active   ON customer_packages(organization_id, customer_id) WHERE status = 'active';
CREATE INDEX idx_custpkg_expires  ON customer_packages(expires_at) WHERE status = 'active' AND expires_at IS NOT NULL;

CREATE TABLE package_usage (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_package_id     UUID NOT NULL,
    appointment_id          UUID NOT NULL,
    sessions_consumed       INT NOT NULL DEFAULT 1 CHECK (sessions_consumed > 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(customer_package_id, appointment_id)
);

CREATE INDEX idx_pkg_usage_pkg  ON package_usage(customer_package_id);
CREATE INDEX idx_pkg_usage_appt ON package_usage(appointment_id);

-- ============================================================================
-- MEMBERSHIPS
-- ============================================================================
CREATE TABLE memberships (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    description         TEXT,
    price           NUMERIC(12,2) NOT NULL,
    billing_cycle   billing_cycle NOT NULL DEFAULT 'monthly',
    currency        currency_code NOT NULL DEFAULT 'USD',
    trial_days      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    metadata        JSONB DEFAULT '{}'::JSONB,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE membership_benefits (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    membership_id       UUID NOT NULL,
    type                membership_benefit_type NOT NULL,
    service_id          UUID,
    discount_percentage NUMERIC(5,2),
    credits_per_month   INT,
    sessions_per_month  INT,
    description         TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE customer_memberships (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    customer_id             UUID NOT NULL,
    membership_id           UUID NOT NULL,
    status                  membership_status NOT NULL DEFAULT 'active',
    payment_method_id       UUID,
    provider_sub_id         TEXT,
    current_period_start    TIMESTAMPTZ,
    current_period_end      TIMESTAMPTZ,
    trial_ends_at           TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_custmem_customer ON customer_memberships(customer_id, status);

-- ============================================================================
-- STRIPE EVENTS (Idempotency)
-- ============================================================================
CREATE TABLE stripe_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stripe_event_id TEXT NOT NULL UNIQUE,
    event_type      TEXT NOT NULL,
    account_id      TEXT,
    payload         JSONB NOT NULL,
    processed       BOOLEAN DEFAULT FALSE,
    processed_at    TIMESTAMPTZ,
    error_message   TEXT,
    retry_count     INT DEFAULT 0 CHECK (retry_count >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stripe_events_type      ON stripe_events(event_type);
CREATE INDEX idx_stripe_events_processed ON stripe_events(processed, created_at);
CREATE INDEX idx_stripe_events_account   ON stripe_events(account_id) WHERE account_id IS NOT NULL;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Refund total validation
CREATE OR REPLACE FUNCTION check_refund_total()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_total_refunded NUMERIC; v_payment_amount NUMERIC;
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_total_refunded FROM refunds
    WHERE payment_id = NEW.payment_id AND status = 'succeeded' AND id != COALESCE(NEW.id, gen_random_uuid());
    SELECT amount INTO v_payment_amount FROM payments WHERE id = NEW.payment_id;
    IF v_total_refunded + NEW.amount > v_payment_amount THEN
        RAISE EXCEPTION 'Total refunds (%) would exceed payment amount (%)',
            v_total_refunded + NEW.amount, v_payment_amount;
    END IF;
    RETURN NEW;
END; $$;

-- Package balance validation
CREATE OR REPLACE FUNCTION check_package_balance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_pkg RECORD;
BEGIN
    SELECT cp.*, p.package_type INTO v_pkg FROM customer_packages cp
    JOIN packages p ON cp.package_id = p.id WHERE cp.id = NEW.customer_package_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer package not found'; END IF;
    IF v_pkg.status != 'active' THEN
        RAISE EXCEPTION 'Package is not active (status: %)', v_pkg.status;
    END IF;
    IF v_pkg.expires_at IS NOT NULL AND v_pkg.expires_at < NOW() THEN
        UPDATE customer_packages SET status = 'expired', updated_at = NOW() WHERE id = NEW.customer_package_id;
        RAISE EXCEPTION 'Package has expired';
    END IF;
    IF v_pkg.package_type = 'sessions' AND v_pkg.sessions_remaining <= 0 THEN
        RAISE EXCEPTION 'No sessions remaining in package';
    END IF;
    UPDATE customer_packages SET sessions_used = sessions_used + NEW.sessions_consumed,
        status = CASE WHEN v_pkg.package_type = 'sessions'
            AND (sessions_used + NEW.sessions_consumed) >= sessions_total THEN 'completed'::package_status
            ELSE status END, updated_at = NOW()
    WHERE id = NEW.customer_package_id;
    RETURN NEW;
END; $$;

-- Loyalty points accrual
CREATE OR REPLACE FUNCTION accrue_loyalty_points()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_points INT; v_balance INT;
BEGIN
    IF NEW.status IN ('captured', 'succeeded') AND OLD.status NOT IN ('captured', 'succeeded')
        AND NEW.customer_id IS NOT NULL THEN
        v_points := FLOOR(NEW.amount)::INT;
        UPDATE customers SET loyalty_points = loyalty_points + v_points
        WHERE id = NEW.customer_id RETURNING loyalty_points INTO v_balance;
        INSERT INTO loyalty_transactions(organization_id, customer_id, appointment_id, points, balance_after, description)
        VALUES(NEW.organization_id, NEW.customer_id, NEW.appointment_id, v_points, v_balance, 'Payment captured');
    END IF;
    RETURN NEW;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'payment_methods', 'orders', 'order_items', 'payments', 'refunds',
                     'platform_transactions', 'invoices', 'gift_cards', 'loyalty_transactions',
                     'packages', 'package_services', 'customer_packages', 'package_usage',
                     'memberships', 'membership_benefits', 'customer_memberships', 'stripe_events'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

CREATE TRIGGER trg_refund_total
    BEFORE INSERT OR UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION check_refund_total();

CREATE TRIGGER trg_package_balance
    BEFORE INSERT ON package_usage FOR EACH ROW EXECUTE FUNCTION check_package_balance();

CREATE TRIGGER trg_payment_loyalty
    AFTER UPDATE OF status ON payments
    FOR EACH ROW WHEN (NEW.status IN ('captured', 'succeeded') AND OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION accrue_loyalty_points();
