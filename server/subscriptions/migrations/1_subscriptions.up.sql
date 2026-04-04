-- ============================================================================
-- MICROSERVICE: subscriptions
-- Version:      001
-- Description:  Platform billing & subscription management. Covers plans,
--               plan features/limits, org subscriptions, usage metrics,
--               idempotent billing events, packages (session bundles), and
--               memberships (recurring per-customer). Business-logic agnostic
--               — reusable for any SaaS platform with Stripe or custom billing.
-- PostgreSQL:   14+
-- Dependencies: organizations, customers, payments services
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'subscriptions', md5('subscriptions-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE subscription_status AS ENUM (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
);

CREATE TYPE billing_cycle AS ENUM ('monthly', 'yearly', 'weekly', 'daily');

CREATE TYPE package_type AS ENUM ('sessions', 'time_based', 'unlimited');

CREATE TYPE package_status AS ENUM (
    'active', 'expired', 'cancelled', 'completed', 'paused', 'exhausted'
);

CREATE TYPE membership_status AS ENUM (
    'active', 'paused', 'cancelled', 'expired', 'pending'
);

CREATE TYPE membership_benefit_type AS ENUM (
    'unlimited_bookings', 'discounted_bookings', 'priority_booking',
    'free_services', 'credits', 'custom'
);

-- ============================================================================
-- PLANS  (products offered on the platform)
-- ============================================================================
CREATE TABLE plans (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Provider identifiers (Stripe product + price)
    provider        TEXT        NOT NULL DEFAULT 'stripe',
    provider_product_id TEXT    NOT NULL,
    provider_price_id   TEXT    NOT NULL,
    name            TEXT        NOT NULL,
    description     TEXT,
    price           NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    currency        TEXT        NOT NULL DEFAULT 'USD',
    billing_cycle   billing_cycle NOT NULL DEFAULT 'monthly',
    interval_count  INT         NOT NULL DEFAULT 1 CHECK (interval_count > 0),
    free_trial_days INT         NOT NULL DEFAULT 0 CHECK (free_trial_days >= 0),
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    is_popular      BOOLEAN     NOT NULL DEFAULT FALSE,
    sort_order      INT         NOT NULL DEFAULT 0,
    metadata        JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT plans_price_id_unique UNIQUE (provider_price_id)
);

CREATE INDEX idx_plans_product ON plans (provider_product_id);
CREATE INDEX idx_plans_active  ON plans (is_active, sort_order) WHERE deleted_at IS NULL;

-- ============================================================================
-- PLAN FEATURES / LIMITS
-- Each plan can have many keyed feature values (int or boolean).
-- ============================================================================
CREATE TABLE plan_features (
    plan_id         UUID    NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
    feature_key     TEXT    NOT NULL,
    value_type      TEXT    NOT NULL CHECK (value_type IN ('int', 'boolean')),
    int_value       INT,
    bool_value      BOOLEAN,
    -- TRUE = hard limit enforced by DB/app; FALSE = soft limit (advisory only)
    is_hard_limit   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (plan_id, feature_key),
    CONSTRAINT pf_value_check CHECK (
        (value_type = 'int'     AND int_value  IS NOT NULL AND bool_value IS NULL) OR
        (value_type = 'boolean' AND bool_value IS NOT NULL AND int_value  IS NULL)
    )
);

CREATE INDEX idx_plan_features_plan ON plan_features (plan_id);

COMMENT ON TABLE  plan_features IS 'Keyed feature limits per plan. Used for enforcement and plan comparison UI.';
COMMENT ON COLUMN plan_features.feature_key IS
    'e.g. bookings_per_month, staff_members, locations, ai_conversations_per_month, api_calls_per_day';
COMMENT ON COLUMN plan_features.is_hard_limit IS
    'TRUE = raise exception when exceeded. FALSE = log/alert only (metered).';

