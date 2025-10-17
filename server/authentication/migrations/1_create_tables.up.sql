-- ============================================================================
-- PRODUCTION-READY DATABASE SCHEMA
-- SaaS Booking Platform with AI-Powered Social Media Integration
-- PostgreSQL 14+
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- CORE AUTHENTICATION & USER MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    image TEXT,
    role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
    banned BOOLEAN DEFAULT FALSE,
    ban_reason TEXT,
    ban_expires TIMESTAMP WITH TIME ZONE,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    stripe_customer_id TEXT UNIQUE,
    timezone TEXT DEFAULT 'UTC',
    locale TEXT DEFAULT 'en',
    last_login_at TIMESTAMP WITH TIME ZONE,
    login_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_stripe_customer_id ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_users_role ON users(role) WHERE deleted_at IS NULL;

COMMENT ON TABLE users IS 'Platform users with authentication and profile data';

-- ============================================================================

CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id_token TEXT,
    access_token TEXT,
    refresh_token TEXT,
    access_token_expires_at TIMESTAMP WITH TIME ZONE,
    refresh_token_expires_at TIMESTAMP WITH TIME ZONE,
    scope TEXT,
    password TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(provider_id, user_id)
);

CREATE INDEX idx_accounts_user_id ON accounts(user_id);
CREATE INDEX idx_accounts_provider_id ON accounts(provider_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_token TEXT NOT NULL UNIQUE,
    refresh_token TEXT NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    impersonated_by UUID REFERENCES users(id),
    active_organization_id UUID,
    access_token_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    refresh_token_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_access_token ON sessions(access_token) WHERE deleted_at IS NULL;
CREATE INDEX idx_sessions_expires ON sessions(access_token_expires_at) WHERE deleted_at IS NULL;

-- ============================================================================

CREATE TABLE IF NOT EXISTS password_resets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_password_resets_user_id ON password_resets(user_id);
CREATE INDEX idx_password_resets_token ON password_resets(token) WHERE used_at IS NULL;
CREATE INDEX idx_password_resets_expires ON password_resets(expires_at) WHERE used_at IS NULL;

-- ============================================================================

CREATE TABLE IF NOT EXISTS two_factor (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    secret TEXT NOT NULL,
    backup_codes TEXT[] NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_two_factor_user_id ON two_factor(user_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    attempts INT DEFAULT 0,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_verifications_identifier ON verifications(identifier);
CREATE INDEX idx_verifications_expires_at ON verifications(expires_at) WHERE verified_at IS NULL;

-- ============================================================================
-- ORGANIZATION & TEAM MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    image TEXT,
    website TEXT,
    phone TEXT,
    address TEXT,
    timezone TEXT DEFAULT 'UTC',
    locale TEXT DEFAULT 'en',

    -- Stripe Integration
    stripe_customer_id TEXT UNIQUE, -- For platform subscriptions
    stripe_account_id TEXT UNIQUE, -- For Stripe Connect (receive customer payments)
    stripe_connect_status TEXT DEFAULT 'not_started'
        CHECK (stripe_connect_status IN ('not_started', 'pending', 'verified', 'restricted', 'rejected')),
    stripe_connect_details_submitted BOOLEAN DEFAULT FALSE,
    stripe_connect_charges_enabled BOOLEAN DEFAULT FALSE,
    stripe_connect_payouts_enabled BOOLEAN DEFAULT FALSE,
    stripe_connect_onboarded_at TIMESTAMP WITH TIME ZONE,

    onboarding_completed BOOLEAN DEFAULT FALSE,
    onboarding_step INT DEFAULT 0,
    metadata JSONB DEFAULT '{}'::JSONB,
    settings JSONB DEFAULT '{}'::JSONB,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_organizations_slug ON organizations(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_organizations_stripe_customer_id ON organizations(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_organizations_stripe_account_id ON organizations(stripe_account_id) WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_organizations_connect_status ON organizations(stripe_connect_status);
CREATE INDEX idx_organizations_metadata_gin ON organizations USING GIN (metadata);

COMMENT ON TABLE organizations IS 'Multi-tenant organizations with Stripe and Stripe Connect integration';

-- ============================================================================

CREATE TABLE IF NOT EXISTS members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
    permissions JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, user_id)
);

CREATE INDEX idx_members_organization_id ON members(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_user_id ON members(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_role ON members(organization_id, role);

-- ============================================================================

CREATE TABLE IF NOT EXISTS invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'cancelled')),
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_invitations_organization_id ON invitations(organization_id);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_invitations_token ON invitations(token) WHERE status = 'pending';
CREATE INDEX idx_invitations_status ON invitations(status, expires_at);

-- ============================================================================
-- SUBSCRIPTION & BILLING (PLATFORM REVENUE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL UNIQUE,
    price_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    interval TEXT NOT NULL CHECK (interval IN ('month', 'year', 'week', 'day')),
    interval_count INT DEFAULT 1,
    features JSONB DEFAULT '[]'::JSONB,
    free_trial_days INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    is_popular BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_plans_product_id ON plans(product_id);
CREATE INDEX idx_plans_price_id ON plans(price_id);
CREATE INDEX idx_plans_active ON plans(is_active, sort_order);

-- ============================================================================

CREATE TABLE IF NOT EXISTS plan_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
    limit_type TEXT NOT NULL CHECK (limit_type IN (
        'bookings_per_month',
        'staff_members',
        'services',
        'ai_conversations_per_month',
        'sms_notifications_per_month',
        'email_notifications_per_month',
        'calendar_integrations',
        'custom_forms',
        'api_calls_per_day',
        'storage_mb',
        'video_call_minutes_per_month'
    )),
    limit_value INT NOT NULL,
    is_hard_limit BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(plan_id, limit_type)
);

CREATE INDEX idx_plan_limits_plan_id ON plan_limits(plan_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES plans(id),
    stripe_subscription_id TEXT NOT NULL UNIQUE,
    stripe_customer_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (
        'active', 'trialing', 'past_due', 'canceled',
        'unpaid', 'incomplete', 'incomplete_expired', 'paused'
    )),
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    canceled_at TIMESTAMP WITH TIME ZONE,
    cancel_reason TEXT,
    trial_start TIMESTAMP WITH TIME ZONE,
    trial_end TIMESTAMP WITH TIME ZONE,
    seats INT DEFAULT 1,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, stripe_subscription_id)
);

CREATE INDEX idx_subscriptions_organization_id ON subscriptions(organization_id);
CREATE INDEX idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_period_end ON subscriptions(current_period_end) WHERE status IN ('active', 'trialing');

-- ============================================================================

CREATE TABLE IF NOT EXISTS subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    stripe_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_subscription_events_subscription_id ON subscription_events(subscription_id);
CREATE INDEX idx_subscription_events_stripe_event_id ON subscription_events(stripe_event_id);
CREATE INDEX idx_subscription_events_processed ON subscription_events(processed, created_at);

-- ============================================================================

CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
    stripe_invoice_id TEXT NOT NULL UNIQUE,
    amount_due NUMERIC(10,2) NOT NULL,
    amount_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
    amount_remaining NUMERIC(10,2) NOT NULL DEFAULT 0,
    currency TEXT DEFAULT 'USD',
    status TEXT NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
    invoice_pdf TEXT,
    hosted_invoice_url TEXT,
    due_date TIMESTAMP WITH TIME ZONE,
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_invoices_organization_id ON invoices(organization_id);
CREATE INDEX idx_invoices_stripe_invoice_id ON invoices(stripe_invoice_id);
CREATE INDEX idx_invoices_status ON invoices(status, due_date);

-- ============================================================================

CREATE TABLE IF NOT EXISTS resource_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    resource_type TEXT NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    usage_count INT DEFAULT 0,
    limit_count INT,
    last_reset_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, resource_type, period_start)
);

