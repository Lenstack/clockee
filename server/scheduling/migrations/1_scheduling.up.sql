-- ============================================================================
-- MICROSERVICE: scheduling
-- Version:      001
-- Description:  Booking & scheduling engine for any SaaS platform. Covers
--               services, staff, resources, locations, availability rules,
--               appointments (single/group/recurring), waitlist, virtual
--               queue, conflict detection, and round-robin assignment.
-- PostgreSQL:   14+
-- Dependencies: organizations, customers services
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'scheduling', md5('scheduling-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE appointment_status AS ENUM (
    'scheduled', 'confirmed', 'in_progress', 'completed',
    'cancelled', 'no_show', 'rescheduled', 'pending'
);

CREATE TYPE booking_source AS ENUM (
    'whatsapp', 'instagram', 'facebook_messenger', 'telegram',
    'webchat', 'booking_page', 'api', 'staff_manual',
    'import', 'pos', 'phone', 'walk_in', 'referral'
);

CREATE TYPE booking_confirmation AS ENUM (
    'instant', 'manual', 'conditional'
);

CREATE TYPE location_type AS ENUM (
    'physical', 'virtual', 'hybrid', 'mobile', 'phone', 'video', 'custom'
);

CREATE TYPE resource_type AS ENUM (
    'room', 'equipment', 'vehicle', 'seat', 'table', 'other'
);

CREATE TYPE assignment_strategy AS ENUM (
    'round_robin', 'least_busy', 'priority', 'random', 'skill_based'
);

CREATE TYPE recurrence_freq AS ENUM (
    'daily', 'weekly', 'biweekly', 'monthly', 'yearly'
);

CREATE TYPE queue_status AS ENUM (
    'waiting', 'called', 'serving', 'completed', 'cancelled', 'no_show'
);

-- ============================================================================
-- LOCATIONS
-- ============================================================================
CREATE TABLE locations (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,
    name                    TEXT            NOT NULL,
    slug                    TEXT            NOT NULL,
    type                    location_type   NOT NULL DEFAULT 'physical',
    address                 JSONB,
    city                    TEXT,
    state                   TEXT,
    country                 TEXT            DEFAULT 'US',
    postal_code             TEXT,
    lat                     NUMERIC(10,7),
    lng                     NUMERIC(10,7),
    timezone                TEXT            NOT NULL DEFAULT 'UTC',
    phone                   TEXT,
    email                   TEXT,
    image_urls              TEXT[]          NOT NULL DEFAULT '{}',
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    is_primary              BOOLEAN         NOT NULL DEFAULT FALSE,
    max_concurrent_bookings INT             CHECK (max_concurrent_bookings > 0),
    booking_instructions    TEXT,
    metadata                JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT locations_slug_unique UNIQUE (organization_id, slug),
    -- Only one primary location per org
    CONSTRAINT locations_one_primary
        EXCLUDE USING btree (organization_id WITH =, is_primary WITH =)
        WHERE (is_primary = TRUE AND deleted_at IS NULL)
);