-- ============================================================================
-- SUBSCRIPTIONS  (org → plan)
-- ============================================================================
CREATE TABLE subscriptions (
    id                          UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID                NOT NULL,   -- FK → organizations
    plan_id                     UUID                NOT NULL REFERENCES plans (id) ON DELETE RESTRICT,

    -- Provider IDs
    provider                    TEXT                NOT NULL DEFAULT 'stripe',
    provider_subscription_id    TEXT                NOT NULL,
    provider_customer_id        TEXT                NOT NULL,
    provider_payment_method_id  TEXT,

    -- State
    status                      subscription_status NOT NULL,
    billing_cycle               billing_cycle       NOT NULL DEFAULT 'monthly',
    period_start                TIMESTAMPTZ         NOT NULL,
    period_end                  TIMESTAMPTZ         NOT NULL,

    -- Cancellation
    cancel_at_period_end        BOOLEAN             NOT NULL DEFAULT FALSE,
    canceled_at                 TIMESTAMPTZ,
    cancel_reason               TEXT,

    -- Trial
    trial_start                 TIMESTAMPTZ,
    trial_end                   TIMESTAMPTZ,

    -- Seat-based billing
    seats                       INT                 NOT NULL DEFAULT 1 CHECK (seats > 0),

    metadata                    JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT subscriptions_provider_unique UNIQUE (provider, provider_subscription_id),
    CONSTRAINT subscriptions_period CHECK (period_end > period_start)
);

-- Only one active subscription per org
CREATE UNIQUE INDEX idx_subscriptions_one_active
    ON subscriptions (organization_id)
    WHERE status IN ('active', 'trialing') AND deleted_at IS NULL;

CREATE INDEX idx_subscriptions_org     ON subscriptions (organization_id);
CREATE INDEX idx_subscriptions_status  ON subscriptions (status, period_end DESC);
CREATE INDEX idx_subscriptions_expiry  ON subscriptions (period_end DESC)
    WHERE status IN ('active', 'trialing');

COMMENT ON INDEX idx_subscriptions_one_active IS
    'Enforces exactly one active/trialing subscription per org at the DB level.';

-- ============================================================================
-- SUBSCRIPTION EVENTS  (idempotent webhook/event log)
-- ============================================================================
CREATE TABLE subscription_events (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID    NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
    provider_event_id   TEXT    NOT NULL,
    event_type          TEXT    NOT NULL,
    payload             JSONB   NOT NULL,
    processed           BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at        TIMESTAMPTZ,
    error_message       TEXT,
    retry_count         SMALLINT NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT sub_events_provider_unique UNIQUE (provider_event_id)
);

CREATE INDEX idx_sub_events_sub       ON subscription_events (subscription_id);
CREATE INDEX idx_sub_events_processed ON subscription_events (processed, created_at DESC);
CREATE INDEX idx_sub_events_retry     ON subscription_events (processed, retry_count)
    WHERE processed = FALSE;

-- ============================================================================
-- USAGE METRICS  (per-feature, per-period counters)
-- ============================================================================
CREATE TABLE usage_metrics (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID    NOT NULL,
    metric_key      TEXT    NOT NULL,   -- matches plan_features.feature_key
    period_start    DATE    NOT NULL,
    period_end      DATE    NOT NULL,
    value           INT     NOT NULL DEFAULT 0 CHECK (value >= 0),
    limit_value     INT,                -- snapshot of plan limit at period start
    last_reset_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT usage_metrics_unique UNIQUE (organization_id, metric_key, period_start),
    CONSTRAINT usage_period CHECK (period_end >= period_start)
);

CREATE INDEX idx_usage_org    ON usage_metrics (organization_id, period_start, period_end);
CREATE INDEX idx_usage_key    ON usage_metrics (metric_key, period_start);
CREATE INDEX idx_usage_over   ON usage_metrics (organization_id, metric_key, value)
    WHERE limit_value IS NOT NULL;

COMMENT ON TABLE usage_metrics IS
    'Sliding-window usage counters. One row per (org, metric_key, billing period).';

-- ============================================================================
-- PACKAGES  (prepaid session bundles sold to customers)
-- ============================================================================
CREATE TABLE packages (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    name                TEXT            NOT NULL,
    description         TEXT,
    package_type        package_type    NOT NULL,
    total_sessions      INT             CHECK (total_sessions > 0),
    valid_days          INT             CHECK (valid_days > 0),
    price               NUMERIC(12,2)   NOT NULL CHECK (price >= 0),
    currency            TEXT            NOT NULL DEFAULT 'USD',
    -- Which services this package applies to (NULL = all)
    applicable_service_ids UUID[]       DEFAULT NULL,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    provider_product_id TEXT,
    provider_price_id   TEXT,
    metadata            JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT packages_sessions_required CHECK (
        package_type != 'sessions' OR total_sessions IS NOT NULL
    )
);