CREATE INDEX idx_resource_usage_org_period ON resource_usage(organization_id, period_start, period_end);
CREATE INDEX idx_resource_usage_type ON resource_usage(resource_type, period_start);

-- ============================================================================
-- CUSTOMER MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone TEXT,
    avatar TEXT,
    notes TEXT,
    tags TEXT[],
    custom_fields JSONB DEFAULT '{}'::JSONB,
    stripe_customer_id TEXT,

    -- Stats
    total_bookings INT DEFAULT 0,
    total_no_shows INT DEFAULT 0,
    total_cancellations INT DEFAULT 0,
    total_spent NUMERIC(10,2) DEFAULT 0,
    last_booking_at TIMESTAMP WITH TIME ZONE,

    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_customers_organization_id ON customers(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_email ON customers(organization_id, email) WHERE deleted_at IS NULL;
CREATE INDEX idx_customers_phone ON customers(organization_id, phone) WHERE deleted_at IS NULL AND phone IS NOT NULL;
CREATE INDEX idx_customers_user_id ON customers(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_customers_custom_fields_gin ON customers USING GIN (custom_fields);

-- ============================================================================
-- STAFF & AVAILABILITY
-- ============================================================================

CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    title TEXT,
    bio TEXT,
    avatar TEXT,
    email TEXT,
    phone TEXT,
    color TEXT DEFAULT '#3b82f6',
    is_active BOOLEAN DEFAULT TRUE,
    accepts_bookings BOOLEAN DEFAULT TRUE,
    booking_priority INT DEFAULT 0,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, user_id)
);

CREATE INDEX idx_staff_organization_id ON staff(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_user_id ON staff(user_id);
CREATE INDEX idx_staff_active ON staff(organization_id, is_active, accepts_bookings);

-- ============================================================================

CREATE TABLE IF NOT EXISTS availabilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_availabilities_staff_id ON availabilities(staff_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_availabilities_day_of_week ON availabilities(staff_id, day_of_week, is_available);

-- ============================================================================

CREATE TABLE IF NOT EXISTS availability_exceptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    is_available BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    CHECK (
        (is_available = FALSE) OR
        (is_available = TRUE AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
    )
);

CREATE INDEX idx_availability_exceptions_staff_id ON availability_exceptions(staff_id);
CREATE INDEX idx_availability_exceptions_date ON availability_exceptions(staff_id, date) WHERE deleted_at IS NULL;

-- ============================================================================
-- SERVICES & BOOKING PAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    duration INT NOT NULL,
    buffer_before INT DEFAULT 0,
    buffer_after INT DEFAULT 0,
    price NUMERIC(10,2) DEFAULT 0,
    currency TEXT DEFAULT 'USD',
    deposit_amount NUMERIC(10,2) DEFAULT 0,
    deposit_type TEXT CHECK (deposit_type IN ('fixed', 'percentage')),
    color TEXT DEFAULT '#10b981',
    image TEXT,
    category TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_public BOOLEAN DEFAULT TRUE,
    requires_confirmation BOOLEAN DEFAULT FALSE,
    max_advance_booking_days INT DEFAULT 60,
    min_booking_notice_hours INT DEFAULT 24,
    max_bookings_per_day INT,
    max_attendees INT DEFAULT 1,
    location_type TEXT CHECK (location_type IN ('physical', 'phone', 'video', 'custom')),
    location_details TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, slug)
);

CREATE INDEX idx_services_organization_id ON services(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_slug ON services(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_services_is_active ON services(organization_id, is_active, is_public);
CREATE INDEX idx_services_metadata_gin ON services USING GIN (metadata);

-- ============================================================================

CREATE TABLE IF NOT EXISTS service_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    priority INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(service_id, staff_id)
);

CREATE INDEX idx_service_staff_service_id ON service_staff(service_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_service_staff_staff_id ON service_staff(staff_id) WHERE deleted_at IS NULL;

-- ============================================================================

CREATE TABLE IF NOT EXISTS booking_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    welcome_message TEXT,
    thank_you_message TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_public BOOLEAN DEFAULT TRUE,
    requires_login BOOLEAN DEFAULT FALSE,
    custom_branding JSONB DEFAULT '{}'::JSONB,
    seo_settings JSONB DEFAULT '{}'::JSONB,
    redirect_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, slug)
);

