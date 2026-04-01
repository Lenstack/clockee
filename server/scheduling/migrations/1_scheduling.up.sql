-- ============================================================================
-- CLOCKEE - Scheduling Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE location_type AS ENUM ('physical', 'virtual', 'hybrid', 'mobile', 'phone', 'video', 'custom');
CREATE TYPE resource_type AS ENUM ('room', 'equipment', 'vehicle', 'seat', 'table', 'other');
CREATE TYPE staff_role AS ENUM ('owner', 'admin', 'manager', 'staff', 'receptionist', 'viewer');
CREATE TYPE assignment_strategy AS ENUM ('round_robin', 'least_busy', 'priority', 'random', 'skill_based');
CREATE TYPE booking_source AS ENUM ('whatsapp', 'instagram', 'facebook_messenger', 'telegram', 'webchat', 'booking_page', 'api', 'staff_manual', 'import', 'pos', 'phone', 'walk_in', 'referral');
CREATE TYPE booking_confirmation AS ENUM ('instant', 'manual', 'conditional');
CREATE TYPE booking_page_type AS ENUM ('one_on_one', 'group_class', 'round_robin', 'collective', 'recurring');
CREATE TYPE recurrence_freq AS ENUM ('daily', 'weekly', 'biweekly', 'monthly', 'yearly');
CREATE TYPE appointment_status AS ENUM ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'rescheduled', 'pending');
CREATE TYPE video_provider AS ENUM ('zoom', 'google_meet', 'teams', 'whereby', 'daily', 'custom');
CREATE TYPE queue_status AS ENUM ('waiting', 'called', 'serving', 'completed', 'cancelled', 'no_show');
CREATE TYPE discount_type AS ENUM ('percentage', 'fixed', 'free');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP', 'COP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'AUD');
CREATE TYPE payment_status AS ENUM ('pending', 'processing', 'authorized', 'captured', 'succeeded', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'requires_action', 'disputed');
CREATE TYPE poll_status AS ENUM ('active', 'finalized', 'cancelled', 'expired');
CREATE TYPE form_field_type AS ENUM ('text', 'textarea', 'number', 'email', 'phone', 'date', 'time', 'select', 'multiselect', 'radio', 'checkbox', 'file', 'signature', 'rating', 'address', 'url', 'hidden');
CREATE TYPE form_submission_status AS ENUM ('draft', 'submitted', 'reviewed');
CREATE TYPE waiver_status AS ENUM ('pending', 'signed', 'declined', 'expired');
CREATE TYPE note_visibility AS ENUM ('public', 'internal');

-- ============================================================================
-- LOCATIONS
-- ============================================================================
CREATE TABLE locations (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    name                    TEXT NOT NULL,
    slug                    TEXT NOT NULL,
    type                    location_type NOT NULL DEFAULT 'physical',
    address                 JSONB,
    city                    TEXT,
    state                   TEXT,
    country                 TEXT DEFAULT 'US',
    postal_code             TEXT,
    lat                     NUMERIC(10, 7),
    lng                     NUMERIC(10, 7),
    timezone                TEXT NOT NULL DEFAULT 'UTC',
    phone                   TEXT,
    email                   TEXT,
    image                   TEXT,
    photo_urls              TEXT[] DEFAULT '{}',
    is_active               BOOLEAN DEFAULT TRUE,
    is_primary              BOOLEAN DEFAULT FALSE,
    booking_page_id         UUID,
    max_concurrent_bookings INT CHECK (max_concurrent_bookings > 0),
    booking_instructions    TEXT,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CONSTRAINT one_primary_per_org EXCLUDE USING btree (
        organization_id WITH =,
        is_primary WITH =
    ) WHERE (is_primary = TRUE AND deleted_at IS NULL)
);

CREATE INDEX idx_locations_org     ON locations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_locations_active  ON locations(organization_id, is_active);
CREATE INDEX idx_locations_primary ON locations(organization_id, is_primary) WHERE is_primary;

-- ============================================================================
-- STAFF
-- ============================================================================
CREATE TABLE staff (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    user_id             UUID NOT NULL,
    primary_location_id UUID,
    role                staff_role NOT NULL DEFAULT 'staff',
    display_name        TEXT NOT NULL,
    title               TEXT,
    bio                 TEXT,
    avatar              TEXT,
    avatar_url          TEXT,
    email               TEXT,
    phone               TEXT,
    color               TEXT DEFAULT '#3b82f6',
    specializations     TEXT[] DEFAULT '{}',
    booking_url_slug    TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    is_bookable         BOOLEAN DEFAULT TRUE,
    accepts_bookings    BOOLEAN DEFAULT TRUE,
    booking_priority    INT DEFAULT 0,
    sort_order          INT NOT NULL DEFAULT 0,
    rotation_order      SERIAL,
    commission_rate     NUMERIC(5,4),
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(organization_id, user_id),
    UNIQUE(organization_id, booking_url_slug)
);

CREATE INDEX idx_staff_org        ON staff(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_user       ON staff(user_id);
CREATE INDEX idx_staff_active     ON staff(organization_id, is_active, accepts_bookings);
CREATE INDEX idx_staff_priority   ON staff(organization_id, booking_priority DESC, is_active)
    WHERE accepts_bookings = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_staff_location   ON staff(primary_location_id) WHERE primary_location_id IS NOT NULL;

-- Staff → many locations
CREATE TABLE staff_locations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL,
    location_id UUID NOT NULL,
    is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(staff_id, location_id)
);

CREATE INDEX idx_staff_loc_staff    ON staff_locations(staff_id);
CREATE INDEX idx_staff_loc_location ON staff_locations(location_id);

