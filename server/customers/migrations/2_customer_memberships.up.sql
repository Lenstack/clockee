-- ============================================================================
-- MICROSERVICE: customers
-- Version:      002
-- Description:  Customer memberships and packages (relationship tables
--               linking customers to subscription/membership plans and
--               prepaid session packages).
-- ============================================================================

-- ============================================================================
-- CUSTOMER MEMBERSHIPS
-- Tracks which membership plan a customer is subscribed to.
-- ============================================================================
CREATE TABLE customer_memberships (
    id                        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id           UUID        NOT NULL,
    customer_id               UUID        NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    membership_id             UUID        NOT NULL,  -- FK → memberships catalogue
    status                    TEXT        NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('active', 'paused', 'cancelled', 'expired', 'pending')),
    provider_subscription_id  TEXT,                  -- Stripe subscription ID
    provider_payment_method_id TEXT,                 -- Stripe payment method ID
    current_period_start      TIMESTAMPTZ,
    current_period_end        TIMESTAMPTZ,
    trial_ends_at             TIMESTAMPTZ,
    cancelled_at              TIMESTAMPTZ,
    cancel_reason             TEXT,
    metadata                  JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT cm_org_customer_membership_unique UNIQUE (organization_id, customer_id, membership_id)
);

CREATE INDEX idx_cm_org         ON customer_memberships (organization_id) WHERE status = 'active';
CREATE INDEX idx_cm_customer    ON customer_memberships (customer_id, status);
CREATE INDEX idx_cm_status      ON customer_memberships (organization_id, status);
CREATE INDEX idx_cm_period_end  ON customer_memberships (current_period_end) WHERE current_period_end IS NOT NULL;

-- ============================================================================
-- CUSTOMER PACKAGES
-- Prepaid session bundles purchased by customers.
-- ============================================================================
CREATE TABLE customer_packages (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID        NOT NULL,
    customer_id             UUID        NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    package_id              UUID        NOT NULL,  -- FK → packages catalogue
    payment_id              UUID,                  -- FK → payments service
    status                  TEXT        NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'expired', 'cancelled', 'completed', 'paused', 'exhausted')),
    sessions_total          INT,
    sessions_used           INT         NOT NULL DEFAULT 0 CHECK (sessions_used >= 0),
    purchased_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at              TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    notes                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cp_org         ON customer_packages (organization_id) WHERE status = 'active';
CREATE INDEX idx_cp_customer    ON customer_packages (customer_id, status);
CREATE INDEX idx_cp_status      ON customer_packages (organization_id, status);
CREATE INDEX idx_cp_expires     ON customer_packages (expires_at) WHERE expires_at IS NOT NULL AND status = 'active';

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY['customer_memberships', 'customer_packages']) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION cust_set_updated_at();',
            t
        );
    END LOOP;
END $$;