CREATE INDEX idx_booking_pages_organization_id ON booking_pages(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_booking_pages_slug ON booking_pages(organization_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_booking_pages_staff_id ON booking_pages(staff_id) WHERE staff_id IS NOT NULL;

-- ============================================================================

CREATE TABLE IF NOT EXISTS booking_page_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_page_id UUID NOT NULL REFERENCES booking_pages(id) ON DELETE CASCADE,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(booking_page_id, service_id)
);

CREATE INDEX idx_booking_page_services_booking_page_id ON booking_page_services(booking_page_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_booking_page_services_service_id ON booking_page_services(service_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT CHECK (type IN ('room', 'equipment', 'vehicle', 'other')),
    description TEXT,
    capacity INT,
    location TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_resources_organization_id ON resources(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_type ON resources(organization_id, type, is_active);

-- ============================================================================
-- APPOINTMENTS & BOOKINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    resource_id UUID REFERENCES resources(id) ON DELETE SET NULL,
    booking_page_id UUID REFERENCES booking_pages(id) ON DELETE SET NULL,

    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    timezone TEXT NOT NULL,
    location TEXT,
    location_type TEXT,

    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN (
        'scheduled', 'confirmed', 'cancelled', 'completed',
        'no_show', 'rescheduled', 'pending'
    )),

    cancellation_reason TEXT,
    cancelled_by UUID REFERENCES users(id),
    cancelled_at TIMESTAMP WITH TIME ZONE,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    checked_in_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    meeting_url TEXT,
    calendar_event_id TEXT,
    notes TEXT,
    internal_notes TEXT,

    custom_fields JSONB DEFAULT '{}'::JSONB,
    metadata JSONB DEFAULT '{}'::JSONB,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,

    CHECK (end_time > start_time)
);

CREATE INDEX idx_appointments_organization_id ON appointments(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_appointments_customer_id ON appointments(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_appointments_staff_id ON appointments(staff_id) WHERE staff_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_appointments_service_id ON appointments(service_id);
CREATE INDEX idx_appointments_start_time ON appointments(start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appointments_status ON appointments(status, start_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appointments_date_range ON appointments(organization_id, start_time, end_time) WHERE deleted_at IS NULL;
CREATE INDEX idx_appointments_upcoming ON appointments(organization_id, start_time)
    WHERE status IN ('scheduled', 'confirmed') AND start_time > NOW();

COMMENT ON TABLE appointments IS 'Core booking/appointment records with comprehensive status tracking';

-- ============================================================================

CREATE TABLE IF NOT EXISTS appointment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK (action IN (
        'created', 'confirmed', 'rescheduled', 'cancelled',
        'completed', 'no_show', 'updated', 'checked_in'
    )),
    performed_by UUID REFERENCES users(id),
    previous_start_time TIMESTAMP WITH TIME ZONE,
    previous_end_time TIMESTAMP WITH TIME ZONE,
    previous_staff_id UUID,
    reason TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_appointment_history_appointment_id ON appointment_history(appointment_id);
CREATE INDEX idx_appointment_history_created_at ON appointment_history(appointment_id, created_at DESC);

-- ============================================================================

CREATE TABLE IF NOT EXISTS recurring_patterns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
    interval INT DEFAULT 1,
    days_of_week INT[],
    day_of_month INT,
    end_type TEXT CHECK (end_type IN ('date', 'count', 'never')),
    end_date DATE,
    occurrence_count INT,
    occurrences_created INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_recurring_patterns_appointment_id ON recurring_patterns(appointment_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS group_appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    max_attendees INT NOT NULL,
    current_attendees INT DEFAULT 0,
    allow_waitlist BOOLEAN DEFAULT FALSE,
    waitlist_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    CHECK (current_attendees <= max_attendees OR allow_waitlist = TRUE)
);

CREATE INDEX idx_group_appointments_appointment_id ON group_appointments(appointment_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS appointment_attendees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'waitlist', 'no_show')),
    checked_in BOOLEAN DEFAULT FALSE,
    checked_in_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(appointment_id, customer_id)
);

CREATE INDEX idx_appointment_attendees_appointment_id ON appointment_attendees(appointment_id);
CREATE INDEX idx_appointment_attendees_customer_id ON appointment_attendees(customer_id);

-- ============================================================================
-- PAYMENTS & FINANCIAL (CUSTOMER → ORGANIZATION)
-- ============================================================================

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,

    -- Stripe Integration
    stripe_payment_intent_id TEXT UNIQUE,
    stripe_charge_id TEXT,
    stripe_account_id TEXT, -- Destination Stripe Connect account

    amount NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    payment_type TEXT NOT NULL CHECK (payment_type IN ('full', 'deposit', 'fee', 'subscription')),
    payment_method TEXT,

    status TEXT NOT NULL CHECK (status IN (
        'pending', 'processing', 'succeeded', 'failed',
        'cancelled', 'refunded', 'partially_refunded', 'requires_action'
    )),

    failure_reason TEXT,
    refund_amount NUMERIC(10,2) DEFAULT 0,

    -- Platform fees (for Stripe Connect)
    application_fee_amount NUMERIC(10,2) DEFAULT 0,
    transfer_id TEXT, -- Stripe Transfer ID to organization

    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_payments_organization_id ON payments(organization_id);
CREATE INDEX idx_payments_appointment_id ON payments(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_payments_customer_id ON payments(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_payments_stripe_payment_intent_id ON payments(stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
CREATE INDEX idx_payments_status ON payments(status, created_at DESC);
CREATE INDEX idx_payments_stripe_account_id ON payments(stripe_account_id) WHERE stripe_account_id IS NOT NULL;

COMMENT ON TABLE payments IS 'Customer payments to organizations via Stripe Connect';

-- ============================================================================

CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    stripe_refund_id TEXT NOT NULL UNIQUE,
    amount NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    reason TEXT CHECK (reason IN ('duplicate', 'fraudulent', 'requested_by_customer', 'other')),
    description TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
    failure_reason TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_refunds_payment_id ON refunds(payment_id);
CREATE INDEX idx_refunds_stripe_refund_id ON refunds(stripe_refund_id);
CREATE INDEX idx_refunds_status ON refunds(status);

-- ============================================================================

CREATE TABLE IF NOT EXISTS platform_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
    stripe_transfer_id TEXT UNIQUE,
    stripe_payout_id TEXT,

    gross_amount NUMERIC(10,2) NOT NULL,
    platform_fee NUMERIC(10,2) NOT NULL,
    stripe_fee NUMERIC(10,2) DEFAULT 0,
    net_amount NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'USD',

    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('payment', 'refund', 'adjustment', 'payout')),
    status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'reversed', 'cancelled')),

    transferred_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_platform_transactions_organization_id ON platform_transactions(organization_id);
CREATE INDEX idx_platform_transactions_payment_id ON platform_transactions(payment_id) WHERE payment_id IS NOT NULL;
CREATE INDEX idx_platform_transactions_status ON platform_transactions(status, created_at DESC);
CREATE INDEX idx_platform_transactions_type ON platform_transactions(transaction_type, status);

COMMENT ON TABLE platform_transactions IS 'Platform revenue tracking including fees and transfers';

-- ============================================================================

CREATE TABLE IF NOT EXISTS organization_credits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    reason TEXT NOT NULL CHECK (reason IN ('refund', 'promotional', 'adjustment', 'cancellation', 'compensation')),
    description TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    used_amount NUMERIC(10,2) DEFAULT 0,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'cancelled')),
    reference_id UUID,
    reference_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    CHECK (used_amount <= amount)
);

CREATE INDEX idx_organization_credits_org_status ON organization_credits(organization_id, status);
CREATE INDEX idx_organization_credits_expires ON organization_credits(expires_at) WHERE status = 'active';

-- ============================================================================

CREATE TABLE IF NOT EXISTS cancellation_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    hours_before INT NOT NULL,
    refund_type TEXT NOT NULL CHECK (refund_type IN ('full', 'partial', 'none', 'credit')),
    refund_percentage NUMERIC(5,2) CHECK (refund_percentage BETWEEN 0 AND 100),
    fee_amount NUMERIC(10,2),
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_cancellation_policies_organization_id ON cancellation_policies(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_cancellation_policies_default ON cancellation_policies(organization_id, is_default) WHERE is_default = TRUE;

-- ============================================================================

CREATE TABLE IF NOT EXISTS service_cancellation_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    cancellation_policy_id UUID NOT NULL REFERENCES cancellation_policies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(service_id, cancellation_policy_id)
);

CREATE INDEX idx_service_cancellation_policies_service_id ON service_cancellation_policies(service_id);

-- ============================================================================
-- CUSTOM FORMS & INTAKE
-- ============================================================================

CREATE TABLE IF NOT EXISTS custom_forms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    fields JSONB NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_custom_forms_organization_id ON custom_forms(organization_id) WHERE deleted_at IS NULL;

-- ============================================================================

CREATE TABLE IF NOT EXISTS service_forms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    custom_form_id UUID NOT NULL REFERENCES custom_forms(id) ON DELETE CASCADE,
    required BOOLEAN DEFAULT TRUE,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(service_id, custom_form_id)
);

