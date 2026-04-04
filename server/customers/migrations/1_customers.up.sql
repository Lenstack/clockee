-- ============================================================================
-- MICROSERVICE: customers
-- Version:      001
-- Description:  Customer/contact management for any SaaS platform. Covers
--               identity, segmentation, custom fields, notes, client portal
--               tokens, opt-outs (GDPR/LGPD/TCPA), loyalty ledger, and
--               referral tracking. Fully multi-tenant.
-- PostgreSQL:   14+
-- Dependencies: organizations service (organization_id FK assumed to exist
--               in that service's schema or via FDW)
-- ============================================================================

BEGIN;

-- ============================================================================
-- SCHEMA VERSION
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     TEXT        PRIMARY KEY,
    service     TEXT        NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checksum    TEXT
);

INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'customers', md5('customers-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE customer_segment AS ENUM (
    'new', 'returning', 'vip', 'at_risk', 'churned', 'prospect'
);

CREATE TYPE customer_gender AS ENUM (
    'male', 'female', 'non_binary', 'prefer_not_to_say', 'other'
);

CREATE TYPE note_visibility AS ENUM ('public', 'internal');

CREATE TYPE opt_out_type AS ENUM (
    'all', 'marketing', 'transactional', 'reminders', 'ai_messages'
);

CREATE TYPE opt_out_channel AS ENUM (
    'email', 'sms', 'whatsapp', 'push', 'in_app'
);

CREATE TYPE referral_status AS ENUM (
    'pending', 'completed', 'paid', 'void'
);

CREATE TYPE loyalty_tx_type AS ENUM (
    'earn', 'redeem', 'adjust', 'expire'
);

-- ============================================================================
-- CUSTOMERS
-- ============================================================================
CREATE TABLE customers (
    id                      UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID                NOT NULL,   -- FK → organizations service
    -- Optional link to an authenticated user account
    user_id                 UUID,                           -- FK → authentication service

    -- Identity
    name                    TEXT                NOT NULL,
    email                   VARCHAR(255)        NOT NULL,
    phone                   TEXT,
    gender                  customer_gender,
    date_of_birth           DATE,
    avatar_url              TEXT,

    -- Classification
    segment                 customer_segment    NOT NULL DEFAULT 'new',
    tags                    TEXT[]              NOT NULL DEFAULT '{}',
    is_blocked              BOOLEAN             NOT NULL DEFAULT FALSE,
    block_reason            TEXT,

    -- Contact preferences
    preferred_locale        TEXT                NOT NULL DEFAULT 'en',
    preferred_timezone      TEXT,

    -- Acquisition
    source                  TEXT,               -- 'booking_page', 'import', 'api', etc.
    referral_code           TEXT,               -- this customer's shareable code
    referred_by_id          UUID                REFERENCES customers (id) ON DELETE SET NULL,

    -- External payment provider link (IDs only, no secrets)
    stripe_customer_id      TEXT,

    -- Custom fields (tenant-defined schema)
    custom_fields           JSONB               NOT NULL DEFAULT '{}'::JSONB,
    address                 JSONB,

    -- Cached statistics (updated by trigger / background job)
    total_bookings          INT                 NOT NULL DEFAULT 0 CHECK (total_bookings >= 0),
    total_no_shows          INT                 NOT NULL DEFAULT 0 CHECK (total_no_shows >= 0),
    total_cancellations     INT                 NOT NULL DEFAULT 0 CHECK (total_cancellations >= 0),
    total_spent             NUMERIC(12,2)       NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    loyalty_points          INT                 NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
    last_activity_at        TIMESTAMPTZ,

    -- Extensible
    metadata                JSONB               NOT NULL DEFAULT '{}'::JSONB,

    -- Soft-delete
    created_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT customers_email_format CHECK (
        email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
    ),
    CONSTRAINT customers_org_email_unique UNIQUE (organization_id, email)
);

