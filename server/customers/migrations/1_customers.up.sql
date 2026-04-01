-- ============================================================================
-- CLOCKEE - Customers Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE customer_segment AS ENUM ('new', 'returning', 'vip', 'at_risk', 'churned', 'prospect');
CREATE TYPE gender AS ENUM ('male', 'female', 'non_binary', 'prefer_not_to_say', 'other');
CREATE TYPE note_visibility AS ENUM ('public', 'internal');
CREATE TYPE booking_source AS ENUM ('whatsapp', 'instagram', 'facebook_messenger', 'telegram', 'webchat', 'booking_page', 'api', 'staff_manual', 'import', 'pos', 'phone', 'walk_in', 'referral');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');
CREATE TYPE review_status AS ENUM ('pending', 'approved', 'rejected', 'flagged');
CREATE TYPE listing_status AS ENUM ('draft', 'pending_review', 'published', 'suspended', 'unlisted');
CREATE TYPE referral_status AS ENUM ('pending', 'completed', 'paid', 'void');

-- ============================================================================
-- CUSTOMERS
-- ============================================================================
CREATE TABLE customers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    user_id                 UUID,
    name                    TEXT NOT NULL,
    full_name               TEXT GENERATED ALWAYS AS (name) STORED,
    email                   VARCHAR(255) NOT NULL,
    phone                   TEXT,
    gender                  gender,
    date_of_birth           DATE,
    avatar                  TEXT,
    avatar_url              TEXT,
    segment                 customer_segment NOT NULL DEFAULT 'new',
    tags                    TEXT[],
    address                 JSONB,
    custom_fields           JSONB DEFAULT '{}'::JSONB,
    stripe_customer_id      TEXT,
    preferred_locale        TEXT DEFAULT 'en',
    preferred_timezone      TEXT,
    source                  booking_source DEFAULT 'booking_page',
    referral_code           TEXT,
    referred_by_id          UUID,
    loyalty_points          INT NOT NULL DEFAULT 0,
    is_blocked              BOOLEAN NOT NULL DEFAULT FALSE,
    block_reason            TEXT,
    total_bookings          INT DEFAULT 0 CHECK (total_bookings >= 0),
    total_no_shows          INT DEFAULT 0 CHECK (total_no_shows >= 0),
    total_cancellations     INT DEFAULT 0 CHECK (total_cancellations >= 0),
    total_spent             NUMERIC(12,2) DEFAULT 0 CHECK (total_spent >= 0),
    appointment_count       INT NOT NULL DEFAULT 0,
    no_show_count           INT NOT NULL DEFAULT 0,
    last_booking_at         TIMESTAMPTZ,
    last_visit_at           TIMESTAMPTZ,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    CONSTRAINT valid_customer_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    UNIQUE(organization_id, email)
);