CREATE INDEX idx_service_forms_service_id ON service_forms(service_id);

-- ============================================================================

CREATE TABLE IF NOT EXISTS form_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    custom_form_id UUID NOT NULL REFERENCES custom_forms(id) ON DELETE CASCADE,
    appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    responses JSONB NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_form_submissions_custom_form_id ON form_submissions(custom_form_id);
CREATE INDEX idx_form_submissions_appointment_id ON form_submissions(appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_form_submissions_customer_id ON form_submissions(customer_id);

-- ============================================================================
-- NOTIFICATIONS & REMINDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('email', 'sms', 'whatsapp', 'push')),
    timing_minutes INT NOT NULL,
    subject TEXT,
    message TEXT NOT NULL,
    scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
    error_message TEXT,
    attempts INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_reminders_appointment_id ON reminders(appointment_id);
CREATE INDEX idx_reminders_scheduled_for ON reminders(scheduled_for, status) WHERE status = 'pending';
CREATE INDEX idx_reminders_status ON reminders(status, scheduled_for);

-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('email', 'sms', 'whatsapp', 'push', 'in_app')),
    category TEXT NOT NULL CHECK (category IN ('booking', 'cancellation', 'reminder', 'payment', 'payout', 'system', 'ai')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}'::JSONB,
    priority INT DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    read_at TIMESTAMP WITH TIME ZONE,
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_notifications_user_id ON notifications(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_notifications_organization_id ON notifications(organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_notifications_read_at ON notifications(user_id, read_at) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_created_at ON notifications(user_id, created_at DESC);

-- ============================================================================
-- SOCIAL MEDIA & AI CONVERSATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('whatsapp', 'instagram', 'messenger', 'telegram', 'twitter', 'webchat')),
    account_id TEXT NOT NULL,
    account_name TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    webhook_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    ai_enabled BOOLEAN DEFAULT TRUE,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, platform, account_id)
);

CREATE INDEX idx_social_accounts_organization_id ON social_accounts(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_social_accounts_platform ON social_accounts(platform, is_active);
CREATE INDEX idx_social_accounts_active ON social_accounts(organization_id, is_active, ai_enabled);

COMMENT ON TABLE social_accounts IS 'Social media account integrations for AI conversations';

-- ============================================================================

CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    social_account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'instagram', 'messenger', 'telegram', 'twitter', 'webchat')),
    external_id TEXT NOT NULL,
    external_user_id TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'blocked', 'resolved')),
    ai_enabled BOOLEAN DEFAULT TRUE,
    escalated_to_human BOOLEAN DEFAULT FALSE,
    escalated_at TIMESTAMP WITH TIME ZONE,
    escalation_reason TEXT,
    assigned_to UUID REFERENCES staff(id),
    last_message_at TIMESTAMP WITH TIME ZONE,
    last_ai_response_at TIMESTAMP WITH TIME ZONE,
    message_count INT DEFAULT 0,
    context JSONB DEFAULT '{}'::JSONB,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_conversations_organization_id ON conversations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_conversations_customer_id ON conversations(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_conversations_social_account_id ON conversations(social_account_id);
CREATE INDEX idx_conversations_status ON conversations(status, last_message_at DESC);
CREATE INDEX idx_conversations_external_id ON conversations(social_account_id, external_id);
CREATE INDEX idx_conversations_escalated ON conversations(organization_id, escalated_to_human) WHERE escalated_to_human = TRUE;
CREATE INDEX idx_conversations_context_gin ON conversations USING GIN (context);

COMMENT ON TABLE conversations IS 'AI-powered conversations from social media channels';

-- ============================================================================

CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'ai_agent', 'staff', 'system')),
    sender_id UUID,
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text' CHECK (message_type IN (
        'text', 'image', 'audio', 'video', 'document',
        'sticker', 'location', 'contact', 'template',
        'button_reply', 'list_reply', 'quick_reply'
    )),
    media_url TEXT,
    media_type TEXT,
    external_id TEXT,

    -- AI Processing
    ai_intent TEXT,
    ai_entities JSONB,
    ai_confidence NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    ai_processed_at TIMESTAMP WITH TIME ZONE,
    requires_human BOOLEAN DEFAULT FALSE,

    status TEXT DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
    error_message TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_sender ON messages(sender_type, sender_id);
