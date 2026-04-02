-- ============================================================================
-- CLOCKEE - Subscriptions Service Database Enhancements
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- Index for role checks
CREATE INDEX idx_members_lookup ON members(user_id, organization_id, role) WHERE deleted_at IS NULL;

-- Index for plan feature lookups
CREATE INDEX idx_plan_features_lookup ON plan_features(plan_id, feature_key);

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE subscription_change_type AS ENUM (
    'created', 'updated', 'paused', 'resumed', 'canceled', 
    'upgraded', 'downgraded', 'renewed', 'seats_changed'
);

-- ============================================================================
-- SUBSCRIPTION CHANGES (Audit Log)
-- ============================================================================
CREATE TABLE subscription_changes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL,
    organization_id    UUID NOT NULL,
    change_type         subscription_change_type NOT NULL,
    field_changed       TEXT,
    old_value           TEXT,
    new_value           TEXT,
    reason              TEXT,
    changed_by          UUID,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_sub_changes_sub ON subscription_changes(subscription_id);
CREATE INDEX idx_sub_changes_org ON subscription_changes(organization_id);
CREATE INDEX idx_sub_changes_type ON subscription_changes(change_type, created_at);
CREATE INDEX idx_sub_changes_by ON subscription_changes(changed_by, created_at);

-- ============================================================================
-- SUBSCRIPTION WEBHOOKS
-- ============================================================================
CREATE TABLE subscription_webhooks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    name                TEXT NOT NULL,
    url                 TEXT NOT NULL,
    events              TEXT[] NOT NULL,
    secret              TEXT NOT NULL,
    is_active           BOOLEAN DEFAULT TRUE,
    last_event_id       UUID,
    last_delivered_at   TIMESTAMPTZ,
    failure_count       INT DEFAULT 0,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, url)
);

CREATE INDEX idx_sub_webhooks_org ON subscription_webhooks(organization_id, is_active);

-- Webhook delivery log
CREATE TABLE subscription_webhook_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_id          UUID NOT NULL REFERENCES subscription_webhooks(id) ON DELETE CASCADE,
    event_id            UUID NOT NULL,
    event_type          TEXT NOT NULL,
    payload             JSONB NOT NULL,
    status_code         INT,
    success             BOOLEAN NOT NULL,
    error_message       TEXT,
    response_time_ms    INT,
    retry_count         INT DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sub_webhook_logs_webhook ON subscription_webhook_logs(webhook_id, created_at);
CREATE INDEX idx_sub_webhook_logs_event ON subscription_webhook_logs(event_id);

-- ============================================================================
-- SUBSCRIPTION AUDIT LOGS
-- ============================================================================
CREATE TABLE subscription_audit_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL,
    organization_id     UUID NOT NULL,
    action              TEXT NOT NULL,
    actor_id            UUID,
    actor_type          TEXT, -- "user" | "system" | "stripe"
    description         TEXT,
    old_state           JSONB,
    new_state           JSONB,
    ip_address          TEXT,
    user_agent          TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sub_audit_sub ON subscription_audit_logs(subscription_id);
CREATE INDEX idx_sub_audit_org ON subscription_audit_logs(organization_id);
CREATE INDEX idx_sub_audit_actor ON subscription_audit_logs(actor_id, created_at);
CREATE INDEX idx_sub_audit_action ON subscription_audit_logs(action, created_at);

-- ============================================================================
-- ENHANCE SUBSCRIPTIONS TABLE (Pause/Resume support)
-- ============================================================================
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS is_paused BOOLEAN DEFAULT FALSE;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS pause_expires_at TIMESTAMPTZ;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS pause_reason TEXT;

CREATE INDEX idx_subscriptions_paused ON subscriptions(is_paused, paused_at);

-- ============================================================================
-- USAGE METRICS ENHANCEMENTS
-- ============================================================================
ALTER TABLE usage_metrics ADD COLUMN IF NOT EXISTS subscription_id UUID;
ALTER TABLE usage_metrics ADD COLUMN IF NOT EXISTS is_estimated BOOLEAN DEFAULT FALSE;

CREATE INDEX idx_usage_metrics_sub ON usage_metrics(subscription_id);

