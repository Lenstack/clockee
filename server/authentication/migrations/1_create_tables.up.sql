-- Table: users
-- Stores user information, including authentication and profile details
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    email_verified BOOLEAN NOT NULL,
    image TEXT,
    role TEXT,
    banned BOOLEAN DEFAULT FALSE,
    ban_reason TEXT,
    ban_expires TIMESTAMP WITH TIME ZONE,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    stripe_customer_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer_id ON users (stripe_customer_id);

-- Table: organizations
-- Stores organization details, including name, slug, and metadata
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    image TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for lookups by slug
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations (slug);

-- Table: accounts
-- Stores authentication provider details for users
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY,
    account_id TEXT NOT NULL UNIQUE,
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
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_account_id ON accounts (account_id);

-- Table: invitations
-- Stores organization invitations sent to users
CREATE TABLE IF NOT EXISTS invitations (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role TEXT,
    status TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_invitations_organization_id ON invitations (organization_id);
CREATE INDEX IF NOT EXISTS idx_invitations_inviter_id ON invitations (inviter_id);
CREATE INDEX IF NOT EXISTS idx_invitations_email ON invitations (email);

-- Table: members
-- Stores organization membership details
CREATE TABLE IF NOT EXISTS members (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_members_organization_id ON members (organization_id);
CREATE INDEX IF NOT EXISTS idx_members_user_id ON members (user_id);

-- Table: sessions
-- Stores user session information for authentication
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_token TEXT NOT NULL UNIQUE,
    refresh_token TEXT NOT NULL UNIQUE,
    ip_address TEXT,
    user_agent TEXT,
    impersonated_by TEXT,
    active_organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    access_token_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    refresh_token_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_access_token ON sessions (access_token);
CREATE INDEX IF NOT EXISTS idx_sessions_active_organization_id ON sessions (active_organization_id);

-- Table: password_resets
-- Stores details for password_resets
CREATE TABLE IF NOT EXISTS password_resets (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_password_resets_user_id ON password_resets (user_id);
CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets (token);

-- Table: plans
-- Stores plan details for billing
CREATE TABLE IF NOT EXISTS plans (
    id UUID PRIMARY KEY,
    price_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    limits JSONB,
    free_trial_days INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_plans_price_id ON plans (price_id);
CREATE INDEX IF NOT EXISTS idx_plans_name ON plans (name);

-- Table: subscriptions
-- Stores subscription details for billing
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES plans(id),
    reference_id TEXT NOT NULL UNIQUE,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    status TEXT,
    period_start TIMESTAMP WITH TIME ZONE,
    period_end TIMESTAMP WITH TIME ZONE,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    seats INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_subscriptions_organization_id ON subscriptions (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_customer_id ON subscriptions (stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_reference_id ON subscriptions (reference_id);

-- Table: two_factor
-- Stores two-factor authentication details for users
CREATE TABLE IF NOT EXISTS two_factor (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    secret TEXT NOT NULL,
    backup_codes TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for frequent queries
CREATE INDEX IF NOT EXISTS idx_two_factor_user_id ON two_factor (user_id);

-- Table: verifications
-- Stores verification tokens for user actions (e.g., email verification)
CREATE TABLE IF NOT EXISTS verifications (
    id UUID PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_verifications_identifier ON verifications (identifier);
CREATE INDEX IF NOT EXISTS idx_verifications_expires_at ON verifications (expires_at);

-- Table: refunds
-- Stores refund details for subscriptions
CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    stripe_refunded_id TEXT NOT NULL,
    stripe_payment_intent_id TEXT NOT NULL,
    amount INT NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_refunds_organization_id ON refunds (organization_id);
CREATE INDEX IF NOT EXISTS idx_refunds_subscription_id ON refunds (subscription_id);
CREATE INDEX IF NOT EXISTS idx_refunds_stripe_refunded_id ON refunds (stripe_refunded_id);

-- Table: discounts
-- Stores details for discounts
CREATE TABLE IF NOT EXISTS discounts (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
    code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('percentage', 'fixed')),
    value NUMERIC(10,2) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_discounts_organization_id ON discounts (organization_id);
CREATE INDEX IF NOT EXISTS idx_discounts_code ON discounts (code);

-- Table: subscription_events
-- Stores subscription_events details for subscriptions
CREATE TABLE subscription_events (
    id UUID PRIMARY KEY,
    stripe_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    payload JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_events_organization_id ON subscription_events (organization_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_subscription_id ON subscription_events (subscription_id);

------------------------------------------------------------------------------------------------------------------------------------------
--
-- Table: customers
-- Stores customer information
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON customers (user_id);
CREATE INDEX IF NOT EXISTS idx_customers_organization_id ON customers (organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers (email);

-- Table: staff
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title TEXT,
    working_hours JSONB, -- Flexible structure for working hours or schedule definitions
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_staff_organization_id ON staff (organization_id);
CREATE INDEX IF NOT EXISTS idx_staff_user_id ON staff (user_id);

-- Table: services
CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    duration INT NOT NULL, -- Duration in minutes
    buffer_time INT DEFAULT 0, -- Buffer time after service
    price NUMERIC(10,2),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_services_organization_id ON services (organization_id);
CREATE INDEX IF NOT EXISTS idx_services_name ON services (name);

-- Table: resources
CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT,
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_resources_organization_id ON resources (organization_id);

-- Table: appointments
-- Stores appointment information
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,           -- Creator or owner of appointment
    customer_id UUID REFERENCES customers(id),                              -- Customer for the appointment
    staff_id UUID REFERENCES staff(id),                                     -- Staff or provider assigned to the appointment
    service_id UUID REFERENCES services(id),                                -- Service being booked
    resource_id UUID REFERENCES resources(id),                              -- Optional resource (room, equipment)
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,   -- Tenant / organization
    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    location TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled',                         -- Appointment status
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT appointments_status_check CHECK (status IN ('scheduled', 'confirmed', 'cancelled', 'completed', 'no_show')),
    CONSTRAINT valid_time CHECK (end_time > start_time)
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_appointments_user_id ON appointments (user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_customer_id ON appointments (customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_staff_id ON appointments (staff_id);
CREATE INDEX IF NOT EXISTS idx_appointments_service_id ON appointments (service_id);
CREATE INDEX IF NOT EXISTS idx_appointments_organization_id ON appointments (organization_id);
CREATE INDEX IF NOT EXISTS idx_appointments_start_time ON appointments (start_time);
CREATE INDEX IF NOT EXISTS idx_appointments_end_time ON appointments (end_time);

-- Table: availabilities
-- Stores availability information
CREATE TABLE IF NOT EXISTS availabilities (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday, 6=Saturday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT check_valid_schedule_times CHECK (end_time > start_time)
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_availabilities_user_id ON availabilities (user_id);
CREATE INDEX IF NOT EXISTS idx_availabilities_organization_id ON availabilities (organization_id);

-- Table: reminders
CREATE TABLE IF NOT EXISTS reminders (
    id UUID PRIMARY KEY,
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL CHECK (reminder_type IN ('email', 'sms', 'push')),
    scheduled_time TIMESTAMP WITH TIME ZONE NOT NULL,
    sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_reminders_appointment_id ON reminders (appointment_id);

-- Table: availability_exceptions
CREATE TABLE IF NOT EXISTS availability_exceptions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_availability_exceptions_user_id ON availability_exceptions (user_id);
CREATE INDEX IF NOT EXISTS idx_availability_exceptions_org_id ON availability_exceptions (organization_id);
CREATE INDEX IF NOT EXISTS idx_availability_exceptions_date ON availability_exceptions (date);

-- Table: conversations
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY,
    customer_id UUID REFERENCES customers(id),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger', 'instagram', 'web')),
    external_id TEXT, -- WhatsApp phone, IG username, etc.
    context JSONB DEFAULT '{}'::JSONB, -- AI conversation state
    last_message_at TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'blocked')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX idx_conversations_customer_channel ON conversations(customer_id, channel);

-- Table: messages
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'ai_agent', 'staff')),
    sender_id UUID, -- customer_id o staff_id
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'audio', 'video', 'document', 'sticker', 'postback', 'quick_reply', 'location', 'contact', 'template')),
    ai_intent TEXT, -- detected intent: book, reschedule, cancel, info
    ai_entities JSONB, -- extracted: date, time, service, staff
    status TEXT DEFAULT 'received' CHECK (status IN ('received')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at DESC);

-- Table: calendar_integrations
CREATE TABLE IF NOT EXISTS calendar_integrations (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    provider TEXT NOT NULL CHECK (provider IN ('google', 'outlook', 'apple')),
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    calendar_id TEXT, -- External calendar ID
    sync_enabled BOOLEAN DEFAULT TRUE,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_calendar_integrations_user_id ON calendar_integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_integrations_organization_id ON calendar_integrations(organization_id);

-- Table: notifications
-- Stores notification information
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('email', 'sms', 'push', 'system', 'whatsapp')),
    priority INT NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
    metadata JSONB DEFAULT '{}'::JSONB,
    status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read')),
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices for frequent queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_organization_id ON notifications (organization_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications (status);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications (type);
CREATE INDEX IF NOT EXISTS idx_notifications_priority ON notifications (priority);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_status ON notifications (user_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications (user_id, created_at DESC);