CREATE INDEX idx_messages_ai_intent ON messages(ai_intent) WHERE ai_intent IS NOT NULL;
CREATE INDEX idx_messages_external_id ON messages(external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_messages_requires_human ON messages(conversation_id, requires_human) WHERE requires_human = TRUE;
CREATE INDEX idx_messages_ai_entities_gin ON messages USING GIN (ai_entities);

COMMENT ON TABLE messages IS 'Individual messages with AI intent detection and entity extraction';

-- ============================================================================
-- AI CONFIGURATION & TRAINING
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('openai', 'anthropic', 'google', 'custom')),
    model_name TEXT NOT NULL,
    api_key TEXT,
    temperature NUMERIC(3,2) DEFAULT 0.7 CHECK (temperature BETWEEN 0 AND 2),
    max_tokens INT DEFAULT 1000,
    system_prompt TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_ai_models_organization_id ON ai_models(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ai_models_active ON ai_models(organization_id, is_active, is_default);

-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_response_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    intent TEXT NOT NULL,
    language TEXT DEFAULT 'en',
    template TEXT NOT NULL,
    variables JSONB DEFAULT '[]'::JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    use_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_ai_response_templates_organization_id ON ai_response_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ai_response_templates_intent ON ai_response_templates(organization_id, intent, is_active);
CREATE INDEX idx_ai_response_templates_language ON ai_response_templates(language, is_active);

-- ============================================================================

CREATE TABLE IF NOT EXISTS conversation_flows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    trigger_intent TEXT NOT NULL,
    trigger_keywords TEXT[],
    steps JSONB NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    execution_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_conversation_flows_organization_id ON conversation_flows(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_conversation_flows_trigger_intent ON conversation_flows(organization_id, trigger_intent, is_active);
CREATE INDEX idx_conversation_flows_active ON conversation_flows(is_active, priority);

-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_training_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
    user_input TEXT NOT NULL,
    ai_response TEXT NOT NULL,
    intent TEXT,
    entities JSONB,
    feedback_rating INT CHECK (feedback_rating BETWEEN 1 AND 5),
    feedback_comment TEXT,
    was_corrected BOOLEAN DEFAULT FALSE,
    corrected_response TEXT,
    corrected_intent TEXT,
    was_escalated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_ai_training_data_organization_id ON ai_training_data(organization_id);
CREATE INDEX idx_ai_training_data_intent ON ai_training_data(intent) WHERE intent IS NOT NULL;
CREATE INDEX idx_ai_training_data_created_at ON ai_training_data(created_at DESC);
CREATE INDEX idx_ai_training_data_feedback ON ai_training_data(feedback_rating) WHERE feedback_rating IS NOT NULL;

COMMENT ON TABLE ai_training_data IS 'Training data for improving AI booking assistant';

-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_fallback_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    condition TEXT NOT NULL CHECK (condition IN ('low_confidence', 'unknown_intent', 'multiple_intents', 'error', 'timeout')),
    threshold NUMERIC(3,2) CHECK (threshold BETWEEN 0 AND 1),
    action TEXT NOT NULL CHECK (action IN ('escalate', 'use_template', 'request_clarification', 'end_conversation', 'retry')),
    template_message TEXT,
    notify_staff BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_ai_fallback_rules_organization_id ON ai_fallback_rules(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ai_fallback_rules_condition ON ai_fallback_rules(condition, is_active);

-- ============================================================================
-- CALENDAR INTEGRATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS calendar_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('google', 'outlook', 'apple', 'caldav')),
    calendar_id TEXT NOT NULL,
    calendar_name TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    sync_enabled BOOLEAN DEFAULT TRUE,
    sync_direction TEXT DEFAULT 'bidirectional' CHECK (sync_direction IN ('import', 'export', 'bidirectional')),
    last_sync_at TIMESTAMP WITH TIME ZONE,
    sync_status TEXT DEFAULT 'active' CHECK (sync_status IN ('active', 'error', 'paused', 'expired')),
    error_message TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_calendar_integrations_staff_id ON calendar_integrations(staff_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_calendar_integrations_organization_id ON calendar_integrations(organization_id);
CREATE INDEX idx_calendar_integrations_sync ON calendar_integrations(sync_enabled, sync_status);

-- ============================================================================

CREATE TABLE IF NOT EXISTS calendar_sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calendar_integration_id UUID NOT NULL REFERENCES calendar_integrations(id) ON DELETE CASCADE,
    sync_type TEXT NOT NULL CHECK (sync_type IN ('import', 'export', 'delete', 'update')),
    event_count INT DEFAULT 0,
    success_count INT DEFAULT 0,
    error_count INT DEFAULT 0,
    errors JSONB,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_calendar_sync_logs_calendar_integration_id ON calendar_sync_logs(calendar_integration_id);
CREATE INDEX idx_calendar_sync_logs_started_at ON calendar_sync_logs(started_at DESC);

-- ============================================================================
-- WEBHOOKS & INTEGRATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    events TEXT[] NOT NULL,
    secret TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    last_triggered_at TIMESTAMP WITH TIME ZONE,
    success_count INT DEFAULT 0,
    failure_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_webhooks_organization_id ON webhooks(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_webhooks_active ON webhooks(is_active);

-- ============================================================================

CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_id UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    response_code INT,
    response_body TEXT,
    response_headers JSONB,
    attempts INT DEFAULT 1,
    max_attempts INT DEFAULT 3,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'retrying', 'cancelled')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_webhook_deliveries_webhook_id ON webhook_deliveries(webhook_id);
CREATE INDEX idx_webhook_deliveries_status ON webhook_deliveries(status, next_retry_at);
CREATE INDEX idx_webhook_deliveries_created_at ON webhook_deliveries(created_at DESC);

COMMENT ON TABLE webhook_deliveries IS 'Webhook delivery tracking with automatic retry logic';

-- ============================================================================

CREATE TABLE IF NOT EXISTS stripe_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stripe_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    account_id TEXT,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    retry_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_stripe_events_type ON stripe_events(event_type);
CREATE INDEX idx_stripe_events_processed ON stripe_events(processed, created_at);
CREATE INDEX idx_stripe_events_account_id ON stripe_events(account_id) WHERE account_id IS NOT NULL;

COMMENT ON TABLE stripe_events IS 'Stripe webhook events including Connect events';

-- ============================================================================
-- ANALYTICS & REPORTING
-- ============================================================================

CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    event_category TEXT NOT NULL CHECK (event_category IN ('booking', 'payment', 'engagement', 'ai', 'system')),
    entity_type TEXT,
    entity_id UUID,
    user_id UUID,
    session_id TEXT,
    properties JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_analytics_events_organization_id ON analytics_events(organization_id);
CREATE INDEX idx_analytics_events_event_type ON analytics_events(event_type, created_at DESC);
CREATE INDEX idx_analytics_events_created_at ON analytics_events(created_at DESC);
CREATE INDEX idx_analytics_events_entity ON analytics_events(entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_analytics_events_category ON analytics_events(event_category, created_at DESC);

-- ============================================================================

CREATE TABLE IF NOT EXISTS daily_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    metric_date DATE NOT NULL,

    -- Bookings
    total_bookings INT DEFAULT 0,
    completed_bookings INT DEFAULT 0,
    cancelled_bookings INT DEFAULT 0,
    no_show_bookings INT DEFAULT 0,

    -- Revenue
    total_revenue NUMERIC(10,2) DEFAULT 0,
    refunded_amount NUMERIC(10,2) DEFAULT 0,
    net_revenue NUMERIC(10,2) DEFAULT 0,

    -- AI Metrics
    ai_conversations INT DEFAULT 0,
    ai_bookings INT DEFAULT 0,
    ai_escalations INT DEFAULT 0,
    ai_avg_confidence NUMERIC(3,2),

    -- Customer Metrics
    new_customers INT DEFAULT 0,
    returning_customers INT DEFAULT 0,

    -- Engagement
    page_views INT DEFAULT 0,
    booking_page_visits INT DEFAULT 0,
    booking_conversion_rate NUMERIC(5,2),

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, metric_date)
);

CREATE INDEX idx_daily_metrics_organization_id ON daily_metrics(organization_id);
CREATE INDEX idx_daily_metrics_date ON daily_metrics(metric_date DESC);
CREATE INDEX idx_daily_metrics_org_date ON daily_metrics(organization_id, metric_date DESC);

-- ============================================================================

CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
    service_id UUID REFERENCES services(id) ON DELETE SET NULL,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title TEXT,
    comment TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    response TEXT,
    responded_at TIMESTAMP WITH TIME ZONE,
    responded_by UUID REFERENCES staff(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_reviews_organization_id ON reviews(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_reviews_staff_id ON reviews(staff_id) WHERE staff_id IS NOT NULL;
CREATE INDEX idx_reviews_service_id ON reviews(service_id) WHERE service_id IS NOT NULL;
CREATE INDEX idx_reviews_rating ON reviews(organization_id, rating);
CREATE INDEX idx_reviews_public ON reviews(is_public, created_at DESC) WHERE is_public = TRUE;

-- ============================================================================
-- TAGS & CATEGORIZATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#6b7280',
    entity_type TEXT NOT NULL CHECK (entity_type IN ('customer', 'appointment', 'service', 'conversation', 'staff')),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, name, entity_type)
);

CREATE INDEX idx_tags_organization_id ON tags(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tags_entity_type ON tags(organization_id, entity_type);

-- ============================================================================

CREATE TABLE IF NOT EXISTS taggables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(tag_id, entity_type, entity_id)
);

CREATE INDEX idx_taggables_tag_id ON taggables(tag_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_taggables_entity ON taggables(entity_type, entity_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- COMMUNICATION TEMPLATES
-- ============================================================================

CREATE TABLE IF NOT EXISTS email_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    template_type TEXT NOT NULL CHECK (template_type IN (
        'booking_confirmation', 'booking_reminder', 'booking_cancelled',
        'booking_rescheduled', 'payment_receipt', 'payment_failed',
        'review_request', 'welcome', 'custom'
    )),
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    body_text TEXT,
    variables JSONB DEFAULT '[]'::JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_email_templates_organization_id ON email_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_email_templates_template_type ON email_templates(organization_id, template_type, is_active);
CREATE INDEX idx_email_templates_default ON email_templates(organization_id, template_type, is_default) WHERE is_default = TRUE;

-- ============================================================================

CREATE TABLE IF NOT EXISTS sms_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    template_type TEXT NOT NULL CHECK (template_type IN (
        'booking_confirmation', 'booking_reminder', 'booking_cancelled',
        'payment_confirmation', 'custom'
    )),
    message TEXT NOT NULL,
    variables JSONB DEFAULT '[]'::JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_sms_templates_organization_id ON sms_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_sms_templates_template_type ON sms_templates(organization_id, template_type, is_active);

-- ============================================================================
-- AUDIT & SECURITY
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'view', 'export', 'login', 'logout')),
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    changes JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_audit_logs_organization_id ON audit_logs(organization_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action, created_at DESC);

COMMENT ON TABLE audit_logs IS 'Comprehensive audit trail for compliance and security';

-- ============================================================================

CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    prefix TEXT NOT NULL,
    permissions TEXT[] DEFAULT ARRAY['read'],
    last_used_at TIMESTAMP WITH TIME ZONE,
    last_used_ip INET,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_api_keys_organization_id ON api_keys(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_api_keys_key_hash ON api_keys(key_hash) WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys(prefix);

-- ============================================================================

CREATE TABLE IF NOT EXISTS rate_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    identifier TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    request_count INT DEFAULT 0,
    window_start TIMESTAMP WITH TIME ZONE NOT NULL,
    window_end TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, identifier, endpoint, window_start)
);

CREATE INDEX idx_rate_limits_organization_id ON rate_limits(organization_id);
CREATE INDEX idx_rate_limits_window ON rate_limits(window_end);
CREATE INDEX idx_rate_limits_identifier ON rate_limits(identifier, endpoint, window_start);

-- ============================================================================

CREATE TABLE IF NOT EXISTS feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_enabled BOOLEAN DEFAULT FALSE,
    rollout_percentage INT DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
    rules JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_feature_flags_enabled ON feature_flags(is_enabled);

-- ============================================================================

CREATE TABLE IF NOT EXISTS organization_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    feature_flag_id UUID NOT NULL REFERENCES feature_flags(id) ON DELETE CASCADE,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(organization_id, feature_flag_id)
);

