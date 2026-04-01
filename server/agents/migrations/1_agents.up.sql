-- ============================================================================
-- CLOCKEE - Agents Service Database
-- PostgreSQL 14+ | Multi-tenant | Production-Ready
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE ai_agent_status AS ENUM ('active', 'paused', 'training', 'error');
CREATE TYPE ai_agent_type AS ENUM ('booking', 'support', 'followup', 'reminder', 'upsell', 'review_request');
CREATE TYPE ai_conversation_status AS ENUM ('open', 'pending_human', 'resolved', 'expired', 'active', 'archived', 'blocked');
CREATE TYPE ai_message_role AS ENUM ('user', 'assistant', 'system', 'tool');
CREATE TYPE ai_provider AS ENUM ('openai', 'anthropic', 'google', 'custom');
CREATE TYPE booking_session_status AS ENUM ('collecting_service', 'collecting_datetime', 'collecting_info', 'awaiting_confirmation', 'processing_payment', 'confirmed', 'abandoned');
CREATE TYPE knowledge_source_type AS ENUM ('text', 'url', 'file', 'faq', 'manual');
CREATE TYPE knowledge_source_status AS ENUM ('uploaded', 'processing', 'ready', 'failed');
CREATE TYPE social_platform AS ENUM ('instagram', 'whatsapp', 'messenger', 'telegram', 'tiktok', 'twitter', 'linkedin', 'google_business');
CREATE TYPE social_provider AS ENUM ('whatsapp_business', 'instagram', 'facebook_messenger', 'telegram', 'twitter', 'webchat', 'custom');
CREATE TYPE message_sender_type AS ENUM ('customer', 'ai_agent', 'staff', 'system');

