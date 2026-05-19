-- ============================================================================
-- MICROSERVICE: scheduling
-- Version:      004
-- Description:  Promo codes, reviews, service-business rule junction
-- ============================================================================

-- ============================================================================
-- PROMO CODES
-- ============================================================================
CREATE TABLE IF NOT EXISTS promo_codes (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID,
    code                TEXT            NOT NULL,
    type                TEXT            NOT NULL CHECK (type IN ('fixed', 'percentage')),
    value               NUMERIC(12,2)   NOT NULL CHECK (value > 0),
    currency            TEXT,
    max_uses            INT             CHECK (max_uses > 0),
    uses_count          INT             NOT NULL DEFAULT 0,
    min_booking_value   NUMERIC(12,2)   CHECK (min_booking_value > 0),
    applicable_services TEXT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    starts_at           TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT promo_codes_code_unique UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_promo_org ON promo_codes (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_promo_code ON promo_codes (code) WHERE deleted_at IS NULL AND is_active = TRUE;

-- ============================================================================
-- REVIEWS
-- ============================================================================
CREATE TABLE IF NOT EXISTS reviews (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    appointment_id  UUID            REFERENCES appointments (id) ON DELETE SET NULL,
    customer_id     UUID            NOT NULL,
    staff_id        UUID            REFERENCES staff (id) ON DELETE SET NULL,
    service_id      UUID            REFERENCES services (id) ON DELETE SET NULL,
    rating          INT             NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title           TEXT,
    comment         TEXT,
    is_public       BOOLEAN         NOT NULL DEFAULT TRUE,
    is_verified     BOOLEAN         NOT NULL DEFAULT FALSE,
    response        TEXT,
    responded_at    TIMESTAMPTZ,
    responded_by    UUID,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reviews_org  ON reviews (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_appt ON reviews (appointment_id);
CREATE INDEX IF NOT EXISTS idx_reviews_staff ON reviews (staff_id);

-- ============================================================================
-- SERVICE ↔ BUSINESS RULES junction
-- ============================================================================
CREATE TABLE IF NOT EXISTS service_business_rules (
    service_id      UUID    NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    business_rule_id UUID   NOT NULL REFERENCES business_rules (id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (service_id, business_rule_id)
);

CREATE INDEX IF NOT EXISTS idx_sbr_service ON service_business_rules (service_id);
CREATE INDEX IF NOT EXISTS idx_sbr_rule    ON service_business_rules (business_rule_id);