-- ============================================================================
-- TRIGGER FUNCTION FOR AUTO-RECORDING CHANGES
-- ============================================================================
CREATE OR REPLACE FUNCTION record_subscription_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO subscription_changes (subscription_id, organization_id, change_type, new_value, created_at)
        VALUES (NEW.id, NEW.organization_id, 'created', jsonb_build_object('status', NEW.status)::text, NOW());
        RETURN NEW;
    END IF;
    
    IF TG_OP = 'UPDATE' THEN
        -- Record status change
        IF OLD.status <> NEW.status THEN
            INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, old_value, new_value, created_at)
            VALUES (NEW.id, NEW.organization_id, 'updated', 'status', OLD.status, NEW.status, NOW());
        END IF;
        
        -- Record plan change
        IF OLD.plan_id <> NEW.plan_id THEN
            INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, old_value, new_value, created_at)
            VALUES (NEW.id, NEW.organization_id, 'updated', 'plan_id', OLD.plan_id::text, NEW.plan_id::text, NOW());
        END IF;
        
        -- Record seats change
        IF OLD.seats <> NEW.seats THEN
            INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, old_value, new_value, created_at)
            VALUES (NEW.id, NEW.organization_id, 'updated', 'seats', OLD.seats::text, NEW.seats::text, NOW());
        END IF;
        
        -- Record pause state
        IF OLD.is_paused <> NEW.is_paused THEN
            IF NEW.is_paused THEN
                INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, new_value, reason, created_at)
                VALUES (NEW.id, NEW.organization_id, 'paused', 'is_paused', 'true', NEW.pause_reason, NOW());
            ELSE
                INSERT INTO subscription_changes (subscription_id, organization_id, change_type, field_changed, new_value, created_at)
                VALUES (NEW.id, NEW.organization_id, 'resumed', 'is_paused', 'false', NOW());
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END; $$;

-- Create trigger
DROP TRIGGER IF EXISTS trg_record_subscription_change ON subscriptions;
CREATE TRIGGER trg_record_subscription_change
    AFTER INSERT OR UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION record_subscription_change();

-- ============================================================================
-- FUNCTION: Reset monthly usage (called by scheduler)
-- ============================================================================
CREATE OR REPLACE FUNCTION reset_monthly_usage(p_organization_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE v_period_start DATE; v_period_end DATE;
BEGIN
    v_period_start := DATE_TRUNC('month', NOW())::DATE;
    v_period_end := (DATE_TRUNC('month', NOW()) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    
    UPDATE usage_metrics 
    SET value = 0, last_reset_at = NOW(), updated_at = NOW()
    WHERE organization_id = p_organization_id 
      AND metric_key = 'bookings_per_month'
      AND period_start = v_period_start;
END; $$;

-- ============================================================================
-- FUNCTION: Get current usage for a feature
-- ============================================================================
CREATE OR REPLACE FUNCTION get_feature_usage(p_organization_id UUID, p_feature_key TEXT)
RETURNS INT LANGUAGE plpgsql AS $$
DECLARE v_count INT;
BEGIN
    CASE p_feature_key
        WHEN 'bookings_per_month' THEN
            SELECT COALESCE(value, 0) INTO v_count 
            FROM usage_metrics 
            WHERE organization_id = p_organization_id 
              AND metric_key = p_feature_key
              AND period_start = DATE_TRUNC('month', NOW())::DATE;
        WHEN 'staff_members' THEN
            SELECT COUNT(*) INTO v_count 
            FROM members 
            WHERE organization_id = p_organization_id 
              AND deleted_at IS NULL;
        WHEN 'services' THEN
            SELECT COUNT(*) INTO v_count 
            FROM services 
            WHERE organization_id = p_organization_id 
              AND deleted_at IS NULL;
        WHEN 'locations' THEN
            SELECT COUNT(*) INTO v_count 
            FROM locations 
            WHERE organization_id = p_organization_id 
              AND deleted_at IS NULL;
        ELSE
            v_count := 0;
    END CASE;
    
    RETURN COALESCE(v_count, 0);
END; $$;
