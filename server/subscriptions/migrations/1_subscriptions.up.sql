-- ============================================================================
-- CLOCKEE - Subscriptions Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE subscription_status AS ENUM ('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused', 'cancelled');
CREATE TYPE billing_cycle AS ENUM ('monthly', 'yearly');
CREATE TYPE payout_status AS ENUM ('pending', 'in_transit', 'paid', 'failed', 'cancelled');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');

-- ============================================================================
-- PLANS
-- ============================================================================
CREATE TABLE plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      TEXT NOT NULL,
    price_id        TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    description     TEXT,
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    currency        TEXT DEFAULT 'USD',
    "interval"      TEXT NOT NULL CHECK ("interval" IN ('month', 'year', 'week', 'day')),
    interval_count  INT DEFAULT 1 CHECK (interval_count > 0),
    features        JSONB DEFAULT '[]'::JSONB,
    free_trial_days INT DEFAULT 0 CHECK (free_trial_days >= 0),
    is_active       BOOLEAN DEFAULT TRUE,
    is_popular      BOOLEAN DEFAULT FALSE,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_plans_product ON plans(product_id);
CREATE INDEX idx_plans_price   ON plans(price_id);
CREATE INDEX idx_plans_active  ON plans(is_active, sort_order);

CREATE TABLE plan_features (
    plan_id         UUID REFERENCES plans(id) ON DELETE CASCADE,
    feature_key     TEXT NOT NULL CHECK (feature_key IN (
        'bookings_per_month', 'staff_members', 'services', 'locations',
        'ai_conversations_per_month', 'sms_notifications_per_month',
        'email_notifications_per_month', 'calendar_integrations',
        'social_channels', 'custom_forms', 'api_calls_per_day',
        'storage_mb', 'video_call_minutes_per_month',
        'packages_enabled', 'client_portal_enabled',
        'memberships_enabled', 'marketplace_listing',
        'remove_branding', 'white_label', 'sso', 'audit_log'
    )),
    value_type      TEXT CHECK (value_type IN ('int', 'boolean')),
    int_value       INT,
    bool_value      BOOLEAN,
    is_hard_limit   BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(plan_id, feature_key),
    CHECK (
        (value_type = 'int' AND int_value IS NOT NULL AND bool_value IS NULL) OR
        (value_type = 'boolean' AND bool_value IS NOT NULL AND int_value IS NULL)
    )
);

CREATE INDEX idx_plan_features_plan ON plan_features(plan_id);

-- ============================================================================
-- SUBSCRIPTIONS
-- ============================================================================
CREATE TABLE subscriptions (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    plan_id                 UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
    stripe_subscription_id  TEXT NOT NULL UNIQUE,
    stripe_customer_id      TEXT NOT NULL,
    status                  subscription_status NOT NULL,
    billing_cycle           billing_cycle NOT NULL DEFAULT 'monthly',
    period_start            TIMESTAMPTZ NOT NULL,
    period_end              TIMESTAMPTZ NOT NULL,
    cancel_at_period_end    BOOLEAN DEFAULT FALSE,
    canceled_at             TIMESTAMPTZ,
    cancel_reason           TEXT,
    trial_start             TIMESTAMPTZ,
    trial_end               TIMESTAMPTZ,
    seats                   INT DEFAULT 1 CHECK (seats > 0),
    provider_sub_id         TEXT,
    provider_customer_id    TEXT,
    payment_method_id       UUID,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, stripe_subscription_id),
    CHECK (period_end > period_start)
);

CREATE UNIQUE INDEX idx_one_active_subscription ON subscriptions(organization_id)
    WHERE status IN ('active', 'trialing') AND deleted_at IS NULL;
CREATE INDEX idx_subscriptions_org    ON subscriptions(organization_id);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_active ON subscriptions(organization_id, status)
    WHERE status IN ('active', 'trialing') AND deleted_at IS NULL;
CREATE INDEX idx_subscriptions_period ON subscriptions(period_end DESC) WHERE status IN ('active', 'trialing');

-- Add FK: subscriptions → payment_methods
ALTER TABLE subscriptions ADD CONSTRAINT fk_sub_payment_method
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id);