CREATE INDEX idx_locations_org     ON locations (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_locations_active  ON locations (organization_id, is_active);
CREATE INDEX idx_locations_primary ON locations (organization_id, is_primary) WHERE is_primary = TRUE;
CREATE INDEX idx_locations_geo     ON locations USING GIST (point(lng, lat))
    WHERE lng IS NOT NULL AND lat IS NOT NULL;

-- ============================================================================
-- SERVICE CATEGORIES
-- ============================================================================
CREATE TABLE service_categories (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID    NOT NULL,
    name            TEXT    NOT NULL,
    slug            TEXT    NOT NULL,
    description     TEXT,
    color           TEXT    NOT NULL DEFAULT '#6366F1',
    icon            TEXT,
    image_url       TEXT,
    sort_order      INT     NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT svc_cat_slug_unique UNIQUE (organization_id, slug)
);

CREATE INDEX idx_svc_cat_org ON service_categories (organization_id, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- SERVICES
-- ============================================================================
CREATE TABLE services (
    id                          UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID                    NOT NULL,
    category_id                 UUID                    REFERENCES service_categories (id) ON DELETE SET NULL,
    name                        TEXT                    NOT NULL,
    slug                        TEXT                    NOT NULL,
    description                 TEXT,
    duration                    INT                     NOT NULL CHECK (duration > 0),  -- minutes
    buffer_before               INT                     NOT NULL DEFAULT 0 CHECK (buffer_before >= 0),
    buffer_after                INT                     NOT NULL DEFAULT 0 CHECK (buffer_after >= 0),
    price                       NUMERIC(12,2)           NOT NULL DEFAULT 0 CHECK (price >= 0),
    currency                    TEXT                    NOT NULL DEFAULT 'USD',
    is_free                     BOOLEAN                 NOT NULL DEFAULT FALSE,
    deposit_required            BOOLEAN                 NOT NULL DEFAULT FALSE,
    deposit_type                TEXT                    CHECK (deposit_type IN ('fixed', 'percentage')),
    deposit_amount              NUMERIC(12,2)           DEFAULT 0,
    deposit_percentage          NUMERIC(5,2),
    max_attendees               INT                     NOT NULL DEFAULT 1 CHECK (max_attendees > 0),
    is_group                    BOOLEAN                 NOT NULL DEFAULT FALSE,
    is_virtual                  BOOLEAN                 NOT NULL DEFAULT FALSE,
    is_active                   BOOLEAN                 NOT NULL DEFAULT TRUE,
    is_public                   BOOLEAN                 NOT NULL DEFAULT TRUE,
    confirmation_type           booking_confirmation    NOT NULL DEFAULT 'instant',
    max_advance_booking_days    INT                     NOT NULL DEFAULT 60 CHECK (max_advance_booking_days > 0),
    min_booking_notice_hours    INT                     NOT NULL DEFAULT 1 CHECK (min_booking_notice_hours >= 0),
    max_bookings_per_day        INT                     CHECK (max_bookings_per_day > 0),
    location_type               location_type,
    video_provider              TEXT,
    color                       TEXT                    NOT NULL DEFAULT '#10b981',
    image_url                   TEXT,
    sort_order                  INT                     NOT NULL DEFAULT 0,
    tags                        TEXT[]                  NOT NULL DEFAULT '{}',
    metadata                    JSONB                   NOT NULL DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT services_slug_unique UNIQUE (organization_id, slug)
);

CREATE INDEX idx_services_org      ON services (organization_id, is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_category ON services (organization_id, category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_tags     ON services USING GIN (tags);
CREATE INDEX idx_services_fts      ON services USING GIN (
    to_tsvector('english', name || ' ' || COALESCE(description, ''))
);

-- ============================================================================
-- RESOURCES  (rooms, equipment, etc.)
-- ============================================================================
CREATE TABLE resources (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID            NOT NULL,
    location_id     UUID            REFERENCES locations (id) ON DELETE SET NULL,
    type            resource_type   NOT NULL DEFAULT 'room',
    name            TEXT            NOT NULL,
    description     TEXT,
    capacity        INT             CHECK (capacity > 0),
    color           TEXT            NOT NULL DEFAULT '#94A3B8',
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    metadata        JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_resources_org  ON resources (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_loc  ON resources (location_id) WHERE location_id IS NOT NULL;
CREATE INDEX idx_resources_type ON resources (organization_id, type, is_active);

-- ============================================================================
-- STAFF
-- ============================================================================
CREATE TABLE staff (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID        NOT NULL,
    user_id             UUID        NOT NULL,   -- FK → auth service
    primary_location_id UUID        REFERENCES locations (id) ON DELETE SET NULL,
    display_name        TEXT        NOT NULL,
    title               TEXT,
    bio                 TEXT,
    avatar_url          TEXT,
    email               TEXT,
    phone               TEXT,
    color               TEXT        NOT NULL DEFAULT '#3b82f6',
    specializations     TEXT[]      NOT NULL DEFAULT '{}',
    booking_url_slug    TEXT,
    is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
    is_bookable         BOOLEAN     NOT NULL DEFAULT TRUE,
    booking_priority    INT         NOT NULL DEFAULT 0,
    sort_order          INT         NOT NULL DEFAULT 0,
    rotation_order      SERIAL,
    commission_rate     NUMERIC(5,4) CHECK (commission_rate BETWEEN 0 AND 1),
    metadata            JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT staff_org_user_unique UNIQUE (organization_id, user_id),
    CONSTRAINT staff_org_slug_unique UNIQUE (organization_id, booking_url_slug)
);

CREATE INDEX idx_staff_org      ON staff (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_user     ON staff (user_id);
CREATE INDEX idx_staff_active   ON staff (organization_id, is_active, is_bookable) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_priority ON staff (organization_id, booking_priority DESC)
    WHERE is_bookable = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_staff_rotation ON staff (organization_id, rotation_order)
    WHERE is_active = TRUE AND is_bookable = TRUE AND deleted_at IS NULL;

-- Staff ↔ Locations (many-to-many)
CREATE TABLE staff_locations (
    staff_id    UUID    NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    location_id UUID    NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
    is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (staff_id, location_id)
);

CREATE INDEX idx_staff_loc_location ON staff_locations (location_id);

-- Service ↔ Staff (many-to-many)
CREATE TABLE service_staff (
    service_id  UUID        NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    staff_id    UUID        NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    priority    INT         NOT NULL DEFAULT 0,
    price       NUMERIC(12,2),   -- price override for this staff
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (service_id, staff_id)
);

CREATE INDEX idx_svc_staff_service ON service_staff (service_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_svc_staff_staff   ON service_staff (staff_id) WHERE deleted_at IS NULL;

-- Service ↔ Locations (many-to-many)
CREATE TABLE service_locations (
    service_id  UUID    NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    location_id UUID    NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (service_id, location_id)
);

-- Service ↔ Resources
CREATE TABLE service_resources (
    service_id  UUID    NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    resource_id UUID    NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
    quantity    INT     NOT NULL DEFAULT 1,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (service_id, resource_id)
);

-- ============================================================================
-- STAFF POOLS  (round-robin, least-busy, skill-based)
-- ============================================================================
CREATE TABLE staff_pools (
    id                      UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID                NOT NULL,
    name                    TEXT                NOT NULL,
    assignment_strategy     assignment_strategy NOT NULL,
    max_bookings_per_staff  INT                 CHECK (max_bookings_per_staff > 0),
    created_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_pools_org ON staff_pools (organization_id) WHERE deleted_at IS NULL;

CREATE TABLE staff_pool_members (
    pool_id     UUID    NOT NULL REFERENCES staff_pools (id) ON DELETE CASCADE,
    staff_id    UUID    NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    priority    INT     NOT NULL DEFAULT 0,
    skills      TEXT[]  NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (pool_id, staff_id)
);

CREATE INDEX idx_spm_staff  ON staff_pool_members (staff_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_spm_skills ON staff_pool_members USING GIN (skills);

CREATE TABLE staff_assignment_state (
    pool_id                 UUID    PRIMARY KEY REFERENCES staff_pools (id) ON DELETE CASCADE,
    last_assigned_staff_id  UUID    REFERENCES staff (id) ON DELETE SET NULL,
    last_assigned_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- AVAILABILITIES
-- ============================================================================
CREATE TABLE availabilities (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id        UUID    NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    location_id     UUID    REFERENCES locations (id) ON DELETE SET NULL,
    day_of_week     SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time      TIME    NOT NULL,
    end_time        TIME    NOT NULL,
    is_available    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT avail_unique UNIQUE (staff_id, day_of_week, start_time, end_time),
    CONSTRAINT avail_timing CHECK (end_time > start_time)
);

-- Overlap exclusion (prevents scheduling gaps and double-availability)
ALTER TABLE availabilities ADD CONSTRAINT avail_no_overlap
    EXCLUDE USING gist (
        staff_id    WITH =,
        day_of_week WITH =,
        tsrange(
            ('2000-01-01'::DATE + start_time)::TIMESTAMP,
            ('2000-01-01'::DATE + end_time)::TIMESTAMP
        ) WITH &&
    ) WHERE (deleted_at IS NULL AND is_available = TRUE);

CREATE INDEX idx_avail_staff ON availabilities (staff_id, day_of_week)
    WHERE is_available = TRUE AND deleted_at IS NULL;

CREATE TABLE availability_exceptions (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id        UUID    NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    location_id     UUID    REFERENCES locations (id) ON DELETE SET NULL,
    date            DATE    NOT NULL,
    start_time      TIME,
    end_time        TIME,
    is_available    BOOLEAN NOT NULL DEFAULT FALSE,
    reason          TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT avail_exc_unique  UNIQUE (staff_id, date, start_time, end_time),
    CONSTRAINT avail_exc_timing  CHECK (
        is_available = FALSE
        OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
    )
);

CREATE INDEX idx_avail_exc_staff ON availability_exceptions (staff_id, date) WHERE deleted_at IS NULL;

-- ============================================================================
-- BOOKING PAGES  (public-facing scheduler URLs)
-- ============================================================================
CREATE TABLE booking_pages (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID        NOT NULL,
    location_id                 UUID        REFERENCES locations (id) ON DELETE SET NULL,
    staff_id                    UUID        REFERENCES staff (id) ON DELETE CASCADE,
    staff_pool_id               UUID        REFERENCES staff_pools (id) ON DELETE SET NULL,
    service_id                  UUID        REFERENCES services (id) ON DELETE SET NULL,
    name                        TEXT        NOT NULL,
    slug                        TEXT        NOT NULL,
    description                 TEXT,
    welcome_message             TEXT,
    thank_you_message           TEXT,
    redirect_url                TEXT,
    is_active                   BOOLEAN     NOT NULL DEFAULT TRUE,
    is_public                   BOOLEAN     NOT NULL DEFAULT TRUE,
    requires_login              BOOLEAN     NOT NULL DEFAULT FALSE,
    password_hash               TEXT,       -- bcrypt if access-restricted
    min_days_ahead              INT         NOT NULL DEFAULT 0 CHECK (min_days_ahead >= 0),
    max_days_ahead              INT         NOT NULL DEFAULT 60 CHECK (max_days_ahead > 0),
    buffer_minutes              INT         NOT NULL DEFAULT 0 CHECK (buffer_minutes >= 0),
    show_remaining_spots        BOOLEAN     NOT NULL DEFAULT TRUE,
    hide_staff                  BOOLEAN     NOT NULL DEFAULT FALSE,
    custom_branding             JSONB       NOT NULL DEFAULT '{}'::JSONB,
    embed_settings              JSONB       NOT NULL DEFAULT '{}'::JSONB,
    metadata                    JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,

    CONSTRAINT bp_slug_unique UNIQUE (organization_id, slug),
    CONSTRAINT bp_days_order  CHECK (max_days_ahead > min_days_ahead)
);

CREATE INDEX idx_bp_org    ON booking_pages (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bp_slug   ON booking_pages (slug) WHERE deleted_at IS NULL AND is_active = TRUE;
CREATE INDEX idx_bp_staff  ON booking_pages (staff_id) WHERE staff_id IS NOT NULL;

CREATE TABLE booking_page_services (
    booking_page_id UUID    NOT NULL REFERENCES booking_pages (id) ON DELETE CASCADE,
    service_id      UUID    NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    sort_order      INT     NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (booking_page_id, service_id)
);

CREATE TABLE booking_page_staff (
    booking_page_id UUID    NOT NULL REFERENCES booking_pages (id) ON DELETE CASCADE,
    staff_id        UUID    NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    sort_order      INT     NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (booking_page_id, staff_id)
);

-- ============================================================================
-- APPOINTMENTS
-- ============================================================================
CREATE TABLE appointments (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID                NOT NULL,
    booking_page_id     UUID                REFERENCES booking_pages (id) ON DELETE SET NULL,
    service_id          UUID                NOT NULL REFERENCES services (id) ON DELETE RESTRICT,
    staff_id            UUID                REFERENCES staff (id) ON DELETE SET NULL,
    location_id         UUID                REFERENCES locations (id) ON DELETE SET NULL,
    customer_id         UUID                NOT NULL,   -- FK → customers service
    resource_id         UUID                REFERENCES resources (id) ON DELETE SET NULL,

    -- Time (start_time canonical, starts_at alias)
    start_time          TIMESTAMPTZ         NOT NULL,
    end_time            TIMESTAMPTZ         NOT NULL,
    timezone            TEXT                NOT NULL,
    duration_minutes    INT                 NOT NULL CHECK (duration_minutes > 0),

    -- Location / virtual
    location_info       TEXT,
    location_type       location_type,
    meeting_url         TEXT,
    video_provider      TEXT,
    video_meeting_id    TEXT,

    -- Status
    status              appointment_status  NOT NULL DEFAULT 'scheduled',
    source              booking_source      NOT NULL DEFAULT 'booking_page',
    confirmation_code   TEXT                UNIQUE,

    -- Pricing (ledger managed in payments service, mirrored here for display)
    price               NUMERIC(12,2)       NOT NULL DEFAULT 0,
    deposit_paid        NUMERIC(12,2)       NOT NULL DEFAULT 0,
    currency            TEXT                NOT NULL DEFAULT 'USD',
    payment_status      TEXT                NOT NULL DEFAULT 'pending',

    -- Recurrence
    recurrence_rule     TEXT,
    recurrence_parent_id UUID               REFERENCES appointments (id) ON DELETE SET NULL,

    -- Group / waitlist
    waitlist_position   INT,

    -- Lifecycle timestamps
    confirmed_at        TIMESTAMPTZ,
    checked_in_at       TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    no_show_at          TIMESTAMPTZ,
    cancellation_reason TEXT,
    cancelled_by        UUID,               -- FK → auth.users

    -- Notes
    notes               TEXT,
    internal_notes      TEXT,
    custom_fields       JSONB               NOT NULL DEFAULT '{}'::JSONB,
    metadata            JSONB               NOT NULL DEFAULT '{}'::JSONB,

    created_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT appointments_timing CHECK (end_time > start_time)
);

CREATE INDEX idx_appt_org        ON appointments (organization_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_customer   ON appointments (customer_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_staff      ON appointments (staff_id, start_time) WHERE staff_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_service    ON appointments (service_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_location   ON appointments (location_id, start_time) WHERE location_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_status     ON appointments (status, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_upcoming   ON appointments (organization_id, start_time)
    WHERE status IN ('scheduled', 'confirmed') AND deleted_at IS NULL;
CREATE INDEX idx_appt_staff_time ON appointments (staff_id, start_time, end_time)
    WHERE status NOT IN ('cancelled', 'no_show') AND deleted_at IS NULL;
CREATE INDEX idx_appt_recurrence ON appointments (recurrence_parent_id) WHERE recurrence_parent_id IS NOT NULL;
CREATE INDEX idx_appt_brin       ON appointments USING BRIN (start_time);

-- ============================================================================
-- APPOINTMENT RESOURCES  (multi-resource per appointment)
-- ============================================================================
CREATE TABLE appointment_resources (
    appointment_id  UUID    NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    resource_id     UUID    NOT NULL REFERENCES resources (id) ON DELETE RESTRICT,
    quantity        INT     NOT NULL DEFAULT 1,
    PRIMARY KEY (appointment_id, resource_id)
);

-- ============================================================================
-- APPOINTMENT HISTORY  (immutable audit trail)
-- ============================================================================
CREATE TABLE appointment_history (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id      UUID    NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    organization_id     UUID    NOT NULL,
    action              TEXT    NOT NULL CHECK (action IN (
        'created', 'confirmed', 'rescheduled', 'cancelled',
        'completed', 'no_show', 'updated', 'checked_in'
    )),
    performed_by        UUID,   -- FK → auth.users
    previous_start_time TIMESTAMPTZ,
    previous_end_time   TIMESTAMPTZ,
    previous_staff_id   UUID,
    reason              TEXT,
    metadata            JSONB   NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_appt_hist ON appointment_history (appointment_id, created_at DESC);
CREATE INDEX idx_appt_hist_org ON appointment_history (organization_id, created_at DESC);

-- ============================================================================
-- GROUP APPOINTMENTS
-- ============================================================================
CREATE TABLE group_appointments (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id      UUID    NOT NULL UNIQUE REFERENCES appointments (id) ON DELETE CASCADE,
    max_attendees       INT     NOT NULL CHECK (max_attendees > 0),
    current_attendees   INT     NOT NULL DEFAULT 0 CHECK (current_attendees >= 0),
    allow_waitlist      BOOLEAN NOT NULL DEFAULT FALSE,
    waitlist_count      INT     NOT NULL DEFAULT 0 CHECK (waitlist_count >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT group_appt_capacity CHECK (current_attendees <= max_attendees OR allow_waitlist = TRUE)
);

CREATE TABLE appointment_attendees (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID    NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    customer_id     UUID    NOT NULL,   -- FK → customers service
    status          TEXT    NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'cancelled', 'waitlist', 'no_show')),
    checked_in      BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at   TIMESTAMPTZ,
    seat_number     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT attendees_unique UNIQUE (appointment_id, customer_id)
);

CREATE INDEX idx_attendees_appt     ON appointment_attendees (appointment_id);
CREATE INDEX idx_attendees_customer ON appointment_attendees (customer_id);

-- ============================================================================
-- RECURRING PATTERNS
-- ============================================================================
CREATE TABLE recurring_patterns (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id      UUID            NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    frequency           recurrence_freq NOT NULL,
    interval            INT             NOT NULL DEFAULT 1 CHECK (interval > 0),
    days_of_week        SMALLINT[],
    day_of_month        SMALLINT        CHECK (day_of_month BETWEEN 1 AND 31),
    end_type            TEXT            CHECK (end_type IN ('date', 'count', 'never')),
    end_date            DATE,
    occurrence_count    INT             CHECK (occurrence_count > 0),
    occurrences_created INT             NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_recur_appt ON recurring_patterns (appointment_id);

-- ============================================================================
-- WAITLIST
-- ============================================================================
CREATE TABLE waitlist_entries (
    id                      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID    NOT NULL,
    customer_id             UUID    NOT NULL,   -- FK → customers service
    service_id              UUID    NOT NULL REFERENCES services (id) ON DELETE CASCADE,
    location_id             UUID    REFERENCES locations (id) ON DELETE SET NULL,
    staff_id                UUID    REFERENCES staff (id) ON DELETE SET NULL,
    preferred_date          DATE,
    preferred_time_start    TIME,
    preferred_time_end      TIME,
    position                INT,
    priority                INT     NOT NULL DEFAULT 0,
    notified                BOOLEAN NOT NULL DEFAULT FALSE,
    notified_at             TIMESTAMPTZ,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at              TIMESTAMPTZ NOT NULL,
    booked_appointment_id   UUID    REFERENCES appointments (id) ON DELETE SET NULL,
    notes                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_waitlist_active   ON waitlist_entries (service_id, preferred_date, priority DESC)
    WHERE notified = FALSE AND deleted_at IS NULL;
CREATE INDEX idx_waitlist_customer ON waitlist_entries (customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_waitlist_expires  ON waitlist_entries (expires_at) WHERE notified = FALSE;
CREATE INDEX idx_waitlist_org      ON waitlist_entries (organization_id) WHERE is_active = TRUE;

-- ============================================================================
-- VIRTUAL QUEUE  (walk-in management)
-- ============================================================================
CREATE TABLE queue_entries (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,
    location_id             UUID            REFERENCES locations (id),
    service_id              UUID            REFERENCES services (id),
    staff_id                UUID            REFERENCES staff (id),
    customer_id             UUID,           -- optional (walk-in may not be in CRM)
    customer_name           TEXT,
    customer_phone          TEXT,
    status                  queue_status    NOT NULL DEFAULT 'waiting',
    position                INT             NOT NULL,
    estimated_wait_minutes  INT,
    check_in_at             TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    called_at               TIMESTAMPTZ,
    serving_started_at      TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    notes                   TEXT,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_queue_active ON queue_entries (organization_id, location_id, status, position);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION sched_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Auto-generate confirmation code
CREATE OR REPLACE FUNCTION sched_generate_confirmation_code()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.confirmation_code IS NULL THEN
        NEW.confirmation_code := UPPER(SUBSTRING(MD5(NEW.id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    END IF;
    RETURN NEW;
END;
$$;

-- Staff conflict detection
CREATE OR REPLACE FUNCTION sched_check_appointment_conflicts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_conflicts INT;
BEGIN
    IF NEW.staff_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_conflicts
        FROM appointments
        WHERE staff_id  = NEW.staff_id
          AND id       != NEW.id
          AND deleted_at IS NULL
          AND status   NOT IN ('cancelled', 'no_show')
          AND (NEW.start_time, NEW.end_time) OVERLAPS (start_time, end_time);
        IF v_conflicts > 0 THEN
            RAISE EXCEPTION 'SLOT_CONFLICT: Staff % has a conflicting appointment', NEW.staff_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Appointment history logging
CREATE OR REPLACE FUNCTION sched_log_appointment_history()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_action TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO appointment_history (appointment_id, organization_id, action, metadata)
        VALUES (NEW.id, NEW.organization_id, 'created',
            jsonb_build_object('status', NEW.status, 'source', NEW.source));
        RETURN NEW;
    END IF;

    IF OLD.status IS DISTINCT FROM NEW.status THEN
        v_action := CASE NEW.status
            WHEN 'confirmed'    THEN 'confirmed'
            WHEN 'cancelled'    THEN 'cancelled'
            WHEN 'completed'    THEN 'completed'
            WHEN 'no_show'      THEN 'no_show'
            WHEN 'rescheduled'  THEN 'rescheduled'
            WHEN 'in_progress'  THEN 'updated'
            ELSE 'updated'
        END;
    ELSIF OLD.start_time IS DISTINCT FROM NEW.start_time
          OR OLD.staff_id IS DISTINCT FROM NEW.staff_id THEN
        v_action := 'rescheduled';
    ELSE
        v_action := 'updated';
    END IF;

    INSERT INTO appointment_history (
        appointment_id, organization_id, action,
        previous_start_time, previous_end_time, previous_staff_id, metadata
    ) VALUES (
        NEW.id, NEW.organization_id, v_action,
        OLD.start_time, OLD.end_time, OLD.staff_id,
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status)
    );
    RETURN NEW;
END;
$$;

-- Group capacity enforcement
CREATE OR REPLACE FUNCTION sched_check_group_capacity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_max INT; v_current INT; v_waitlist BOOLEAN;
BEGIN
    SELECT max_attendees, current_attendees, allow_waitlist
    INTO v_max, v_current, v_waitlist
    FROM group_appointments
    WHERE appointment_id = NEW.appointment_id
    FOR UPDATE;

    IF FOUND AND v_current >= v_max AND NOT v_waitlist THEN
        RAISE EXCEPTION 'Group appointment is full (% / %)', v_current, v_max;
    END IF;

    UPDATE group_appointments
    SET current_attendees = current_attendees + 1, updated_at = NOW()
    WHERE appointment_id = NEW.appointment_id;

    RETURN NEW;
END;
$$;

-- Default weekly availability for new staff
CREATE OR REPLACE FUNCTION sched_create_default_availability()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO availabilities (staff_id, day_of_week, start_time, end_time, is_available)
    SELECT NEW.id, d, '09:00'::TIME, '17:00'::TIME, d NOT IN (0, 6)
    FROM generate_series(0, 6) AS d;
    RETURN NEW;
END;
$$;

-- Round-robin assignment
CREATE OR REPLACE FUNCTION sched_assign_staff_round_robin(
    p_pool_id   UUID,
    p_start     TIMESTAMPTZ,
    p_end       TIMESTAMPTZ
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_next_id       UUID;
    v_last_order    INT;
BEGIN
    SELECT s.rotation_order INTO v_last_order
    FROM staff_assignment_state sas
    JOIN staff s ON sas.last_assigned_staff_id = s.id
    WHERE sas.pool_id = p_pool_id;

    -- Try to get the next in rotation
    SELECT s.id INTO v_next_id
    FROM staff_pool_members spm
    JOIN staff s ON spm.staff_id = s.id
    WHERE spm.pool_id   = p_pool_id
      AND s.is_active   = TRUE
      AND s.is_bookable = TRUE
      AND spm.deleted_at IS NULL
      AND s.deleted_at  IS NULL
      AND s.rotation_order > COALESCE(v_last_order, 0)
      AND NOT EXISTS (
          SELECT 1 FROM appointments a
          WHERE a.staff_id = s.id AND a.deleted_at IS NULL
            AND a.status NOT IN ('cancelled', 'no_show')
            AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end)
      )
    ORDER BY s.rotation_order
    LIMIT 1;

    -- Wrap around if needed
    IF v_next_id IS NULL THEN
        SELECT s.id INTO v_next_id
        FROM staff_pool_members spm
        JOIN staff s ON spm.staff_id = s.id
        WHERE spm.pool_id   = p_pool_id
          AND s.is_active   = TRUE
          AND s.is_bookable = TRUE
          AND spm.deleted_at IS NULL
          AND s.deleted_at  IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM appointments a
              WHERE a.staff_id = s.id AND a.deleted_at IS NULL
                AND a.status NOT IN ('cancelled', 'no_show')
                AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end)
          )
        ORDER BY s.rotation_order
        LIMIT 1;
    END IF;

    IF v_next_id IS NOT NULL THEN
        INSERT INTO staff_assignment_state (pool_id, last_assigned_staff_id)
        VALUES (p_pool_id, v_next_id)
        ON CONFLICT (pool_id) DO UPDATE
            SET last_assigned_staff_id = v_next_id,
                last_assigned_at       = NOW(),
                updated_at             = NOW();
    END IF;

    RETURN v_next_id;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'locations', 'service_categories', 'services', 'resources',
        'staff', 'staff_pools', 'booking_pages', 'appointments',
        'group_appointments', 'appointment_attendees', 'recurring_patterns',
        'waitlist_entries', 'queue_entries', 'availability_exceptions', 'availabilities'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION sched_set_updated_at();',
            t
        );
    END LOOP;
END $$;

CREATE TRIGGER trg_appt_confirmation_code
    BEFORE INSERT ON appointments
    FOR EACH ROW EXECUTE FUNCTION sched_generate_confirmation_code();

CREATE TRIGGER trg_appt_conflict
    BEFORE INSERT OR UPDATE OF start_time, end_time, staff_id ON appointments
    FOR EACH ROW EXECUTE FUNCTION sched_check_appointment_conflicts();

CREATE TRIGGER trg_appt_history
    AFTER INSERT OR UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION sched_log_appointment_history();

CREATE TRIGGER trg_group_capacity
    BEFORE INSERT ON appointment_attendees
    FOR EACH ROW EXECUTE FUNCTION sched_check_group_capacity();

CREATE TRIGGER trg_staff_default_availability
    AFTER INSERT ON staff
    FOR EACH ROW EXECUTE FUNCTION sched_create_default_availability();

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_upcoming_appointments AS
SELECT
    a.id, a.organization_id, a.start_time, a.end_time, a.status, a.source,
    a.confirmation_code, a.customer_id,
    a.service_id, s.name AS service_name, s.duration AS service_duration,
    a.staff_id, st.display_name AS staff_name,
    a.location_id, l.name AS location_name, l.type AS location_type
FROM appointments a
JOIN services s ON a.service_id = s.id
LEFT JOIN staff st ON a.staff_id = st.id
LEFT JOIN locations l ON a.location_id = l.id
WHERE a.start_time > NOW()
  AND a.status IN ('scheduled', 'confirmed')
  AND a.deleted_at IS NULL
ORDER BY a.start_time;

CREATE OR REPLACE VIEW v_available_slots AS
SELECT
    s.id AS staff_id, s.display_name, s.organization_id,
    a.day_of_week, a.start_time, a.end_time,
    sl.location_id
FROM staff s
JOIN availabilities a ON s.id = a.staff_id AND a.is_available = TRUE AND a.deleted_at IS NULL
LEFT JOIN staff_locations sl ON sl.staff_id = s.id
WHERE s.is_active = TRUE AND s.is_bookable = TRUE AND s.deleted_at IS NULL;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY appt_isolation ON appointments FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE services ENABLE ROW LEVEL SECURITY;
CREATE POLICY services_isolation ON services FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_isolation ON staff FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY locations_isolation ON locations FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_appt_org_time
    ON organization_id, start_time FROM appointments;

CREATE STATISTICS IF NOT EXISTS stats_appt_staff_status
    ON staff_id, status FROM appointments;

ANALYZE;

COMMIT;