CREATE INDEX idx_customers_org        ON customers (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_email      ON customers (organization_id, email) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_phone      ON customers (organization_id, phone)
    WHERE phone IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_customers_user       ON customers (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_customers_stripe     ON customers (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_customers_segment    ON customers (organization_id, segment) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_tags       ON customers USING GIN (tags);
CREATE INDEX idx_customers_custom     ON customers USING GIN (custom_fields);
CREATE INDEX idx_customers_name_trgm  ON customers USING GIN (name gin_trgm_ops);
CREATE INDEX idx_customers_referral   ON customers (referral_code) WHERE referral_code IS NOT NULL;
CREATE INDEX idx_customers_blocked    ON customers (organization_id, is_blocked) WHERE is_blocked = TRUE;
CREATE INDEX idx_customers_activity   ON customers (organization_id, last_activity_at DESC)
    WHERE deleted_at IS NULL;

COMMENT ON TABLE  customers IS 'Core CRM entity. One record per (organization, email). Multi-tenant.';
COMMENT ON COLUMN customers.custom_fields IS 'Tenant-defined flexible attributes (validated by app layer).';
COMMENT ON COLUMN customers.total_spent IS 'Denormalized from payments service; updated async.';

-- ============================================================================
-- CUSTOMER NOTES  (internal / public, threaded)
-- ============================================================================
CREATE TABLE customer_notes (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID            NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    organization_id UUID            NOT NULL,
    created_by      UUID,           -- FK → auth.users
    content         TEXT            NOT NULL,
    visibility      note_visibility NOT NULL DEFAULT 'internal',
    pinned          BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_cust_notes_customer ON customer_notes (customer_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_cust_notes_org      ON customer_notes (organization_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_cust_notes_pinned   ON customer_notes (customer_id, pinned) WHERE pinned = TRUE;

-- ============================================================================
-- CLIENT PORTAL TOKENS
-- Tokenized access (magic-link style) — no full auth account required.
-- token_hash = SHA-256(raw_token)
-- ============================================================================
CREATE TABLE client_portal_tokens (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    customer_id     UUID        NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    token_hash      TEXT        NOT NULL,
    permissions     TEXT[]      NOT NULL DEFAULT ARRAY['view_bookings', 'cancel', 'reschedule'],
    ip_address      INET,
    last_used_at    TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT portal_tokens_hash_unique UNIQUE (token_hash),
    CONSTRAINT portal_tokens_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_portal_token_hash     ON client_portal_tokens (token_hash);
CREATE INDEX idx_portal_token_customer ON client_portal_tokens (customer_id);
CREATE INDEX idx_portal_token_expires  ON client_portal_tokens (expires_at DESC);

COMMENT ON COLUMN client_portal_tokens.token_hash IS
    'SHA-256(raw_token). App emails raw token; DB stores only hash.';

-- ============================================================================
-- MESSAGE OPT-OUTS  (GDPR / LGPD / TCPA compliance)
-- ============================================================================
CREATE TABLE message_opt_outs (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    customer_id     UUID            REFERENCES customers (id) ON DELETE SET NULL,
    channel         opt_out_channel NOT NULL,
    contact_value   TEXT            NOT NULL,   -- email address or phone number
    opt_out_type    opt_out_type    NOT NULL DEFAULT 'all',
    opted_out_at    TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    opted_out_via   TEXT            CHECK (opted_out_via IN (
        'stop_reply', 'settings', 'staff', 'api', 'import', 'unsubscribe_link'
    )),
    opted_in_at     TIMESTAMPTZ,    -- re-opt-in timestamp
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    notes           TEXT,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT opt_outs_unique UNIQUE (organization_id, channel, contact_value, opt_out_type)
);

CREATE INDEX idx_opt_outs_lookup   ON message_opt_outs (organization_id, channel, contact_value) WHERE is_active;
CREATE INDEX idx_opt_outs_customer ON message_opt_outs (customer_id) WHERE customer_id IS NOT NULL;

COMMENT ON TABLE message_opt_outs IS
    'Legal compliance: GDPR Art.7, LGPD Art.8, TCPA consent revocation per channel.';

-- ============================================================================
-- LOYALTY POINTS LEDGER
-- Double-entry style: every change is a new row for auditability.
-- ============================================================================
CREATE TABLE loyalty_ledger (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    customer_id     UUID            NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    -- Reference to triggering event (flexible — any service can write)
    reference_type  TEXT,           -- 'payment', 'booking', 'redemption', 'adjustment'
    reference_id    UUID,
    transaction_type loyalty_tx_type NOT NULL,
    points          INT             NOT NULL,   -- positive = earn, negative = redeem/expire
    balance_after   INT             NOT NULL CHECK (balance_after >= 0),
    description     TEXT,
    expires_at      TIMESTAMPTZ,    -- for expiring loyalty batches
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- Append-only; no updated_at
CREATE INDEX idx_loyalty_customer ON loyalty_ledger (customer_id, created_at DESC);
CREATE INDEX idx_loyalty_org      ON loyalty_ledger (organization_id, created_at DESC);
CREATE INDEX idx_loyalty_ref      ON loyalty_ledger (reference_type, reference_id)
    WHERE reference_id IS NOT NULL;
CREATE INDEX idx_loyalty_expires  ON loyalty_ledger (expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_loyalty_brin     ON loyalty_ledger USING BRIN (created_at);

COMMENT ON TABLE  loyalty_ledger IS 'Append-only loyalty point ledger. balance_after is denormalized for performance.';
COMMENT ON COLUMN loyalty_ledger.points IS 'Signed integer: positive=earn, negative=redeem/expire.';

-- ============================================================================
-- REFERRALS
-- ============================================================================
CREATE TABLE referrals (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,
    referrer_customer_id    UUID            NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    referred_customer_id    UUID            REFERENCES customers (id) ON DELETE SET NULL,
    referral_code           TEXT            NOT NULL,
    status                  referral_status NOT NULL DEFAULT 'pending',
    -- Reward (resolved by billing/payments service)
    reward_type             TEXT            CHECK (reward_type IN ('fixed', 'percentage', 'credit', 'none')),
    reward_value            NUMERIC(12,2),
    rewarded_at             TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    metadata                JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT referrals_code_unique UNIQUE (organization_id, referral_code)
);

CREATE INDEX idx_referrals_org      ON referrals (organization_id, status);
CREATE INDEX idx_referrals_referrer ON referrals (referrer_customer_id);
CREATE INDEX idx_referrals_referred ON referrals (referred_customer_id) WHERE referred_customer_id IS NOT NULL;
CREATE INDEX idx_referrals_code     ON referrals (referral_code);

-- ============================================================================
-- CUSTOMER TAGS  (many-to-many with a tags catalogue)
-- ============================================================================
CREATE TABLE customer_tag_catalog (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    name            TEXT        NOT NULL,
    color           TEXT        NOT NULL DEFAULT '#6b7280',
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT tag_catalog_unique UNIQUE (organization_id, name)
);

CREATE INDEX idx_tag_catalog_org ON customer_tag_catalog (organization_id) WHERE deleted_at IS NULL;

CREATE TABLE customer_tag_assignments (
    customer_id UUID        NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    tag_id      UUID        NOT NULL REFERENCES customer_tag_catalog (id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (customer_id, tag_id)
);

CREATE INDEX idx_tag_assign_tag      ON customer_tag_assignments (tag_id);
CREATE INDEX idx_tag_assign_customer ON customer_tag_assignments (customer_id);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION cust_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Recalculate customer segment based on booking history
CREATE OR REPLACE FUNCTION cust_refresh_segment(p_customer_id UUID)
RETURNS customer_segment
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_seg   customer_segment;
    v_total INT;
BEGIN
    SELECT total_bookings INTO v_total
    FROM customers WHERE id = p_customer_id;

    v_seg := CASE
        WHEN v_total >= 10 THEN 'vip'::customer_segment
        WHEN v_total >= 2  THEN 'returning'::customer_segment
        ELSE 'new'::customer_segment
    END;

    UPDATE customers SET segment = v_seg, updated_at = NOW()
    WHERE id = p_customer_id;

    RETURN v_seg;
END;
$$;

-- Record a loyalty point transaction (atomic balance update)
CREATE OR REPLACE FUNCTION cust_record_loyalty(
    p_org_id        UUID,
    p_customer_id   UUID,
    p_type          loyalty_tx_type,
    p_points        INT,
    p_ref_type      TEXT    DEFAULT NULL,
    p_ref_id        UUID    DEFAULT NULL,
    p_description   TEXT    DEFAULT NULL
)
RETURNS INT   -- new balance
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_new_balance INT;
BEGIN
    UPDATE customers
    SET loyalty_points = loyalty_points + p_points,
        updated_at     = NOW()
    WHERE id = p_customer_id
      AND organization_id = p_org_id
    RETURNING loyalty_points INTO v_new_balance;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Customer % not found in org %', p_customer_id, p_org_id;
    END IF;

    IF v_new_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient loyalty points (balance would be %)', v_new_balance;
    END IF;

    INSERT INTO loyalty_ledger (
        organization_id, customer_id, reference_type, reference_id,
        transaction_type, points, balance_after, description
    ) VALUES (
        p_org_id, p_customer_id, p_ref_type, p_ref_id,
        p_type, p_points, v_new_balance, p_description
    );

    RETURN v_new_balance;
END;
$$;

-- Check opt-out status before sending a message
CREATE OR REPLACE FUNCTION cust_is_opted_out(
    p_org_id        UUID,
    p_channel       opt_out_channel,
    p_contact_value TEXT,
    p_opt_out_type  opt_out_type DEFAULT 'all'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM message_opt_outs
        WHERE organization_id = p_org_id
          AND channel         = p_channel
          AND contact_value   = p_contact_value
          AND opt_out_type    IN ('all', p_opt_out_type)
          AND is_active       = TRUE
    );
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'customers', 'customer_notes', 'message_opt_outs',
        'referrals', 'customer_tag_catalog'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION cust_set_updated_at();',
            t
        );
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_customers_overview AS
SELECT
    c.id, c.organization_id,
    c.name, c.email, c.phone, c.segment,
    c.total_bookings, c.total_spent,
    c.loyalty_points, c.tags,
    c.is_blocked, c.last_activity_at,
    c.created_at AS customer_since,
    EXTRACT(DAY FROM NOW() - c.last_activity_at)::INT AS days_since_activity,
    CASE
        WHEN c.total_bookings > 0 THEN (c.total_spent / c.total_bookings)::NUMERIC(10,2)
        ELSE 0
    END AS avg_booking_value
FROM customers c
WHERE c.deleted_at IS NULL;

CREATE OR REPLACE VIEW v_customer_opt_outs AS
SELECT
    o.id, o.organization_id,
    o.customer_id, c.name AS customer_name, c.email,
    o.channel, o.opt_out_type, o.contact_value,
    o.opted_out_at, o.opted_out_via, o.is_active
FROM message_opt_outs o
LEFT JOIN customers c ON o.customer_id = c.id
ORDER BY o.opted_out_at DESC;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY customers_org_isolation ON customers
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE customer_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY customer_notes_org_isolation ON customer_notes
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE loyalty_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY loyalty_ledger_org_isolation ON loyalty_ledger
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE message_opt_outs ENABLE ROW LEVEL SECURITY;
CREATE POLICY opt_outs_org_isolation ON message_opt_outs
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY referrals_org_isolation ON referrals
    FOR ALL
    USING (
        organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin'
    );

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_customers_org_segment
    ON organization_id, segment FROM customers;

CREATE STATISTICS IF NOT EXISTS stats_opt_outs_org_channel
    ON organization_id, channel FROM message_opt_outs;

ANALYZE;

COMMIT;