-- ============================================================================
-- SUBSCRIPTION EVENTS
-- ============================================================================
CREATE TABLE subscription_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    stripe_event_id     TEXT NOT NULL UNIQUE,
    event_type          TEXT NOT NULL,
    payload             JSONB NOT NULL,
    processed           BOOLEAN DEFAULT FALSE,
    processed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_sub_events_sub       ON subscription_events(subscription_id);
CREATE INDEX idx_sub_events_stripe    ON subscription_events(stripe_event_id);
CREATE INDEX idx_sub_events_processed ON subscription_events(processed, created_at);

-- ============================================================================
-- USAGE METRICS
-- ============================================================================
CREATE TABLE usage_metrics (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    metric_key      TEXT NOT NULL,
    period_start    DATE NOT NULL,
    period_end      DATE NOT NULL,
    value           INT DEFAULT 0 CHECK (value >= 0),
    limit_value     INT,
    last_reset_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, metric_key, period_start),
    CHECK (period_end >= period_start)
);

CREATE INDEX idx_usage_metrics_org    ON usage_metrics(organization_id, period_start, period_end);
CREATE INDEX idx_usage_metrics_key    ON usage_metrics(metric_key, period_start);

-- ============================================================================
-- PLATFORM PAYOUTS
-- ============================================================================
CREATE TABLE payouts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    amount              NUMERIC(12,2) NOT NULL,
    currency            currency_code NOT NULL DEFAULT 'USD',
    status              payout_status NOT NULL DEFAULT 'pending',
    provider_payout_id  TEXT,
    period_start        TIMESTAMPTZ NOT NULL,
    period_end          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payouts_org ON payouts(organization_id, status);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Usage metrics
CREATE OR REPLACE FUNCTION update_usage_metrics()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_period_start DATE; v_period_end DATE;
BEGIN
    v_period_start := DATE_TRUNC('month', NEW.created_at)::DATE;
    v_period_end   := (DATE_TRUNC('month', NEW.created_at) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    INSERT INTO usage_metrics(organization_id, metric_key, period_start, period_end, value)
    VALUES(NEW.organization_id, 'bookings_per_month', v_period_start, v_period_end, 1)
    ON CONFLICT(organization_id, metric_key, period_start)
    DO UPDATE SET value = usage_metrics.value + 1, updated_at = NOW();
    RETURN NEW;
END; $$;

-- Plan limits enforcement
CREATE OR REPLACE FUNCTION check_plan_limits()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_plan_id UUID; v_limit INT; v_current_usage INT; v_is_hard_limit BOOLEAN;
BEGIN
    SELECT s.plan_id INTO v_plan_id FROM subscriptions s
    WHERE s.organization_id = NEW.organization_id AND s.status IN ('active', 'trialing')
      AND s.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 1;

    IF v_plan_id IS NULL THEN RETURN NEW; END IF;

    SELECT int_value, is_hard_limit INTO v_limit, v_is_hard_limit
    FROM plan_features WHERE plan_id = v_plan_id AND feature_key = 'bookings_per_month' AND value_type = 'int';

    IF v_limit IS NOT NULL AND v_is_hard_limit THEN
        SELECT COALESCE(value, 0) INTO v_current_usage FROM usage_metrics
        WHERE organization_id = NEW.organization_id AND metric_key = 'bookings_per_month'
          AND period_start = DATE_TRUNC('month', NOW())::DATE FOR UPDATE;
        IF v_current_usage >= v_limit THEN
            RAISE EXCEPTION 'Monthly booking limit (%) reached for current plan', v_limit;
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Subscription state validation
CREATE OR REPLACE FUNCTION validate_subscription_transition()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'canceled' AND NEW.status IN ('active', 'trialing') THEN
            RAISE EXCEPTION 'Cannot reactivate a canceled subscription';
        END IF;
        IF NEW.period_end <= NEW.period_start THEN
            RAISE EXCEPTION 'Invalid subscription period: end must be after start';
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'plans', 'plan_features', 'subscriptions', 'subscription_events',
                     'usage_metrics', 'payouts'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

CREATE TRIGGER trg_appt_usage_metrics
    AFTER INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION update_usage_metrics();

CREATE TRIGGER trg_appt_plan_limits
    BEFORE INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION check_plan_limits();

CREATE TRIGGER trg_subscription_validate
    BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION validate_subscription_transition();
