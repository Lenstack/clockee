-- ============================================================================
-- MICROSERVICE: subscriptions (promo codes)
-- Version:      002
-- Description:  Promo/discount code system — codes with usage limits,
--               expiry, minimum booking values, and service scoping.
-- ============================================================================

CREATE TABLE IF NOT EXISTS promo_codes (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    code                TEXT            NOT NULL,
    type                TEXT            NOT NULL CHECK (type IN ('percentage', 'fixed_amount')),
    value               NUMERIC(12,2)   NOT NULL DEFAULT 0,
    currency            TEXT            DEFAULT 'USD',
    max_uses            INT,
    uses_count          INT             NOT NULL DEFAULT 0,
    min_booking_value   NUMERIC(12,2),
    applicable_services TEXT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    starts_at           TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ,
    deleted_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_pc_code ON promo_codes (organization_id, code) WHERE deleted_at IS NULL;
CREATE INDEX idx_pc_org ON promo_codes (organization_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS promo_code_redemptions (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    promo_code_id   UUID            NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
    organization_id UUID            NOT NULL,
    appointment_id  UUID,
    customer_id     UUID,
    discount_amount NUMERIC(12,2)   NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pcr_code ON promo_code_redemptions (promo_code_id);
CREATE INDEX idx_pcr_org  ON promo_code_redemptions (organization_id);