-- ============================================================================
-- AI AGENTS
-- ============================================================================
CREATE TABLE agents (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    name                    TEXT NOT NULL DEFAULT 'Booking Assistant',
    description             TEXT,
    type                    ai_agent_type NOT NULL DEFAULT 'booking',
    status                  ai_agent_status NOT NULL DEFAULT 'active',
    platform                social_platform,
    provider                ai_provider NOT NULL DEFAULT 'anthropic',
    model_name              TEXT NOT NULL DEFAULT 'claude-3-5-haiku-20241022',
    api_key                 TEXT,
    temperature             NUMERIC(3,2) DEFAULT 0.7 CHECK (temperature BETWEEN 0 AND 2),
    max_tokens              INT DEFAULT 1000 CHECK (max_tokens > 0),
    first_message           TEXT,
    greeting_message        TEXT,
    system_prompt           TEXT NOT NULL DEFAULT '',
    fallback_message        TEXT,
    allowed_tool_names      TEXT[] DEFAULT '{}',
    voices                  TEXT[] DEFAULT '{}',
    language                TEXT NOT NULL DEFAULT 'es',
    additional_languages    TEXT[] DEFAULT '{}',
    handoff_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    handoff_after_turns     INT DEFAULT 5,
    allowed_services        UUID[] DEFAULT '{}',
    allowed_locations       UUID[] DEFAULT '{}',
    timezone                TEXT DEFAULT 'UTC',
    is_active               BOOLEAN DEFAULT TRUE,
    is_default              BOOLEAN DEFAULT FALSE,
    is_configured           BOOLEAN DEFAULT FALSE,
    is_integrated           BOOLEAN DEFAULT FALSE,
    metadata                JSONB DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_agents_org      ON agents(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_active   ON agents(organization_id, is_active, is_default);
CREATE INDEX idx_agents_language ON agents(organization_id, language) WHERE deleted_at IS NULL AND is_active;
CREATE INDEX idx_agents_tools    ON agents USING GIN(allowed_tool_names);
CREATE INDEX idx_agents_platform ON agents(organization_id, platform) WHERE deleted_at IS NULL;

-- Agent response templates
CREATE TABLE agent_response_templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    intent          TEXT NOT NULL,
    language        TEXT DEFAULT 'en',
    template        TEXT NOT NULL,
    variables       JSONB DEFAULT '[]'::JSONB,
    is_active       BOOLEAN DEFAULT TRUE,
    priority        INT DEFAULT 0,
    use_count       INT DEFAULT 0 CHECK (use_count >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_art_org    ON agent_response_templates(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_art_intent ON agent_response_templates(organization_id, intent, is_active);

-- ============================================================================
-- KNOWLEDGE BASE
-- ============================================================================
CREATE TABLE knowledge_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    name                TEXT NOT NULL,
    description         TEXT,
    type                knowledge_source_type NOT NULL DEFAULT 'text',
    language            TEXT NOT NULL DEFAULT 'en',
    raw_content         TEXT,
    source_url          TEXT,
    storage_path        TEXT,
    file_mime_type      TEXT,
    file_size_bytes     BIGINT,
    processing_model    TEXT,
    processing_prompt   TEXT,
    processed_at        TIMESTAMPTZ,
    summary             TEXT,
    key_details         JSONB DEFAULT '[]'::JSONB,
    token_estimate      INT DEFAULT 0 CHECK (token_estimate >= 0),
    status              knowledge_source_status NOT NULL DEFAULT 'uploaded',
    is_active           BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_ks_org    ON knowledge_sources(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_status ON knowledge_sources(organization_id, status, is_active) WHERE deleted_at IS NULL;

CREATE TABLE agent_knowledge_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id            UUID NOT NULL,
    knowledge_source_id UUID NOT NULL,
    priority            INT DEFAULT 0,
    is_active           BOOLEAN DEFAULT TRUE,
    attached_at         TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_agent_ks UNIQUE (agent_id, knowledge_source_id)
);

CREATE INDEX idx_aks_agent ON agent_knowledge_sources(agent_id) WHERE is_active;
CREATE INDEX idx_aks_ks    ON agent_knowledge_sources(knowledge_source_id) WHERE is_active;

-- ============================================================================
-- CONVERSATION FLOWS
-- ============================================================================
CREATE TABLE conversation_flows (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    name                TEXT NOT NULL,
    description         TEXT,
    trigger_intent      TEXT NOT NULL,
    trigger_keywords    TEXT[],
    steps               JSONB NOT NULL,
    is_active           BOOLEAN DEFAULT TRUE,
    priority            INT DEFAULT 0,
    execution_count     INT DEFAULT 0 CHECK (execution_count >= 0),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_flows_org     ON conversation_flows(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_flows_trigger ON conversation_flows(organization_id, trigger_intent, is_active);
CREATE INDEX idx_flows_active  ON conversation_flows(is_active, priority);

-- ============================================================================
-- CONVERSATIONS
-- ============================================================================
CREATE TABLE conversations (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    customer_id                 UUID,
    integration_id              UUID,
    channel_id                  UUID,
    agent_id                    UUID,
    channel                     social_provider NOT NULL,
    platform                    social_platform,
    external_id                 TEXT NOT NULL,
    external_thread_id          TEXT,
    external_user_id            TEXT,
    external_user_name          TEXT,
    status                      ai_conversation_status DEFAULT 'open',
    ai_enabled                  BOOLEAN DEFAULT TRUE,
    escalated_to_human          BOOLEAN DEFAULT FALSE,
    escalated_at                TIMESTAMPTZ,
    escalation_reason           TEXT,
    assigned_to                 UUID,
    handed_off_at               TIMESTAMPTZ,
    resolved_at                 TIMESTAMPTZ,
    last_message_at             TIMESTAMPTZ DEFAULT NOW(),
    last_ai_response_at         TIMESTAMPTZ,
    message_count               INT DEFAULT 0 CHECK (message_count >= 0),
    turn_count                  INT NOT NULL DEFAULT 0,
    intent                      TEXT,
    active_booking_session_id   UUID,
    resulting_appointment_id    UUID,
    context                     JSONB DEFAULT '{}'::JSONB,
    metadata                    JSONB DEFAULT '{}'::JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_conversations_org        ON conversations(organization_id, status, last_message_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_conversations_customer   ON conversations(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_conversations_integration ON conversations(integration_id) WHERE integration_id IS NOT NULL;
CREATE INDEX idx_conversations_status     ON conversations(status, last_message_at DESC);
CREATE INDEX idx_conversations_external   ON conversations(integration_id, external_id);
CREATE INDEX idx_conversations_assigned   ON conversations(assigned_to, status) WHERE assigned_to IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_conversations_escalated  ON conversations(organization_id, escalated_to_human) WHERE escalated_to_human;
CREATE INDEX idx_conversations_channel    ON conversations(organization_id, channel, created_at DESC);

-- ============================================================================
-- MESSAGES
-- ============================================================================
CREATE TABLE messages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID NOT NULL,
    organization_id     UUID NOT NULL,
    role                ai_message_role,
    sender_type         message_sender_type NOT NULL,
    sender_id           UUID,
    content             TEXT NOT NULL,
    message_type        TEXT DEFAULT 'text' CHECK (message_type IN (
        'text', 'image', 'audio', 'video', 'document',
        'sticker', 'location', 'contact', 'template',
        'button_reply', 'list_reply', 'quick_reply'
    )),
    media_url           TEXT,
    media_urls          TEXT[] DEFAULT '{}',
    media_type          TEXT,
    external_id         TEXT,
    external_message_id TEXT,
    ai_intent           TEXT,
    ai_entities         JSONB,
    ai_confidence       NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    ai_processed_at     TIMESTAMPTZ,
    requires_human      BOOLEAN DEFAULT FALSE,
    function_call       JSONB,
    function_result     JSONB,
    tokens_used         INT,
    latency_ms          INT,
    status              TEXT DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
    error_message       TEXT,
    delivered_at        TIMESTAMPTZ,
    read_at             TIMESTAMPTZ,
    metadata            JSONB DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_messages_conv       ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_org        ON messages(organization_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_sender     ON messages(sender_type, sender_id);
CREATE INDEX idx_messages_intent     ON messages(ai_intent) WHERE ai_intent IS NOT NULL;
CREATE INDEX idx_messages_external   ON messages(external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_messages_entities   ON messages USING GIN(ai_entities);

-- ============================================================================
-- AI BOOKING SESSIONS
-- ============================================================================
CREATE TABLE ai_booking_sessions (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    conversation_id             UUID NOT NULL,
    customer_id                 UUID,
    status                      booking_session_status NOT NULL DEFAULT 'collecting_service',
    current_step                INT DEFAULT 1 CHECK (current_step >= 1),
    selected_service_id         UUID,
    selected_staff_id           UUID,
    selected_location_id        UUID,
    selected_start_time         TIMESTAMPTZ,
    selected_end_time           TIMESTAMPTZ,
    selected_timezone           TEXT,
    collected_name              TEXT,
    collected_email             TEXT,
    collected_phone             TEXT,
    custom_fields               JSONB DEFAULT '{}'::JSONB,
    promo_code                  TEXT,
    promo_discount_amount       NUMERIC(10,2),
    slots_offered               JSONB DEFAULT '[]'::JSONB,
    confirmation_sent_at        TIMESTAMPTZ,
    confirmation_expires_at     TIMESTAMPTZ,
    confirmed_at                TIMESTAMPTZ,
    appointment_id              UUID,
    ai_confidence               NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    attempt_count               INT DEFAULT 0 CHECK (attempt_count >= 0),
    last_error                  TEXT,
    abandon_reason              TEXT,
    expires_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 minutes',
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_bs_conversation ON ai_booking_sessions(conversation_id);
CREATE INDEX idx_bs_org_status   ON ai_booking_sessions(organization_id, status)
    WHERE status NOT IN ('confirmed', 'abandoned');
CREATE INDEX idx_bs_customer     ON ai_booking_sessions(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_bs_expires      ON ai_booking_sessions(expires_at) WHERE status NOT IN ('confirmed', 'abandoned');
CREATE INDEX idx_bs_appointment  ON ai_booking_sessions(appointment_id) WHERE appointment_id IS NOT NULL;

-- Add FK: conversations → ai_booking_sessions
ALTER TABLE conversations ADD CONSTRAINT fk_conv_booking_session
    FOREIGN KEY (active_booking_session_id) REFERENCES ai_booking_sessions(id) ON DELETE SET NULL;

-- ============================================================================
-- AI TOOL CALLS
-- ============================================================================
CREATE TABLE ai_tool_calls (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    conversation_id UUID NOT NULL,
    message_id      UUID,
    agent_id        UUID NOT NULL,
    session_id      UUID,
    tool_name       TEXT NOT NULL CHECK (tool_name IN (
        'check_availability', 'create_booking', 'cancel_booking',
        'reschedule_booking', 'get_services', 'get_service_details',
        'get_customer_info', 'create_customer', 'send_confirmation',
        'validate_promo_code', 'process_payment', 'check_package_balance',
        'get_booking_details', 'get_staff_list', 'get_locations'
    )),
    input_params    JSONB NOT NULL DEFAULT '{}'::JSONB,
    output_result   JSONB,
    success         BOOLEAN,
    error_message   TEXT,
    duration_ms     INT CHECK (duration_ms >= 0),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tool_calls_conv    ON ai_tool_calls(conversation_id, created_at DESC);
CREATE INDEX idx_tool_calls_org     ON ai_tool_calls(organization_id, created_at DESC);
CREATE INDEX idx_tool_calls_tool    ON ai_tool_calls(tool_name, success, created_at DESC);
CREATE INDEX idx_tool_calls_session ON ai_tool_calls(session_id) WHERE session_id IS NOT NULL;

-- ============================================================================
-- AI TRAINING DATA
-- ============================================================================
CREATE TABLE ai_training_data (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL,
    conversation_id     UUID,
    user_input          TEXT NOT NULL,
    ai_response         TEXT NOT NULL,
    intent              TEXT,
    entities            JSONB,
    feedback_rating     INT CHECK (feedback_rating BETWEEN 1 AND 5),
    feedback_comment    TEXT,
    was_corrected       BOOLEAN DEFAULT FALSE,
    corrected_response  TEXT,
    corrected_intent    TEXT,
    was_escalated       BOOLEAN DEFAULT FALSE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_training_org      ON ai_training_data(organization_id);
CREATE INDEX idx_training_intent   ON ai_training_data(intent) WHERE intent IS NOT NULL;
CREATE INDEX idx_training_created  ON ai_training_data(created_at DESC);

-- ============================================================================
-- AI FALLBACK RULES
-- ============================================================================
CREATE TABLE ai_fallback_rules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    condition       TEXT NOT NULL CHECK (condition IN (
        'low_confidence', 'unknown_intent', 'multiple_intents', 'error', 'timeout'
    )),
    threshold       NUMERIC(3,2) CHECK (threshold BETWEEN 0 AND 1),
    action          TEXT NOT NULL CHECK (action IN (
        'escalate', 'use_template', 'request_clarification', 'end_conversation', 'retry'
    )),
    template_message TEXT,
    notify_staff    BOOLEAN DEFAULT TRUE,
    is_active       BOOLEAN DEFAULT TRUE,
    priority        INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_fallback_org       ON ai_fallback_rules(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_fallback_condition ON ai_fallback_rules(condition, is_active);

-- ============================================================================
-- AI AGENT METRICS
-- ============================================================================
CREATE TABLE ai_agent_metrics (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL,
    agent_id                UUID NOT NULL,
    date                    DATE NOT NULL,
    conversations_total     INT NOT NULL DEFAULT 0,
    conversations_converted INT NOT NULL DEFAULT 0,
    conversations_handed_off INT NOT NULL DEFAULT 0,
    messages_sent           INT NOT NULL DEFAULT 0,
    avg_turns_to_convert    NUMERIC(5,2),
    avg_latency_ms          INT,
    tokens_used             INT NOT NULL DEFAULT 0,
    revenue_generated       NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agent_id, date)
);

CREATE INDEX idx_agent_metrics_org on ai_agent_metrics(organization_id, date);

-- ============================================================================
-- ANALYTICS
-- ============================================================================
CREATE TABLE ai_booking_analytics (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID NOT NULL,
    channel                     social_provider NOT NULL,
    metric_date                 DATE NOT NULL,
    conversations_started       INT DEFAULT 0 CHECK (conversations_started >= 0),
    booking_intents_detected    INT DEFAULT 0 CHECK (booking_intents_detected >= 0),
    sessions_started            INT DEFAULT 0 CHECK (sessions_started >= 0),
    sessions_confirmed          INT DEFAULT 0 CHECK (sessions_confirmed >= 0),
    sessions_abandoned          INT DEFAULT 0 CHECK (sessions_abandoned >= 0),
    sessions_escalated          INT DEFAULT 0 CHECK (sessions_escalated >= 0),
    avg_steps_to_booking        NUMERIC(4,2),
    avg_session_duration_sec    INT,
    avg_ai_confidence           NUMERIC(3,2) CHECK (avg_ai_confidence BETWEEN 0 AND 1),
    total_tool_calls            INT DEFAULT 0 CHECK (total_tool_calls >= 0),
    failed_tool_calls           INT DEFAULT 0 CHECK (failed_tool_calls >= 0),
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, channel, metric_date)
);

CREATE INDEX idx_ai_ba_org     ON ai_booking_analytics(organization_id, metric_date DESC);
CREATE INDEX idx_ai_ba_channel ON ai_booking_analytics(organization_id, channel, metric_date DESC);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- Conversation stats
CREATE OR REPLACE FUNCTION update_conversation_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE conversations SET
        message_count = message_count + 1,
        turn_count = turn_count + CASE WHEN NEW.sender_type IN ('user', 'customer') THEN 1 ELSE 0 END,
        last_message_at = NEW.created_at,
        last_ai_response_at = CASE WHEN NEW.sender_type = 'ai_agent' THEN NEW.created_at ELSE last_ai_response_at END,
        updated_at = NOW()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END; $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT 'agents', 'agent_response_templates', 'knowledge_sources',
                     'agent_knowledge_sources', 'conversation_flows', 'conversations',
                     'messages', 'ai_booking_sessions', 'ai_tool_calls', 'ai_training_data',
                     'ai_fallback_rules', 'ai_agent_metrics', 'ai_booking_analytics'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I; CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();', t, t, t, t);
    END LOOP;
END $$;

CREATE TRIGGER trg_conversation_stats
    AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION update_conversation_stats();
