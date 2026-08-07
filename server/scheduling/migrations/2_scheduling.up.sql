-- ============================================================================
-- MICROSERVICE: scheduling
-- Version:      002
-- Description:  Business rules, forms, form assignments, and form submissions
-- ============================================================================

-- ============================================================================
-- BUSINESS RULES
-- ============================================================================
CREATE TABLE IF NOT EXISTS business_rules (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    name            TEXT            NOT NULL,
    type            TEXT            NOT NULL,
    conditions      JSONB           NOT NULL DEFAULT '{}'::JSONB,
    actions         JSONB           NOT NULL DEFAULT '{}'::JSONB,
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    priority        INT             NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bizrules_org ON business_rules (organization_id)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_bizrules_type ON business_rules (organization_id, type)
    WHERE is_active = TRUE AND deleted_at IS NULL;

-- ============================================================================
-- FORMS  (custom intake / checkout forms)
-- ============================================================================
CREATE TABLE IF NOT EXISTS forms (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    name            TEXT            NOT NULL,
    description     TEXT,
    fields          JSONB           NOT NULL DEFAULT '[]'::JSONB,
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_forms_org ON forms (organization_id)
    WHERE deleted_at IS NULL;

-- ============================================================================
-- FORM ASSIGNMENTS  (form → service mappings)
-- ============================================================================
CREATE TABLE IF NOT EXISTS form_assignments (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    form_id         UUID            NOT NULL REFERENCES forms (id) ON DELETE CASCADE,
    service_id      UUID            REFERENCES services (id) ON DELETE CASCADE,
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE (form_id, service_id)
);

CREATE INDEX IF NOT EXISTS idx_form_assign_form    ON form_assignments (form_id)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_form_assign_service ON form_assignments (service_id)
    WHERE deleted_at IS NULL;

-- ============================================================================
-- FORM SUBMISSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS form_submissions (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    form_id         UUID            NOT NULL REFERENCES forms (id) ON DELETE CASCADE,
    appointment_id  UUID            REFERENCES appointments (id) ON DELETE SET NULL,
    customer_id     UUID,
    responses       JSONB           NOT NULL DEFAULT '{}'::JSONB,
    submitted_at    TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_form_sub_form       ON form_submissions (form_id);
CREATE INDEX IF NOT EXISTS idx_form_sub_appt       ON form_submissions (appointment_id);
CREATE INDEX IF NOT EXISTS idx_form_sub_customer   ON form_submissions (customer_id);