-- Staff pools
CREATE TABLE staff_pools (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    name                    TEXT NOT NULL,
    assignment_strategy     assignment_strategy NOT NULL,
    max_bookings_per_staff  INT CHECK (max_bookings_per_staff > 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_staff_pools_org ON staff_pools(organization_id, assignment_strategy) WHERE deleted_at IS NULL;

CREATE TABLE staff_pool_members (
    pool_id     UUID NOT NULL,
    staff_id    UUID NOT NULL,
    priority    INT DEFAULT 0,
    skills      TEXT[] DEFAULT '{}',
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    PRIMARY KEY (pool_id, staff_id)
);

CREATE INDEX idx_spm_pool   ON staff_pool_members(pool_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_spm_staff  ON staff_pool_members(staff_id) WHERE deleted_at IS NULL;

CREATE TABLE staff_assignment_state (
    pool_id                 UUID PRIMARY KEY,
    last_assigned_staff_id  UUID,
    last_assigned_at        TIMESTAMPTZ DEFAULT NOW(),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- AVAILABILITIES
-- ============================================================================
CREATE TABLE availabilities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL,
    location_id UUID,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (end_time > start_time),
    CONSTRAINT unique_staff_availability UNIQUE (staff_id, day_of_week, start_time, end_time)
);

CREATE INDEX idx_avail_staff     ON availabilities(staff_id, day_of_week) WHERE is_available AND deleted_at IS NULL;

CREATE TABLE availability_exceptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id    UUID NOT NULL,
    location_id UUID,
    date        DATE NOT NULL,
    start_time  TIME,
    end_time    TIME,
    is_available BOOLEAN NOT NULL DEFAULT FALSE,
    reason      TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (
        (is_available = FALSE) OR
        (is_available = TRUE AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
    ),
    CONSTRAINT unique_staff_exception UNIQUE (staff_id, date, start_time, end_time)
);

CREATE INDEX idx_avail_exc_staff ON availability_exceptions(staff_id, date) WHERE deleted_at IS NULL;

-- ============================================================================
-- SERVICE CATEGORIES
-- ============================================================================
CREATE TABLE service_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    slug            TEXT NOT NULL,
    description     TEXT,
    color           TEXT DEFAULT '#6366F1',
    icon            TEXT,
    image_url       TEXT,
    sort_order      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, slug)
);

CREATE INDEX idx_svc_cat_org ON service_categories(organization_id, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- SERVICES
-- ============================================================================
CREATE TABLE services (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    category_id                 UUID,
    name                        TEXT NOT NULL,
    slug                        TEXT NOT NULL,
    description                 TEXT,
    short_description           TEXT,
    duration                    INT NOT NULL CHECK (duration > 0),
    buffer_before               INT DEFAULT 0 CHECK (buffer_before >= 0),
    buffer_after                INT DEFAULT 0 CHECK (buffer_after >= 0),
    price                       NUMERIC(12,2) DEFAULT 0 CHECK (price >= 0),
    currency                    currency_code NOT NULL DEFAULT 'USD',
    is_free                     BOOLEAN NOT NULL DEFAULT FALSE,
    deposit_amount              NUMERIC(12,2) DEFAULT 0 CHECK (deposit_amount >= 0),
    deposit_type                TEXT CHECK (deposit_type IN ('fixed', 'percentage')),
    deposit_required            BOOLEAN NOT NULL DEFAULT FALSE,
    deposit_percentage          NUMERIC(5,2),
    color                       TEXT DEFAULT '#10b981',
    image                       TEXT,
    photo_urls                  TEXT[] DEFAULT '{}',
    category                    TEXT,
    max_group_size              INT NOT NULL DEFAULT 1,
    is_group                    BOOLEAN NOT NULL DEFAULT FALSE,
    is_virtual                  BOOLEAN NOT NULL DEFAULT FALSE,
    is_active                   BOOLEAN DEFAULT TRUE,
    is_public                   BOOLEAN DEFAULT TRUE,
    is_listed                   BOOLEAN NOT NULL DEFAULT TRUE,
    requires_confirmation       BOOLEAN DEFAULT FALSE,
    confirmation_type           booking_confirmation NOT NULL DEFAULT 'instant',
    max_advance_booking_days    INT DEFAULT 60 CHECK (max_advance_booking_days > 0),
    min_booking_notice_hours    INT DEFAULT 24 CHECK (min_booking_notice_hours >= 0),
    max_bookings_per_day        INT CHECK (max_bookings_per_day > 0),
    max_attendees               INT DEFAULT 1 CHECK (max_attendees > 0),
    location_type               location_type,
    location_details            TEXT,
    staff_pool_id               UUID,
    pre_booking_form_id         UUID,
    post_booking_form_id        UUID,
    intake_form_id              UUID,
    requires_intake_form        BOOLEAN NOT NULL DEFAULT FALSE,
    video_integration_type      video_provider,
    video_provider              video_provider,
    sort_order                  INT NOT NULL DEFAULT 0,
    tags                        TEXT[] DEFAULT '{}',
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CHECK (
        deposit_type IS NULL OR
        deposit_type = 'percentage' OR
        (deposit_type = 'fixed' AND deposit_amount <= price)
    )
);

CREATE INDEX idx_services_org      ON services(organization_id, is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_slug     ON services(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_active   ON services(organization_id, is_active, is_public);
CREATE INDEX idx_services_category ON services(organization_id, category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_pool     ON services(staff_pool_id) WHERE staff_pool_id IS NOT NULL;
CREATE INDEX idx_services_tags     ON services USING GIN(tags);
CREATE INDEX idx_services_fts      ON services USING GIN(to_tsvector('english', name || ' ' || coalesce(description,'')));

-- Service → staff
CREATE TABLE service_staff (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL,
    staff_id    UUID NOT NULL,
    priority    INT DEFAULT 0,
    price       NUMERIC(12,2),
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE(service_id, staff_id)
);

CREATE INDEX idx_svc_staff_service ON service_staff(service_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_svc_staff_staff   ON service_staff(staff_id) WHERE deleted_at IS NULL;

-- Service → locations
CREATE TABLE service_locations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL,
    location_id UUID NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(service_id, location_id)
);

CREATE INDEX idx_svc_loc_service  ON service_locations(service_id);
CREATE INDEX idx_svc_loc_location ON service_locations(location_id);

-- ============================================================================
-- RESOURCES
-- ============================================================================
CREATE TABLE resources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    location_id     UUID,
    type            resource_type NOT NULL DEFAULT 'room',
    name            TEXT NOT NULL,
    description     TEXT,
    capacity        INT CHECK (capacity > 0),
    color           TEXT DEFAULT '#94A3B8',
    is_active       BOOLEAN DEFAULT TRUE,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_resources_org      ON resources(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_type     ON resources(organization_id, type, is_active);
CREATE INDEX idx_resources_location ON resources(location_id) WHERE location_id IS NOT NULL;

CREATE TABLE service_resources (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id  UUID NOT NULL,
    resource_id UUID NOT NULL,
    quantity    INT NOT NULL DEFAULT 1,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(service_id, resource_id)
);

-- ============================================================================
-- BOOKING PAGES
-- ============================================================================
CREATE TABLE booking_pages (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    location_id                 UUID,
    staff_id                    UUID,
    staff_pool_id               UUID,
    service_id                  UUID,
    type                        booking_page_type NOT NULL DEFAULT 'one_on_one',
    name                        TEXT NOT NULL,
    slug                        TEXT NOT NULL,
    description                 TEXT,
    welcome_message             TEXT,
    thank_you_message           TEXT,
    redirect_url                TEXT,
    cover_url                   TEXT,
    is_active                   BOOLEAN DEFAULT TRUE,
    is_public                   BOOLEAN DEFAULT TRUE,
    requires_login              BOOLEAN DEFAULT FALSE,
    password                    TEXT,
    custom_domain               TEXT,
    show_remaining_spots        BOOLEAN NOT NULL DEFAULT TRUE,
    hide_staff                  BOOLEAN NOT NULL DEFAULT FALSE,
    min_days_ahead              INT DEFAULT 0 CHECK (min_days_ahead >= 0),
    max_days_ahead              INT DEFAULT 60 CHECK (max_days_ahead > 0),
    client_timezone_detection   BOOLEAN DEFAULT TRUE,
    collective_required         BOOLEAN DEFAULT FALSE,
    buffer_minutes              INT DEFAULT 0 CHECK (buffer_minutes >= 0),
    embed_settings              JSONB DEFAULT '{}'::JSONB,
    custom_branding             JSONB DEFAULT '{}'::JSONB,
    seo_settings                JSONB DEFAULT '{}'::JSONB,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    UNIQUE(organization_id, slug),
    CHECK (max_days_ahead > min_days_ahead)
);

CREATE INDEX idx_bp_org         ON booking_pages(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_bp_slug        ON booking_pages(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_bp_slug_active ON booking_pages(slug) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_bp_staff       ON booking_pages(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_bp_pool        ON booking_pages(staff_pool_id) WHERE staff_pool_id IS NOT NULL;
CREATE INDEX idx_bp_location    ON booking_pages(location_id) WHERE location_id IS NOT NULL;

CREATE TABLE booking_page_staff (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_page_id UUID NOT NULL,
    staff_id        UUID NOT NULL,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(booking_page_id, staff_id)
);

CREATE TABLE booking_page_services (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_page_id UUID NOT NULL,
    service_id      UUID NOT NULL,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(booking_page_id, service_id)
);

CREATE INDEX idx_bps_page    ON booking_page_services(booking_page_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- APPOINTMENTS
-- ============================================================================
CREATE TABLE appointments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    booking_page_id     UUID,
    service_id          UUID NOT NULL,
    staff_id            UUID,
    location_id         UUID,
    customer_id         UUID NOT NULL,
    resource_id         UUID,
    customer_package_id UUID,
    title               TEXT NOT NULL,
    description         TEXT,
    starts_at           TIMESTAMPTZ,
    ends_at             TIMESTAMPTZ,
    start_time          TIMESTAMPTZ NOT NULL,
    end_time            TIMESTAMPTZ NOT NULL,
    timezone            TEXT NOT NULL,
    duration_minutes    INT NOT NULL,
    location            TEXT,
    location_type       location_type,
    meeting_url         TEXT,
    video_meeting_url   TEXT,
    video_provider      video_provider,
    video_meeting_id    TEXT,
    calendar_event_id   TEXT,
    status              appointment_status DEFAULT 'scheduled',
    source              booking_source DEFAULT 'booking_page',
    booked_via          booking_source GENERATED ALWAYS AS (source) STORED,
    price               NUMERIC(12,2) NOT NULL DEFAULT 0,
    deposit_paid        NUMERIC(12,2) DEFAULT 0,
    tip_amount          NUMERIC(12,2) DEFAULT 0,
    discount_amount     NUMERIC(12,2) DEFAULT 0,
    tax_amount          NUMERIC(12,2) DEFAULT 0,
    total_amount        NUMERIC(12,2) GENERATED ALWAYS AS (
                            price + COALESCE(tip_amount, 0) + COALESCE(tax_amount, 0) - COALESCE(discount_amount, 0)
                        ) STORED,
    currency            currency_code NOT NULL DEFAULT 'USD',
    payment_status      payment_status NOT NULL DEFAULT 'pending',
    confirmation_code   TEXT UNIQUE,
    recurrence_rule     TEXT,
    recurrence_parent_id UUID,
    waitlist_position   INT,
    intake_form_submission_id UUID,
    cancellation_reason TEXT,
    cancelled_by        UUID,
    cancelled_at        TIMESTAMPTZ,
    confirmed_at        TIMESTAMPTZ,
    checked_in_at       TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    no_show_at          TIMESTAMPTZ,
    reminder_sent_at    TIMESTAMPTZ,
    notes               TEXT,
    internal_notes      TEXT,
    custom_fields       JSONB DEFAULT '{}'::JSONB,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_appt_org           ON appointments(organization_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_customer      ON appointments(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_staff         ON appointments(staff_id, start_time) WHERE staff_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_service       ON appointments(service_id, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_location      ON appointments(location_id, start_time) WHERE location_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appt_status        ON appointments(status, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_date_range    ON appointments(organization_id, start_time, end_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appt_upcoming      ON appointments(organization_id, start_time)
    WHERE status IN ('scheduled', 'confirmed') AND deleted_at IS NULL;
CREATE INDEX idx_appt_staff_time    ON appointments(staff_id, start_time, end_time)
    WHERE deleted_at IS NULL AND status NOT IN ('cancelled', 'no_show');
CREATE INDEX idx_appt_source        ON appointments(organization_id, source, created_at DESC);
CREATE INDEX idx_appt_recurrence    ON appointments(recurrence_parent_id) WHERE recurrence_parent_id IS NOT NULL;
CREATE INDEX idx_appt_brin          ON appointments USING BRIN(start_time);

-- Appointment → multiple resources
CREATE TABLE appointment_resources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL,
    resource_id     UUID NOT NULL,
    quantity        INT NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(appointment_id, resource_id)
);

-- Appointment notes
CREATE TABLE appointment_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL,
    organization_id UUID NOT NULL,
    created_by      UUID,
    content         TEXT NOT NULL,
    visibility      note_visibility NOT NULL DEFAULT 'internal',
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appt_notes_appt ON appointment_notes(appointment_id) WHERE deleted_at IS NULL;

-- Appointment history
CREATE TABLE appointment_history (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id          UUID NOT NULL,
    organization_id         UUID NOT NULL,
    action                  TEXT NOT NULL CHECK (action IN (
        'created', 'confirmed', 'rescheduled', 'cancelled',
        'completed', 'no_show', 'updated', 'checked_in'
    )),
    performed_by            UUID,
    previous_start_time     TIMESTAMPTZ,
    previous_end_time       TIMESTAMPTZ,
    previous_staff_id       UUID,
    reason                  TEXT,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appt_hist_id      ON appointment_history(appointment_id);
CREATE INDEX idx_appt_hist_org     ON appointment_history(organization_id, created_at DESC);

-- Recurring patterns
CREATE TABLE recurring_patterns (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id          UUID NOT NULL,
    frequency               recurrence_freq NOT NULL,
    interval                INT DEFAULT 1 CHECK (interval > 0),
    days_of_week            INT[],
    day_of_month            INT CHECK (day_of_month BETWEEN 1 AND 31),
    end_type                TEXT CHECK (end_type IN ('date', 'count', 'never')),
    end_date                DATE,
    occurrence_count        INT CHECK (occurrence_count > 0),
    occurrences_created     INT DEFAULT 0 CHECK (occurrences_created >= 0),
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_recurring_appt ON recurring_patterns(appointment_id);

-- Group appointments
CREATE TABLE group_appointments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id      UUID NOT NULL UNIQUE,
    max_attendees       INT NOT NULL CHECK (max_attendees > 0),
    current_attendees   INT DEFAULT 0 CHECK (current_attendees >= 0),
    allow_waitlist      BOOLEAN DEFAULT FALSE,
    waitlist_count      INT DEFAULT 0 CHECK (waitlist_count >= 0),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CHECK (current_attendees <= max_attendees OR allow_waitlist)
);

CREATE INDEX idx_group_appt ON group_appointments(appointment_id);

CREATE TABLE appointment_attendees (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL,
    customer_id     UUID NOT NULL,
    status          TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'waitlist', 'no_show')),
    checked_in      BOOLEAN DEFAULT FALSE,
    checked_in_at   TIMESTAMPTZ,
    seat_number     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(appointment_id, customer_id)
);

CREATE INDEX idx_attendees_appt     ON appointment_attendees(appointment_id);
CREATE INDEX idx_attendees_customer ON appointment_attendees(customer_id);

CREATE TABLE class_registrations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id  UUID NOT NULL,
    customer_id     UUID NOT NULL,
    status          appointment_status NOT NULL DEFAULT 'confirmed',
    paid            BOOLEAN NOT NULL DEFAULT FALSE,
    attended        BOOLEAN,
    seat_number     TEXT,
    checked_in_at   TIMESTAMPTZ,
    cancelled_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(appointment_id, customer_id)
);

CREATE INDEX idx_class_reg_appt     ON class_registrations(appointment_id);
CREATE INDEX idx_class_reg_customer ON class_registrations(customer_id);

-- ============================================================================
-- WAITLIST
-- ============================================================================
CREATE TABLE waitlist_entries (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    customer_id             UUID NOT NULL,
    service_id              UUID NOT NULL,
    location_id             UUID,
    staff_id                UUID,
    preferred_date          DATE,
    preferred_time_start    TIME,
    preferred_time_end      TIME,
    preferred_times         JSONB,
    requested_date          DATE,
    position                INT,
    priority                INT DEFAULT 0,
    notified                BOOLEAN DEFAULT FALSE,
    notified_at             TIMESTAMPTZ,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at              TIMESTAMPTZ NOT NULL,
    appointment_created_id  UUID,
    booked_appointment_id   UUID,
    notes                   TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_waitlist_active    ON waitlist_entries(service_id, preferred_date, priority DESC)
    WHERE notified = FALSE AND deleted_at IS NULL;
CREATE INDEX idx_waitlist_customer  ON waitlist_entries(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_waitlist_expires   ON waitlist_entries(expires_at DESC) WHERE notified = FALSE;
CREATE INDEX idx_waitlist_org       ON waitlist_entries(organization_id) WHERE is_active;

-- ============================================================================
-- VIRTUAL QUEUE
-- ============================================================================
CREATE TABLE queue_entries (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    location_id             UUID,
    service_id              UUID,
    staff_id                UUID,
    customer_id             UUID,
    customer_name           TEXT,
    customer_phone          TEXT,
    status                  queue_status NOT NULL DEFAULT 'waiting',
    position                INT NOT NULL,
    estimated_wait_minutes  INT,
    check_in_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    called_at               TIMESTAMPTZ,
    serving_started_at      TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    notes                   TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_queue_org_loc ON queue_entries(organization_id, location_id, status, position);

-- ============================================================================
-- PROMO CODES
-- ============================================================================
CREATE TABLE promo_codes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    code                    TEXT NOT NULL,
    discount_type           discount_type NOT NULL,
    discount_value          NUMERIC(10,2) NOT NULL CHECK (discount_value >= 0),
    max_uses                INT CHECK (max_uses > 0),
    used_count              INT DEFAULT 0 CHECK (used_count >= 0),
    max_uses_per_customer   INT DEFAULT 1,
    valid_from              TIMESTAMPTZ NOT NULL,
    valid_until             TIMESTAMPTZ NOT NULL,
    starts_at               TIMESTAMPTZ,
    expires_at              TIMESTAMPTZ,
    min_purchase_amount     NUMERIC(10,2) DEFAULT 0 CHECK (min_purchase_amount >= 0),
    applicable_services     UUID[],
    applicable_service_ids  UUID[],
    is_active               BOOLEAN DEFAULT TRUE,
    is_public               BOOLEAN DEFAULT TRUE,
    description             TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    UNIQUE(organization_id, code),
    CHECK (valid_until > valid_from),
    CHECK (used_count <= max_uses OR max_uses IS NULL),
    CHECK (
        (discount_type = 'percentage' AND discount_value <= 100) OR
        discount_type IN ('fixed', 'free')
    )
);

CREATE INDEX idx_promo_org   ON promo_codes(organization_id, code) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_promo_valid ON promo_codes(organization_id, valid_from, valid_until) WHERE is_active;

CREATE TABLE promo_code_usage (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    promo_code_id   UUID NOT NULL,
    appointment_id  UUID NOT NULL,
    customer_id     UUID NOT NULL,
    original_amount NUMERIC(10,2) NOT NULL CHECK (original_amount >= 0),
    discount_amount NUMERIC(10,2) NOT NULL CHECK (discount_amount >= 0),
    final_amount    NUMERIC(10,2) NOT NULL CHECK (final_amount >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(promo_code_id, appointment_id),
    CHECK (final_amount = original_amount - discount_amount)
);

CREATE INDEX idx_promo_usage_promo   ON promo_code_usage(promo_code_id);
CREATE INDEX idx_promo_usage_appt    ON promo_code_usage(appointment_id);

-- ============================================================================
-- MEETING POLLS
-- ============================================================================
CREATE TABLE meeting_polls (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    created_by              UUID NOT NULL,
    title                   TEXT NOT NULL,
    description             TEXT,
    service_id              UUID,
    location_id             UUID,
    duration                INT NOT NULL CHECK (duration > 0),
    location_type           location_type,
    deadline                TIMESTAMPTZ NOT NULL,
    status                  poll_status DEFAULT 'active',
    created_appointment_id  UUID,
    finalized_at            TIMESTAMPTZ,
    finalized_option_id     UUID,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    CHECK (deadline > created_at)
);

CREATE INDEX idx_polls_org    ON meeting_polls(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_polls_status ON meeting_polls(status, deadline) WHERE deleted_at IS NULL;

CREATE TABLE meeting_poll_options (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id     UUID NOT NULL,
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_poll_opts_poll ON meeting_poll_options(poll_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_opts_time ON meeting_poll_options(start_time, end_time);

CREATE TABLE meeting_poll_participants (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id             UUID NOT NULL,
    email               VARCHAR(255) NOT NULL,
    name                TEXT NOT NULL,
    is_required         BOOLEAN DEFAULT FALSE,
    invited_at          TIMESTAMPTZ DEFAULT NOW(),
    reminder_sent_at    TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    UNIQUE(poll_id, email),
    CONSTRAINT valid_participant_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_poll_parts_poll  ON meeting_poll_participants(poll_id) WHERE deleted_at IS NULL;

CREATE TABLE meeting_poll_votes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id             UUID NOT NULL,
    option_id           UUID NOT NULL,
    participant_email   VARCHAR(255) NOT NULL,
    participant_name    TEXT NOT NULL,
    voted_at            TIMESTAMPTZ DEFAULT NOW(),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_poll_votes_poll    ON meeting_poll_votes(poll_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_poll_votes_option  ON meeting_poll_votes(option_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- FORMS
-- ============================================================================
CREATE TABLE forms (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    name            TEXT NOT NULL,
    description     TEXT,
    fields          JSONB NOT NULL DEFAULT '{}'::JSONB,
    is_waiver       BOOLEAN NOT NULL DEFAULT FALSE,
    waiver_text     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    requires_resign_days INT,
    metadata        JSONB DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_forms_org ON forms(organization_id) WHERE deleted_at IS NULL;

CREATE TABLE form_fields (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id         UUID NOT NULL,
    label           TEXT NOT NULL,
    type            form_field_type NOT NULL DEFAULT 'text',
    placeholder     TEXT,
    help_text       TEXT,
    is_required     BOOLEAN NOT NULL DEFAULT FALSE,
    options         JSONB,
    validation_rules JSONB,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_form_fields_form ON form_fields(form_id);

CREATE TABLE form_assignments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id         UUID NOT NULL,
    entity_type     TEXT NOT NULL CHECK (entity_type IN ('service', 'booking_page', 'appointment')),
    entity_id       UUID NOT NULL,
    required        BOOLEAN DEFAULT TRUE,
    display_order   INT DEFAULT 0,
    timing          TEXT DEFAULT 'pre_booking' CHECK (timing IN ('pre_booking', 'post_booking', 'during')),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    UNIQUE(form_id, entity_type, entity_id)
);

CREATE INDEX idx_form_assignments_entity ON form_assignments(entity_type, entity_id) WHERE deleted_at IS NULL;

CREATE TABLE form_submissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    form_id         UUID NOT NULL,
    appointment_id  UUID,
    customer_id     UUID NOT NULL,
    status          form_submission_status NOT NULL DEFAULT 'submitted',
    data            JSONB NOT NULL DEFAULT '{}'::JSONB,
    responses       JSONB,
    signature_url   TEXT,
    signed_at       TIMESTAMPTZ,
    ip_address      INET,
    user_agent      TEXT,
    waiver_status   waiver_status DEFAULT 'pending',
    submitted_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_form_sub_form  ON form_submissions(form_id);
CREATE INDEX idx_form_sub_appt  ON form_submissions(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_form_sub_cust  ON form_submissions(customer_id);

-- ============================================================================
-- BUSINESS RULES
-- ============================================================================
CREATE TABLE business_rules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    rule_type           TEXT NOT NULL CHECK (rule_type IN ('cancellation', 'no_show', 'reschedule', 'deposit')),
    name                TEXT NOT NULL,
    description         TEXT,
    conditions          JSONB NOT NULL DEFAULT '{}'::JSONB,
    actions             JSONB NOT NULL DEFAULT '{}'::JSONB,
    hours_before        INT CHECK (hours_before >= 0),
    refund_type         TEXT CHECK (refund_type IN ('full', 'partial', 'none', 'credit')),
    refund_percentage   NUMERIC(5,2) CHECK (refund_percentage BETWEEN 0 AND 100),
    fee_amount          NUMERIC(10,2) CHECK (fee_amount >= 0),
    is_default          BOOLEAN DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    priority            INT NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_biz_rules_org     ON business_rules(organization_id) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_biz_rules_type    ON business_rules(organization_id, rule_type);

CREATE TABLE service_business_rules (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id       UUID NOT NULL,
    business_rule_id UUID NOT NULL,
    created_at       TIMESTAMPTZ DEFAULT NOW(),
    updated_at       TIMESTAMPTZ DEFAULT NOW(),
    deleted_at       TIMESTAMPTZ,
    UNIQUE(service_id, business_rule_id)
);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Appointment conflict check
CREATE OR REPLACE FUNCTION check_appointment_conflicts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_conflict_count INT;
BEGIN
    IF NEW.staff_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_conflict_count FROM appointments
        WHERE staff_id = NEW.staff_id AND id != NEW.id AND deleted_at IS NULL
          AND status NOT IN ('cancelled', 'no_show')
          AND (NEW.start_time AT TIME ZONE 'UTC', NEW.end_time AT TIME ZONE 'UTC')
              OVERLAPS (start_time AT TIME ZONE 'UTC', end_time AT TIME ZONE 'UTC');
        IF v_conflict_count > 0 THEN
            RAISE EXCEPTION 'SLOT_CONFLICT: Staff % has a conflicting appointment', NEW.staff_id;
        END IF;
    END IF;
    RETURN NEW;
END; $$;

-- Appointment history logging
CREATE OR REPLACE FUNCTION log_appointment_history()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_action TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO appointment_history(appointment_id, organization_id, action, metadata)
        VALUES(NEW.id, NEW.organization_id, 'created',
            jsonb_build_object('initial_status', NEW.status, 'source', NEW.source));
        RETURN NEW;
    END IF;
    IF OLD.status != NEW.status THEN
        v_action := CASE NEW.status
            WHEN 'confirmed' THEN 'confirmed' WHEN 'cancelled' THEN 'cancelled'
            WHEN 'completed' THEN 'completed' WHEN 'no_show' THEN 'no_show'
            WHEN 'rescheduled' THEN 'rescheduled' ELSE 'updated' END;
    ELSIF OLD.start_time != NEW.start_time OR OLD.end_time != NEW.end_time
          OR OLD.staff_id IS DISTINCT FROM NEW.staff_id THEN
        v_action := 'rescheduled';
    ELSE v_action := 'updated'; END IF;
    INSERT INTO appointment_history(appointment_id, organization_id, action,
        previous_start_time, previous_end_time, previous_staff_id, metadata)
    VALUES(NEW.id, NEW.organization_id, v_action, OLD.start_time, OLD.end_time, OLD.staff_id,
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status));
    RETURN NEW;
END; $$;

-- Group capacity check
CREATE OR REPLACE FUNCTION check_group_capacity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_max INT; v_current INT; v_waitlist BOOLEAN;
BEGIN
    SELECT max_attendees, current_attendees, allow_waitlist INTO v_max, v_current, v_waitlist
    FROM group_appointments WHERE appointment_id = NEW.appointment_id FOR UPDATE;
    IF NOT FOUND THEN RETURN NEW; END IF;
    IF v_current >= v_max AND NOT v_waitlist THEN
        RAISE EXCEPTION 'Group appointment is full (% / %)', v_current, v_max;
    END IF;
    UPDATE group_appointments SET current_attendees = current_attendees + 1, updated_at = NOW()
    WHERE appointment_id = NEW.appointment_id;
    RETURN NEW;
END; $$;

-- Default availability on staff create
CREATE OR REPLACE FUNCTION create_default_availabilities()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO availabilities(staff_id, day_of_week, start_time, end_time, is_available)
    SELECT NEW.id, d, '09:00'::TIME, '17:00'::TIME, d NOT IN (0, 6) FROM generate_series(0, 6) AS d;
    RETURN NEW;
END; $$;

-- Promo code validation
CREATE OR REPLACE FUNCTION validate_promo_code(p_org_id UUID, p_code TEXT, p_service_id UUID, p_amount NUMERIC)
RETURNS TABLE(is_valid BOOLEAN, discount_amount NUMERIC, final_amount NUMERIC, promo_code_id UUID, error_message TEXT)
LANGUAGE plpgsql AS $$
DECLARE v_promo RECORD; v_discount NUMERIC;
BEGIN
    SELECT * INTO v_promo FROM promo_codes
    WHERE organization_id = p_org_id AND code = p_code AND is_active AND deleted_at IS NULL
      AND NOW() BETWEEN valid_from AND valid_until
      AND (max_uses IS NULL OR used_count < max_uses)
      AND p_amount >= min_purchase_amount
      AND (applicable_services IS NULL OR p_service_id = ANY(applicable_services))
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 0::NUMERIC, p_amount, NULL::UUID, 'Invalid or expired promo code'::TEXT;
        RETURN;
    END IF;
    CASE v_promo.discount_type
        WHEN 'percentage' THEN v_discount := ROUND(p_amount * (v_promo.discount_value / 100), 2);
        WHEN 'fixed' THEN v_discount := LEAST(v_promo.discount_value, p_amount);
        WHEN 'free' THEN v_discount := p_amount;
    END CASE;
    UPDATE promo_codes SET used_count = used_count + 1, updated_at = NOW() WHERE id = v_promo.id;
    RETURN QUERY SELECT TRUE, v_discount, GREATEST(p_amount - v_discount, 0::NUMERIC), v_promo.id, NULL::TEXT;
END; $$;

-- Round-robin staff assignment
CREATE OR REPLACE FUNCTION assign_staff_round_robin(p_pool_id UUID, p_start TIMESTAMPTZ, p_end TIMESTAMPTZ)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE v_next_id UUID; v_last_order INT;
BEGIN
    SELECT s.rotation_order INTO v_last_order FROM staff_assignment_state sas
    JOIN staff s ON sas.last_assigned_staff_id = s.id WHERE sas.pool_id = p_pool_id;

    SELECT s.id INTO v_next_id FROM staff_pool_members spm
    JOIN staff s ON spm.staff_id = s.id
    WHERE spm.pool_id = p_pool_id AND s.is_active AND s.accepts_bookings
      AND spm.deleted_at IS NULL AND s.deleted_at IS NULL
      AND s.rotation_order > COALESCE(v_last_order, 0)
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.staff_id = s.id AND a.deleted_at IS NULL
          AND a.status NOT IN ('cancelled', 'no_show')
          AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end))
    ORDER BY s.rotation_order LIMIT 1;

    IF v_next_id IS NULL THEN
        SELECT s.id INTO v_next_id FROM staff_pool_members spm
        JOIN staff s ON spm.staff_id = s.id
        WHERE spm.pool_id = p_pool_id AND s.is_active AND s.accepts_bookings
          AND spm.deleted_at IS NULL AND s.deleted_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.staff_id = s.id AND a.deleted_at IS NULL
              AND a.status NOT IN ('cancelled', 'no_show')
              AND (a.start_time, a.end_time) OVERLAPS (p_start, p_end))
        ORDER BY s.rotation_order LIMIT 1;
    END IF;

    IF v_next_id IS NOT NULL THEN
        INSERT INTO staff_assignment_state(pool_id, last_assigned_staff_id)
        VALUES(p_pool_id, v_next_id)
        ON CONFLICT(pool_id) DO UPDATE SET
            last_assigned_staff_id = v_next_id, last_assigned_at = NOW(), updated_at = NOW();
    END IF;
    RETURN v_next_id;
END; $$;

-- Confirmation code generator
CREATE OR REPLACE FUNCTION generate_confirmation_code()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.confirmation_code IS NULL THEN
        NEW.confirmation_code := UPPER(SUBSTRING(MD5(NEW.id::TEXT || NOW()::TEXT) FROM 1 FOR 8));
    END IF;
    RETURN NEW;
END; $$;

-- Auto-finalize expired polls
CREATE OR REPLACE FUNCTION auto_finalize_expired_polls() RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    UPDATE meeting_polls SET status = 'expired', updated_at = NOW()
    WHERE status = 'active' AND deadline < NOW() AND deleted_at IS NULL;
END; $$;

-- Poll winner
CREATE OR REPLACE FUNCTION get_poll_winner(p_poll_id UUID)
RETURNS TABLE(option_id UUID, start_time TIMESTAMPTZ, end_time TIMESTAMPTZ, vote_count BIGINT)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT mpo.id, mpo.start_time, mpo.end_time, COUNT(mpv.id) AS votes
    FROM meeting_poll_options mpo
    LEFT JOIN meeting_poll_votes mpv ON mpo.id = mpv.option_id AND mpv.deleted_at IS NULL
    WHERE mpo.poll_id = p_poll_id AND mpo.deleted_at IS NULL
    GROUP BY mpo.id, mpo.start_time, mpo.end_time
    ORDER BY votes DESC, mpo.start_time LIMIT 1;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'locations', 'staff', 'staff_locations', 'staff_pools', 'staff_pool_members',
                     'availabilities', 'availability_exceptions', 'service_categories', 'services',
                     'service_staff', 'service_locations', 'resources', 'service_resources',
                     'booking_pages', 'booking_page_staff', 'booking_page_services', 'appointments',
                     'appointment_resources', 'appointment_notes', 'appointment_history',
                     'recurring_patterns', 'group_appointments', 'appointment_attendees',
                     'class_registrations', 'waitlist_entries', 'queue_entries', 'promo_codes',
                     'promo_code_usage', 'meeting_polls', 'meeting_poll_options',
                     'meeting_poll_participants', 'meeting_poll_votes', 'forms', 'form_fields',
                     'form_assignments', 'form_submissions', 'business_rules', 'service_business_rules'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

CREATE TRIGGER trg_appt_confirmation_code
    BEFORE INSERT ON appointments FOR EACH ROW EXECUTE FUNCTION generate_confirmation_code();

CREATE TRIGGER trg_appt_conflict
    BEFORE INSERT OR UPDATE OF start_time, end_time, staff_id ON appointments
    FOR EACH ROW EXECUTE FUNCTION check_appointment_conflicts();

CREATE TRIGGER trg_appt_history
    AFTER INSERT OR UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION log_appointment_history();

CREATE TRIGGER trg_group_capacity
    BEFORE INSERT ON appointment_attendees FOR EACH ROW EXECUTE FUNCTION check_group_capacity();

CREATE TRIGGER trg_staff_default_availability
    AFTER INSERT ON staff FOR EACH ROW EXECUTE FUNCTION create_default_availabilities();

-- ============================================================================
-- VIEWS
-- ============================================================================
CREATE OR REPLACE VIEW v_available_slots AS
SELECT s.id AS staff_id, s.display_name AS staff_name, s.organization_id,
    s.primary_location_id, sl.location_id,
    a.day_of_week, a.start_time, a.end_time, a.is_available
FROM staff s
INNER JOIN availabilities a ON s.id = a.staff_id AND a.deleted_at IS NULL AND a.is_available
LEFT JOIN staff_locations sl ON sl.staff_id = s.id
WHERE s.is_active AND s.accepts_bookings AND s.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM availability_exceptions ae
      WHERE ae.staff_id = s.id AND ae.date = CURRENT_DATE AND ae.is_available = FALSE AND ae.deleted_at IS NULL
  );

CREATE OR REPLACE VIEW v_upcoming_appointments AS
SELECT a.id, a.organization_id, a.title, a.start_time, a.end_time, a.status, a.source,
    a.total_amount, a.payment_status, a.confirmation_code, a.location_type, a.meeting_url,
    c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone,
    s.display_name AS staff_name, s.avatar AS staff_avatar,
    svc.name AS service_name, svc.duration AS service_duration,
    sc.name AS category_name,
    l.name AS location_name, l.type
FROM appointments a
INNER JOIN customers c ON a.customer_id = c.id
LEFT JOIN staff s ON a.staff_id = s.id
INNER JOIN services svc ON a.service_id = svc.id
LEFT JOIN service_categories sc ON sc.id = svc.category_id
LEFT JOIN locations l ON a.location_id = l.id
WHERE a.start_time > NOW() AND a.status IN ('scheduled', 'confirmed') AND a.deleted_at IS NULL
ORDER BY a.start_time;

CREATE OR REPLACE VIEW v_staff_performance AS
SELECT s.id AS staff_id, s.display_name, s.organization_id,
    COUNT(DISTINCT a.id) AS total_appointments,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'completed') AS completed,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'no_show') AS no_show_count,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'cancelled') AS cancelled_count,
    COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS avg_rating,
    COUNT(DISTINCT r.id) AS total_reviews,
    COALESCE(SUM(p.amount) FILTER (WHERE p.status IN ('succeeded','captured')), 0) AS total_revenue,
    ARRAY_AGG(DISTINCT sl.location_id) FILTER (WHERE sl.location_id IS NOT NULL) AS location_ids
FROM staff s
LEFT JOIN appointments a ON s.id = a.staff_id AND a.deleted_at IS NULL
LEFT JOIN reviews r ON s.id = r.staff_id AND r.deleted_at IS NULL
LEFT JOIN payments p ON a.id = p.appointment_id AND p.deleted_at IS NULL
LEFT JOIN staff_locations sl ON sl.staff_id = s.id
WHERE s.deleted_at IS NULL
GROUP BY s.id, s.display_name, s.organization_id;