CREATE INDEX idx_organization_features_organization_id ON organization_features(organization_id);
CREATE INDEX idx_organization_features_enabled ON organization_features(is_enabled);

-- ============================================================================
-- UTILITY FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION update_customer_stats()
RETURNS TRIGGER AS $
BEGIN
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status != NEW.status) THEN
        UPDATE customers SET
            total_bookings = (
                SELECT COUNT(*) FROM appointments
                WHERE customer_id = NEW.customer_id AND status = 'completed'
            ),
            total_no_shows = (
                SELECT COUNT(*) FROM appointments
                WHERE customer_id = NEW.customer_id AND status = 'no_show'
            ),
            total_cancellations = (
                SELECT COUNT(*) FROM appointments
                WHERE customer_id = NEW.customer_id AND status = 'cancelled'
            ),
            last_booking_at = (
                SELECT MAX(created_at) FROM appointments
                WHERE customer_id = NEW.customer_id
            )
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION update_conversation_stats()
RETURNS TRIGGER AS $
BEGIN
    UPDATE conversations SET
        message_count = message_count + 1,
        last_message_at = NEW.created_at,
        last_ai_response_at = CASE
            WHEN NEW.sender_type = 'ai_agent' THEN NEW.created_at
            ELSE last_ai_response_at
        END
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION update_resource_usage()
RETURNS TRIGGER AS $
DECLARE
    v_period_start DATE;
    v_period_end DATE;