CREATE INDEX idx_customers_org      ON customers(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_email    ON customers(organization_id, email) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_phone    ON customers(organization_id, phone) WHERE phone IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_customers_user     ON customers(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_customers_stripe   ON customers(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_customers_segment  ON customers(organization_id, segment) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_tags     ON customers USING GIN(tags);
CREATE INDEX idx_customers_custom   ON customers USING GIN(custom_fields);
CREATE INDEX idx_customers_fts      ON customers USING GIN(name);

-- Customer notes
CREATE TABLE customer_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID NOT NULL,
    organization_id UUID NOT NULL,
    created_by      UUID,
    content         TEXT NOT NULL,
    visibility      note_visibility NOT NULL DEFAULT 'internal',
    pinned          BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cust_notes_customer ON customer_notes(customer_id) WHERE deleted_at IS NULL;

-- Client portal tokens
CREATE TABLE client_portal_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    customer_id     UUID NOT NULL,
    token_hash      TEXT NOT NULL UNIQUE,
    permissions     TEXT[] NOT NULL DEFAULT ARRAY['view_appointments', 'cancel', 'reschedule'],
    expires_at      TIMESTAMPTZ NOT NULL,
    last_used_at    TIMESTAMPTZ,
    ip_address      INET,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_portal_tokens_hash     ON client_portal_tokens(token_hash);
CREATE INDEX idx_portal_tokens_expires  ON client_portal_tokens(expires_at DESC);
CREATE INDEX idx_portal_tokens_customer ON client_portal_tokens(customer_id);

-- ============================================================================
-- REVIEWS
-- ============================================================================
CREATE TABLE reviews (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    appointment_id  UUID,
    customer_id     UUID NOT NULL,
    staff_id        UUID,
    service_id      UUID,
    rating          INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title           TEXT,
    comment         TEXT,
    body            TEXT GENERATED ALWAYS AS (comment) STORED,
    status          review_status NOT NULL DEFAULT 'pending',
    is_public       BOOLEAN DEFAULT TRUE,
    is_verified     BOOLEAN DEFAULT FALSE,
    response        TEXT,
    staff_reply     TEXT,
    responded_at    TIMESTAMPTZ,
    staff_reply_at  TIMESTAMPTZ,
    responded_by    UUID,
    source          TEXT DEFAULT 'platform',
    external_review_id TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_reviews_org     ON reviews(organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_reviews_staff   ON reviews(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_reviews_service ON reviews(service_id) WHERE service_id IS NOT NULL;
CREATE INDEX idx_reviews_rating  ON reviews(organization_id, rating);
CREATE INDEX idx_reviews_public  ON reviews(is_public, created_at DESC) WHERE is_public;

-- Review requests
CREATE TABLE review_requests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    appointment_id  UUID NOT NULL,
    customer_id     UUID NOT NULL,
    channel         TEXT NOT NULL DEFAULT 'email',
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    clicked_at      TIMESTAMPTZ,
    review_id       UUID
);

CREATE INDEX idx_review_requests_appt  ON review_requests(appointment_id);
CREATE INDEX idx_review_requests_cust ON review_requests(customer_id);

-- ============================================================================
-- MARKETPLACE
-- ============================================================================
CREATE TABLE marketplace_listings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    status          listing_status NOT NULL DEFAULT 'draft',
    tagline         TEXT,
    featured_photo_url TEXT,
    gallery_urls    TEXT[] DEFAULT '{}',
    category_tags   TEXT[] DEFAULT '{}',
    avg_rating      NUMERIC(3,2),
    review_count    INT NOT NULL DEFAULT 0,
    featured        BOOLEAN NOT NULL DEFAULT FALSE,
    featured_until  TIMESTAMPTZ,
    seo_title       TEXT,
    seo_description TEXT,
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id)
);

CREATE INDEX idx_marketplace_status ON marketplace_listings(status) WHERE status = 'published';
CREATE INDEX idx_marketplace_tags   ON marketplace_listings USING GIN(category_tags);
CREATE INDEX idx_marketplace_rating ON marketplace_listings(avg_rating DESC NULLS LAST);

-- ============================================================================
-- REFERRALS
-- ============================================================================
CREATE TABLE referrals (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    referrer_customer_id    UUID NOT NULL,
    referred_customer_id    UUID,
    referral_code           TEXT NOT NULL,
    status                  referral_status NOT NULL DEFAULT 'pending',
    reward_type             TEXT DEFAULT 'fixed',
    reward_value            NUMERIC(12,2),
    rewarded_at             TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, referral_code)
);

CREATE INDEX idx_referrals_org        ON referrals(organization_id, status);
CREATE INDEX idx_referrer             ON referrals(referrer_customer_id);

-- ============================================================================
-- TAGS
-- ============================================================================
CREATE TABLE tags (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    color           TEXT DEFAULT '#6b7280',
    entity_type     TEXT NOT NULL CHECK (entity_type IN ('customer', 'appointment', 'service', 'conversation', 'staff')),
    description     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(organization_id, name, entity_type)
);

CREATE INDEX idx_tags_org    ON tags(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tags_entity ON tags(organization_id, entity_type);

CREATE TABLE entity_tags (
    entity_type TEXT NOT NULL,
    entity_id   UUID NOT NULL,
    tag_id      UUID NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (entity_type, entity_id, tag_id)
);

CREATE INDEX idx_entity_tags_tag    ON entity_tags(tag_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_entity_tags_entity ON entity_tags(entity_type, entity_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Customer stats trigger function
CREATE OR REPLACE FUNCTION update_customer_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
        UPDATE customers SET
            total_bookings = total_bookings +
                CASE WHEN NEW.status = 'completed' THEN 1 WHEN OLD.status = 'completed' THEN -1 ELSE 0 END,
            appointment_count = appointment_count +
                CASE WHEN NEW.status = 'completed' THEN 1 WHEN OLD.status = 'completed' THEN -1 ELSE 0 END,
            total_no_shows = total_no_shows +
                CASE WHEN NEW.status = 'no_show' THEN 1 WHEN OLD.status = 'no_show' THEN -1 ELSE 0 END,
            no_show_count = no_show_count +
                CASE WHEN NEW.status = 'no_show' THEN 1 WHEN OLD.status = 'no_show' THEN -1 ELSE 0 END,
            total_cancellations = total_cancellations +
                CASE WHEN NEW.status = 'cancelled' THEN 1 WHEN OLD.status = 'cancelled' THEN -1 ELSE 0 END,
            last_booking_at = CASE
                WHEN NEW.status NOT IN ('cancelled', 'no_show') THEN NEW.created_at
                ELSE last_booking_at END,
            last_visit_at = CASE WHEN NEW.status = 'completed' THEN NEW.end_time ELSE last_visit_at END,
            segment = CASE
                WHEN total_bookings + CASE WHEN NEW.status = 'completed' THEN 1 ELSE 0 END >= 10 THEN 'vip'::customer_segment
                WHEN total_bookings + CASE WHEN NEW.status = 'completed' THEN 1 ELSE 0 END >= 2 THEN 'returning'::customer_segment
                ELSE segment END,
            updated_at = NOW()
        WHERE id = NEW.customer_id;
    ELSIF TG_OP = 'INSERT' THEN
        UPDATE customers SET
            last_booking_at = GREATEST(last_booking_at, NEW.created_at), updated_at = NOW()
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END; $$;

-- Customer total spent
CREATE OR REPLACE FUNCTION update_customer_total_spent()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status))
        AND NEW.customer_id IS NOT NULL THEN
        UPDATE customers SET
            total_spent = (
                SELECT COALESCE(SUM(p.amount), 0) FROM payments p
                WHERE p.customer_id = NEW.customer_id
                  AND p.status IN ('succeeded', 'captured') AND p.deleted_at IS NULL
            ), updated_at = NOW()
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END; $$;

-- Marketplace rating refresh
CREATE OR REPLACE FUNCTION refresh_marketplace_rating()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE marketplace_listings SET
        avg_rating   = (SELECT AVG(rating) FROM reviews WHERE organization_id = NEW.organization_id AND status = 'approved'),
        review_count = (SELECT COUNT(*) FROM reviews WHERE organization_id = NEW.organization_id AND status = 'approved'),
        updated_at   = NOW()
    WHERE organization_id = NEW.organization_id;
    RETURN NEW;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'customers', 'customer_notes', 'client_portal_tokens', 'reviews',
                     'review_requests', 'marketplace_listings', 'referrals', 'tags', 'entity_tags'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

CREATE TRIGGER trg_appt_customer_stats
    AFTER INSERT OR UPDATE OF status ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_customer_stats();

CREATE TRIGGER trg_appt_total_spent
    AFTER INSERT OR UPDATE OF status ON payments
    FOR EACH ROW EXECUTE FUNCTION update_customer_total_spent();

CREATE TRIGGER trg_review_marketplace
    AFTER INSERT OR UPDATE OF status ON reviews FOR EACH ROW EXECUTE FUNCTION refresh_marketplace_rating();