CREATE INDEX idx_packages_org    ON packages (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_packages_active ON packages (organization_id, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- CUSTOMER PACKAGES  (purchased instances)
-- ============================================================================
CREATE TABLE customer_packages (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    customer_id         UUID            NOT NULL,   -- FK → customers service
    package_id          UUID            NOT NULL REFERENCES packages (id) ON DELETE RESTRICT,
    -- Reference to payment in payments service (ID only)
    payment_id          UUID,
    status              package_status  NOT NULL DEFAULT 'active',
    sessions_total      INT,
    sessions_used       INT             NOT NULL DEFAULT 0 CHECK (sessions_used >= 0),
    sessions_remaining  INT             GENERATED ALWAYS AS (
        CASE WHEN sessions_total IS NOT NULL THEN sessions_total - sessions_used ELSE NULL END
    ) STORED,
    purchased_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    expires_at          TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    notes               TEXT,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT cust_pkg_sessions CHECK (sessions_used <= sessions_total OR sessions_total IS NULL)
);

CREATE INDEX idx_cust_pkg_customer ON customer_packages (customer_id, status);
CREATE INDEX idx_cust_pkg_active   ON customer_packages (organization_id, customer_id)
    WHERE status = 'active';
CREATE INDEX idx_cust_pkg_expires  ON customer_packages (expires_at)
    WHERE status = 'active' AND expires_at IS NOT NULL;

-- ============================================================================
-- PACKAGE USAGE  (appointment → package redemption ledger)
-- ============================================================================
CREATE TABLE package_usage (
    id                      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_package_id     UUID    NOT NULL REFERENCES customer_packages (id) ON DELETE CASCADE,
    -- Reference to appointment in scheduling service (ID only)
    entity_type             TEXT    NOT NULL DEFAULT 'appointment',
    entity_id               UUID    NOT NULL,
    sessions_consumed       INT     NOT NULL DEFAULT 1 CHECK (sessions_consumed > 0),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pkg_usage_unique UNIQUE (customer_package_id, entity_type, entity_id)
);

CREATE INDEX idx_pkg_usage_pkg    ON package_usage (customer_package_id);
CREATE INDEX idx_pkg_usage_entity ON package_usage (entity_type, entity_id);

-- ============================================================================
-- MEMBERSHIPS  (recurring subscription to a service, sold to customers)
-- ============================================================================
CREATE TABLE memberships (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    name            TEXT            NOT NULL,
    description     TEXT,
    price           NUMERIC(12,2)   NOT NULL CHECK (price >= 0),
    billing_cycle   billing_cycle   NOT NULL DEFAULT 'monthly',
    currency        TEXT            NOT NULL DEFAULT 'USD',
    trial_days      INT             NOT NULL DEFAULT 0 CHECK (trial_days >= 0),
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    metadata        JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_memberships_org ON memberships (organization_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- MEMBERSHIP BENEFITS
-- ============================================================================
CREATE TABLE membership_benefits (
    id                  UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    membership_id       UUID                    NOT NULL REFERENCES memberships (id) ON DELETE CASCADE,
    type                membership_benefit_type NOT NULL,
    -- Optionally scoped to a specific service (NULL = all)
    service_id          UUID,
    discount_percentage NUMERIC(5,2)            CHECK (discount_percentage BETWEEN 0 AND 100),
    credits_per_period  INT                     CHECK (credits_per_period > 0),
    sessions_per_period INT                     CHECK (sessions_per_period > 0),
    description         TEXT,
    created_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_membership_benefits ON membership_benefits (membership_id);

-- ============================================================================
-- CUSTOMER MEMBERSHIPS  (purchased membership instances)
-- ============================================================================
CREATE TABLE customer_memberships (
    id                      UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID                NOT NULL,
    customer_id             UUID                NOT NULL,   -- FK → customers service
    membership_id           UUID                NOT NULL REFERENCES memberships (id) ON DELETE RESTRICT,
    status                  membership_status   NOT NULL DEFAULT 'pending',
    -- Provider subscription for billing (ID only)
    provider_subscription_id TEXT,
    provider_payment_method_id TEXT,
    current_period_start    TIMESTAMPTZ,
    current_period_end      TIMESTAMPTZ,
    trial_ends_at           TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    cancel_reason           TEXT,
    metadata                JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cust_mem_customer ON customer_memberships (customer_id, status);
CREATE INDEX idx_cust_mem_active   ON customer_memberships (organization_id, customer_id)
    WHERE status = 'active';
CREATE INDEX idx_cust_mem_period   ON customer_memberships (current_period_end DESC)
    WHERE status = 'active';

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION subs_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Increment a usage metric (upsert)
CREATE OR REPLACE FUNCTION subs_increment_usage(
    p_org_id        UUID,
    p_metric_key    TEXT,
    p_increment     INT     DEFAULT 1,
    p_period_start  DATE    DEFAULT NULL,
    p_period_end    DATE    DEFAULT NULL
)
RETURNS INT   -- new value
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_start     DATE;
    v_end       DATE;
    v_new_val   INT;
BEGIN
    v_start := COALESCE(p_period_start, DATE_TRUNC('month', NOW())::DATE);
    v_end   := COALESCE(p_period_end,
        (DATE_TRUNC('month', NOW()) + INTERVAL '1 month' - INTERVAL '1 day')::DATE);

    INSERT INTO usage_metrics (organization_id, metric_key, period_start, period_end, value)
    VALUES (p_org_id, p_metric_key, v_start, v_end, p_increment)
    ON CONFLICT (organization_id, metric_key, period_start)
    DO UPDATE SET value      = usage_metrics.value + p_increment,
                  updated_at = NOW()
    RETURNING value INTO v_new_val;

    RETURN v_new_val;
END;
$$;

-- Check plan limit before allowing a billable action
CREATE OR REPLACE FUNCTION subs_check_plan_limit(
    p_org_id        UUID,
    p_metric_key    TEXT
)
RETURNS TABLE (
    allowed         BOOLEAN,
    current_usage   INT,
    plan_limit      INT,
    is_hard_limit   BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_plan_id   UUID;
    v_limit     INT;
    v_hard      BOOLEAN;
    v_usage     INT;
BEGIN
    SELECT s.plan_id INTO v_plan_id
    FROM subscriptions s
    WHERE s.organization_id = p_org_id
      AND s.status IN ('active', 'trialing')
      AND s.deleted_at IS NULL
    ORDER BY s.created_at DESC
    LIMIT 1;

    IF v_plan_id IS NULL THEN
        -- No subscription → use free defaults (app-defined)
        RETURN QUERY SELECT TRUE, 0, NULL::INT, FALSE;
        RETURN;
    END IF;

    SELECT pf.int_value, pf.is_hard_limit
    INTO v_limit, v_hard
    FROM plan_features pf
    WHERE pf.plan_id     = v_plan_id
      AND pf.feature_key = p_metric_key
      AND pf.value_type  = 'int';

    IF NOT FOUND THEN
        -- Feature not defined in plan → unlimited
        RETURN QUERY SELECT TRUE, 0, NULL::INT, FALSE;
        RETURN;
    END IF;

    SELECT COALESCE(um.value, 0) INTO v_usage
    FROM usage_metrics um
    WHERE um.organization_id = p_org_id
      AND um.metric_key      = p_metric_key
      AND um.period_start    = DATE_TRUNC('month', NOW())::DATE;

    RETURN QUERY SELECT (v_usage < v_limit), v_usage, v_limit, v_hard;
END;
$$;

-- Validate subscription state transitions (no reactivating a canceled sub)
CREATE OR REPLACE FUNCTION subs_validate_transition()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'canceled' AND NEW.status IN ('active', 'trialing') THEN
            RAISE EXCEPTION 'Cannot reactivate a canceled subscription. Create a new one.';
        END IF;
        IF NEW.period_end <= NEW.period_start THEN
            RAISE EXCEPTION 'Subscription period end must be after period start.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Enforce package session balance before redemption
CREATE OR REPLACE FUNCTION subs_check_package_balance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_pkg RECORD;
BEGIN
    SELECT cp.*, p.package_type
    INTO v_pkg
    FROM customer_packages cp
    JOIN packages p ON cp.package_id = p.id
    WHERE cp.id = NEW.customer_package_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Customer package % not found', NEW.customer_package_id;
    END IF;

    IF v_pkg.status != 'active' THEN
        RAISE EXCEPTION 'Package is not active (status: %)', v_pkg.status;
    END IF;

    IF v_pkg.expires_at IS NOT NULL AND v_pkg.expires_at < NOW() THEN
        UPDATE customer_packages SET status = 'expired', updated_at = NOW()
        WHERE id = NEW.customer_package_id;
        RAISE EXCEPTION 'Package has expired';
    END IF;

    IF v_pkg.package_type = 'sessions' AND COALESCE(v_pkg.sessions_remaining, 1) <= 0 THEN
        RAISE EXCEPTION 'No sessions remaining in package';
    END IF;

    UPDATE customer_packages
    SET sessions_used = sessions_used + NEW.sessions_consumed,
        status = CASE
            WHEN v_pkg.package_type = 'sessions'
                 AND (sessions_used + NEW.sessions_consumed) >= sessions_total
            THEN 'completed'::package_status
            ELSE status
        END,
        updated_at = NOW()
    WHERE id = NEW.customer_package_id;

    RETURN NEW;
END;
$$;

-- Get current active subscription for an org
CREATE OR REPLACE FUNCTION subs_get_active_subscription(p_org_id UUID)
RETURNS TABLE (
    subscription_id UUID,
    plan_id         UUID,
    plan_name       TEXT,
    status          subscription_status,
    period_end      TIMESTAMPTZ,
    seats           INT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN QUERY
    SELECT s.id, s.plan_id, p.name, s.status, s.period_end, s.seats
    FROM subscriptions s
    JOIN plans p ON s.plan_id = p.id
    WHERE s.organization_id = p_org_id
      AND s.status IN ('active', 'trialing')
      AND s.deleted_at IS NULL
    ORDER BY s.created_at DESC
    LIMIT 1;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'plans', 'plan_features', 'subscriptions', 'subscription_events',
        'usage_metrics', 'packages', 'customer_packages', 'memberships',
        'membership_benefits', 'customer_memberships'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION subs_set_updated_at();',
            t
        );
    END LOOP;
END $$;

CREATE TRIGGER trg_subscriptions_validate_transition
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION subs_validate_transition();

CREATE TRIGGER trg_package_usage_check_balance
    BEFORE INSERT ON package_usage
    FOR EACH ROW
    EXECUTE FUNCTION subs_check_package_balance();

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_subscription_overview AS
SELECT
    s.id AS subscription_id,
    s.organization_id,
    p.name AS plan_name,
    s.status, s.billing_cycle,
    s.period_start, s.period_end,
    s.cancel_at_period_end,
    s.trial_start, s.trial_end,
    s.seats,
    EXTRACT(DAY FROM s.period_end - NOW())::INT AS days_until_renewal
FROM subscriptions s
JOIN plans p ON s.plan_id = p.id
WHERE s.status IN ('active', 'trialing')
  AND s.deleted_at IS NULL;

CREATE OR REPLACE VIEW v_usage_vs_limits AS
SELECT
    um.organization_id,
    um.metric_key,
    um.value AS current_usage,
    um.limit_value AS plan_limit,
    ROUND(um.value::NUMERIC / NULLIF(um.limit_value, 0) * 100, 1) AS utilization_pct,
    um.period_start,
    um.period_end
FROM usage_metrics um
WHERE um.period_start = DATE_TRUNC('month', NOW())::DATE
ORDER BY utilization_pct DESC NULLS LAST;

CREATE OR REPLACE VIEW v_expiring_packages AS
SELECT
    cp.id, cp.organization_id, cp.customer_id,
    p.name AS package_name, cp.package_type,
    cp.sessions_remaining, cp.expires_at,
    EXTRACT(DAY FROM cp.expires_at - NOW())::INT AS days_until_expiry
FROM customer_packages cp
JOIN packages p ON cp.package_id = p.id
WHERE cp.status  = 'active'
  AND cp.expires_at IS NOT NULL
  AND cp.expires_at > NOW()
  AND cp.expires_at < NOW() + INTERVAL '14 days'
ORDER BY cp.expires_at;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subs_isolation ON subscriptions FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE usage_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY usage_isolation ON usage_metrics FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE customer_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY cust_pkg_isolation ON customer_packages FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE customer_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY cust_mem_isolation ON customer_memberships FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_usage_org_key
    ON organization_id, metric_key FROM usage_metrics;

CREATE STATISTICS IF NOT EXISTS stats_cust_pkg_org_status
    ON organization_id, status FROM customer_packages;

ANALYZE;

COMMIT;