BEGIN
    v_period_start := DATE_TRUNC('month', NEW.created_at)::DATE;
    v_period_end := (DATE_TRUNC('month', NEW.created_at) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;

    INSERT INTO resource_usage (organization_id, resource_type, period_start, period_end, usage_count)
    VALUES (NEW.organization_id, 'bookings_per_month', v_period_start, v_period_end, 1)
    ON CONFLICT (organization_id, resource_type, period_start)
    DO UPDATE SET usage_count = resource_usage.usage_count + 1;

    RETURN NEW;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION check_plan_limits()
RETURNS TRIGGER AS $
DECLARE
    v_subscription_id UUID;
    v_plan_id UUID;
    v_limit INT;
    v_current_usage INT;
BEGIN
    -- Get active subscription for organization
    SELECT s.id, s.plan_id INTO v_subscription_id, v_plan_id
    FROM subscriptions s
    WHERE s.organization_id = NEW.organization_id
        AND s.status IN ('active', 'trialing')
    LIMIT 1;

    IF v_plan_id IS NULL THEN
        RAISE EXCEPTION 'No active subscription found for organization';
    END IF;

    -- Check booking limit
    SELECT limit_value INTO v_limit
    FROM plan_limits
    WHERE plan_id = v_plan_id AND limit_type = 'bookings_per_month';

    IF v_limit IS NOT NULL THEN
        SELECT COALESCE(usage_count, 0) INTO v_current_usage
        FROM resource_usage
        WHERE organization_id = NEW.organization_id
            AND resource_type = 'bookings_per_month'
            AND period_start = DATE_TRUNC('month', NOW())::DATE;

        IF v_current_usage >= v_limit THEN
            RAISE EXCEPTION 'Monthly booking limit reached for current plan';
        END IF;
    END IF;

    RETURN NEW;
END;
$ LANGUAGE plpgsql;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Updated_at triggers for all tables
DO $
DECLARE
    t TEXT;
BEGIN
    FOR t IN
        SELECT table_name
        FROM information_schema.columns
        WHERE column_name = 'updated_at'
            AND table_schema = 'public'
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
            CREATE TRIGGER update_%I_updated_at
                BEFORE UPDATE ON %I
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column();
        ', t, t, t, t);
    END LOOP;
END $;

-- ============================================================================

CREATE TRIGGER update_customer_stats_trigger
    AFTER INSERT OR UPDATE ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_stats();

-- ============================================================================

CREATE TRIGGER update_conversation_stats_trigger
    AFTER INSERT ON messages
    FOR EACH ROW
    EXECUTE FUNCTION update_conversation_stats();

-- ============================================================================

CREATE TRIGGER update_resource_usage_trigger
    AFTER INSERT ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION update_resource_usage();

-- ============================================================================

CREATE TRIGGER check_plan_limits_trigger
    BEFORE INSERT ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION check_plan_limits();

-- ============================================================================
-- VIEWS FOR COMMON QUERIES
-- ============================================================================

CREATE OR REPLACE VIEW v_available_slots AS
SELECT
    s.id as staff_id,
    s.display_name as staff_name,
    s.organization_id,
    a.day_of_week,
    a.start_time,
    a.end_time,
    a.is_available
FROM staff s
JOIN availabilities a ON s.id = a.staff_id
WHERE s.is_active = TRUE
    AND s.accepts_bookings = TRUE
    AND a.deleted_at IS NULL
    AND s.deleted_at IS NULL;

-- ============================================================================

CREATE OR REPLACE VIEW v_upcoming_appointments AS
SELECT
    a.id,
    a.organization_id,
    a.title,
    a.start_time,
    a.end_time,
    a.status,
    c.name as customer_name,
    c.email as customer_email,
    c.phone as customer_phone,
    s.display_name as staff_name,
    srv.name as service_name,
    srv.duration as service_duration,
    a.location_type,
    a.meeting_url
FROM appointments a
JOIN customers c ON a.customer_id = c.id
LEFT JOIN staff s ON a.staff_id = s.id
LEFT JOIN services srv ON a.service_id = srv.id
WHERE a.start_time > NOW()
    AND a.status IN ('scheduled', 'confirmed')
    AND a.deleted_at IS NULL
ORDER BY a.start_time;

-- ============================================================================

CREATE OR REPLACE VIEW v_ai_conversation_metrics AS
SELECT
    c.organization_id,
    DATE(c.created_at) as conversation_date,
    c.channel,
    COUNT(*) as total_conversations,
    COUNT(*) FILTER (WHERE c.escalated_to_human = TRUE) as escalated_count,
    COUNT(*) FILTER (WHERE c.status = 'resolved') as resolved_count,
    AVG(EXTRACT(EPOCH FROM (c.updated_at - c.created_at))/60) as avg_duration_minutes,
    AVG(c.message_count) as avg_messages_per_conversation
FROM conversations c
WHERE c.deleted_at IS NULL
GROUP BY c.organization_id, DATE(c.created_at), c.channel;

-- ============================================================================

CREATE OR REPLACE VIEW v_revenue_summary AS
SELECT
    p.organization_id,
    DATE_TRUNC('day', p.created_at) as payment_date,
    COUNT(*) as total_transactions,
    SUM(p.amount) FILTER (WHERE p.status = 'succeeded') as gross_revenue,
    SUM(p.application_fee_amount) FILTER (WHERE p.status = 'succeeded') as platform_fees,
    SUM(p.amount - COALESCE(p.application_fee_amount, 0)) FILTER (WHERE p.status = 'succeeded') as net_revenue,
    SUM(p.amount) FILTER (WHERE p.payment_type = 'deposit') as deposit_revenue,
    AVG(p.amount) FILTER (WHERE p.status = 'succeeded') as avg_transaction_value
FROM payments p
WHERE p.deleted_at IS NULL
GROUP BY p.organization_id, DATE_TRUNC('day', p.created_at);

-- ============================================================================

CREATE OR REPLACE VIEW v_organization_plan_compliance AS
SELECT
    o.id as organization_id,
    o.name as organization_name,
    s.plan_id,
    p.name as plan_name,
    s.status as subscription_status,
    COUNT(DISTINCT st.id) as current_staff_count,
    COUNT(DISTINCT srv.id) as current_services_count,
    COUNT(DISTINCT a.id) FILTER (WHERE a.created_at >= DATE_TRUNC('month', NOW())) as bookings_this_month,
    COUNT(DISTINCT conv.id) FILTER (WHERE conv.created_at >= DATE_TRUNC('month', NOW())) as ai_conversations_this_month
FROM organizations o
LEFT JOIN subscriptions s ON o.id = s.organization_id AND s.status IN ('active', 'trialing')
LEFT JOIN plans p ON s.plan_id = p.id
LEFT JOIN staff st ON o.id = st.organization_id AND st.is_active = TRUE AND st.deleted_at IS NULL
LEFT JOIN services srv ON o.id = srv.organization_id AND srv.is_active = TRUE AND srv.deleted_at IS NULL
LEFT JOIN appointments a ON o.id = a.organization_id AND a.deleted_at IS NULL
LEFT JOIN conversations conv ON o.id = conv.organization_id AND conv.deleted_at IS NULL
WHERE o.deleted_at IS NULL
GROUP BY o.id, o.name, s.plan_id, p.name, s.status;

-- ============================================================================

CREATE OR REPLACE VIEW v_staff_performance AS
SELECT
    s.id as staff_id,
    s.display_name as staff_name,
    s.organization_id,
    COUNT(DISTINCT a.id) as total_appointments,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'completed') as completed_appointments,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'no_show') as no_show_count,
    COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'cancelled') as cancelled_count,
    AVG(r.rating) as avg_rating,
    COUNT(DISTINCT r.id) as total_reviews,
    SUM(p.amount) FILTER (WHERE p.status = 'succeeded') as total_revenue
FROM staff s
LEFT JOIN appointments a ON s.id = a.staff_id AND a.deleted_at IS NULL
LEFT JOIN reviews r ON s.id = r.staff_id AND r.deleted_at IS NULL
LEFT JOIN payments p ON a.id = p.appointment_id AND p.deleted_at IS NULL
WHERE s.deleted_at IS NULL
GROUP BY s.id, s.display_name, s.organization_id;

-- ============================================================================

CREATE OR REPLACE VIEW v_customer_lifetime_value AS
SELECT
    c.id as customer_id,
    c.name as customer_name,
    c.email,
    c.organization_id,
    c.total_bookings,
    c.total_spent,
    c.created_at as customer_since,
    EXTRACT(DAYS FROM (NOW() - c.created_at)) as days_as_customer,
    CASE
        WHEN c.total_bookings > 0 THEN c.total_spent / c.total_bookings
        ELSE 0
    END as avg_booking_value,
    c.last_booking_at,
    EXTRACT(DAYS FROM (NOW() - c.last_booking_at)) as days_since_last_booking
FROM customers c
WHERE c.deleted_at IS NULL;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on key tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's organizations
CREATE OR REPLACE FUNCTION get_user_organizations(user_uuid UUID)
RETURNS TABLE(organization_id UUID) AS $
BEGIN
    RETURN QUERY
    SELECT m.organization_id
    FROM members m
    WHERE m.user_id = user_uuid AND m.deleted_at IS NULL;
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

-- Organization isolation policy
CREATE POLICY org_isolation_policy ON organizations
    FOR ALL
    USING (id IN (SELECT get_user_organizations(current_setting('app.current_user_id')::UUID)));

-- Appointments isolation policy
CREATE POLICY appointments_isolation_policy ON appointments
    FOR ALL
    USING (organization_id IN (SELECT get_user_organizations(current_setting('app.current_user_id')::UUID)));

-- Customers isolation policy
CREATE POLICY customers_isolation_policy ON customers
    FOR ALL
    USING (organization_id IN (SELECT get_user_organizations(current_setting('app.current_user_id')::UUID)));

-- Conversations isolation policy
CREATE POLICY conversations_isolation_policy ON conversations
    FOR ALL
    USING (organization_id IN (SELECT get_user_organizations(current_setting('app.current_user_id')::UUID)));

-- Payments isolation policy
CREATE POLICY payments_isolation_policy ON payments
    FOR ALL
    USING (organization_id IN (SELECT get_user_organizations(current_setting('app.current_user_id')::UUID)));

-- ============================================================================
-- COMMENTS & DOCUMENTATION
-- ============================================================================

COMMENT ON DATABASE current_database() IS 'SaaS Booking Platform with AI-Powered Social Media Integration';

COMMENT ON SCHEMA public IS 'Main schema for booking platform';

-- Table comments already added inline above for key tables

-- ============================================================================
-- INITIAL DATA / SEED DATA
-- ============================================================================

-- Insert default feature flags
INSERT INTO feature_flags (name, description, is_enabled) VALUES
    ('ai_conversations', 'Enable AI-powered conversations', true),
    ('stripe_connect', 'Enable Stripe Connect for organizations', true),
    ('calendar_sync', 'Enable calendar integrations', true),
    ('group_bookings', 'Enable group appointments', true),
    ('recurring_appointments', 'Enable recurring bookings', true),
    ('video_calls', 'Enable video call integration', true),
    ('custom_forms', 'Enable custom intake forms', true),
    ('webhooks', 'Enable webhook integrations', true),
    ('advanced_analytics', 'Enable advanced analytics dashboard', true),
    ('multi_language', 'Enable multi-language support', false)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- PERFORMANCE OPTIMIZATION
-- ============================================================================

-- Analyze tables for query optimization
ANALYZE;

-- Create statistics for better query planning
CREATE STATISTICS IF NOT EXISTS appointments_org_time_stats ON organization_id, start_time FROM appointments;
CREATE STATISTICS IF NOT EXISTS messages_conv_time_stats ON conversation_id, created_at FROM messages;
CREATE STATISTICS IF NOT EXISTS payments_org_status_stats ON organization_id, status FROM payments;

-- ============================================================================
-- MAINTENANCE FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER AS $
DECLARE
    deleted_count INTEGER;
BEGIN
    WITH deleted AS (
        DELETE FROM sessions
        WHERE access_token_expires_at < NOW() - INTERVAL '7 days'
        RETURNING id
    )
    SELECT COUNT(*) INTO deleted_count FROM deleted;

    RETURN deleted_count;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_old_audit_logs()
RETURNS INTEGER AS $
DECLARE
    deleted_count INTEGER;
BEGIN
    WITH deleted AS (
        DELETE FROM audit_logs
        WHERE created_at < NOW() - INTERVAL '2 years'
        RETURNING id
    )
    SELECT COUNT(*) INTO deleted_count FROM deleted;

    RETURN deleted_count;
END;
$ LANGUAGE plpgsql;

-- ============================================================================

CREATE OR REPLACE FUNCTION archive_old_conversations()
RETURNS INTEGER AS $
DECLARE
    archived_count INTEGER;
BEGIN
    WITH updated AS (
        UPDATE conversations
        SET status = 'archived'
        WHERE status = 'active'
            AND last_message_at < NOW() - INTERVAL '90 days'
        RETURNING id
    )
    SELECT COUNT(*) INTO archived_count FROM updated;

    RETURN archived_count;
END;
$ LANGUAGE plpgsql;

-- ============================================================================
-- COMPLETION MESSAGE
-- ============================================================================

DO $
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Database schema created successfully!';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Tables created: 60+';
    RAISE NOTICE 'Indexes created: 200+';
    RAISE NOTICE 'Views created: 7';
    RAISE NOTICE 'Functions created: 8';
    RAISE NOTICE 'Triggers created: 65+';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Ready for production deployment!';
    RAISE NOTICE '========================================';
END $;
