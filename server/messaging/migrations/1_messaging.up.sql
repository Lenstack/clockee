-- ============================================================================
-- MICROSERVICE: messaging
-- Version:      001
-- Description:  Omnichannel messaging layer. Covers conversations, messages,
--               AI booking sessions (state machine), tool call audit log,
--               knowledge base, conversation flows, and fallback rules.
--               Partitioned for high-volume append workloads.
-- PostgreSQL:   14+
-- Dependencies: organizations, customers, integrations services
-- ============================================================================

BEGIN;

-- ============================================================================
-- SCHEMA VERSION
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'messaging', md5('messaging-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE conversation_status AS ENUM (
    'open', 'pending_human', 'resolved', 'archived', 'blocked', 'expired'
);

CREATE TYPE message_sender_type AS ENUM (
    'customer', 'ai_agent', 'staff', 'system'
);

CREATE TYPE message_role AS ENUM (
    'user', 'assistant', 'system', 'tool'
);

CREATE TYPE message_status AS ENUM (
    'pending', 'sent', 'delivered', 'read', 'failed'
);

CREATE TYPE message_type AS ENUM (
    'text', 'image', 'audio', 'video', 'document',
    'sticker', 'location', 'contact', 'template',
    'button_reply', 'list_reply', 'quick_reply', 'system_event'
);

CREATE TYPE booking_session_status AS ENUM (
    'collecting_service', 'collecting_datetime', 'collecting_info',
    'awaiting_confirmation', 'processing_payment', 'confirmed', 'abandoned'
);

CREATE TYPE knowledge_source_type AS ENUM (
    'text', 'url', 'file', 'faq', 'manual', 'database'
);

CREATE TYPE knowledge_source_status AS ENUM (
    'uploaded', 'processing', 'ready', 'failed'
);

CREATE TYPE ai_agent_type AS ENUM (
    'booking', 'support', 'followup', 'reminder', 'upsell', 'review_request'
);

CREATE TYPE ai_provider AS ENUM (
    'openai', 'anthropic', 'google', 'mistral', 'custom'
);

-- ============================================================================
-- AI AGENTS
-- ============================================================================
CREATE TABLE agents (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,
    name                    TEXT            NOT NULL DEFAULT 'Assistant',
    description             TEXT,
    type                    ai_agent_type   NOT NULL DEFAULT 'booking',

    -- AI configuration
    provider                ai_provider     NOT NULL DEFAULT 'anthropic',
    model_name              TEXT            NOT NULL DEFAULT 'claude-sonnet-4-5',
    -- ENCRYPTED at application layer
    api_key                 TEXT,
    temperature             NUMERIC(3,2)    NOT NULL DEFAULT 0.7
        CHECK (temperature BETWEEN 0 AND 2),
    max_tokens              INT             NOT NULL DEFAULT 1000 CHECK (max_tokens > 0),

    -- Prompts & behavior
    system_prompt           TEXT            NOT NULL DEFAULT '',
    greeting_message        TEXT,
    fallback_message        TEXT,
    allowed_tool_names      TEXT[]          NOT NULL DEFAULT '{}',

    -- Scope
    allowed_service_ids     UUID[]          NOT NULL DEFAULT '{}',
    allowed_location_ids    UUID[]          NOT NULL DEFAULT '{}',
    platform                TEXT,           -- 'whatsapp', 'instagram', etc.

    -- Language
    primary_language        TEXT            NOT NULL DEFAULT 'en',
    additional_languages    TEXT[]          NOT NULL DEFAULT '{}',

    -- Handoff
    handoff_enabled         BOOLEAN         NOT NULL DEFAULT TRUE,
    handoff_after_turns     INT             NOT NULL DEFAULT 5,

    -- Flags
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    is_default              BOOLEAN         NOT NULL DEFAULT FALSE,
    is_configured           BOOLEAN         NOT NULL DEFAULT FALSE,

    metadata                JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_agents_org       ON agents (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_active    ON agents (organization_id, is_active, is_default) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_platform  ON agents (organization_id, platform) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_tools     ON agents USING GIN (allowed_tool_names);

COMMENT ON COLUMN agents.api_key IS 'ENCRYPTED at application layer. Never stored plaintext.';

-- ============================================================================
-- KNOWLEDGE SOURCES
-- ============================================================================
CREATE TABLE knowledge_sources (
    id                  UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID                    NOT NULL,
    name                TEXT                    NOT NULL,
    description         TEXT,
    type                knowledge_source_type   NOT NULL DEFAULT 'text',
    language            TEXT                    NOT NULL DEFAULT 'en',
    raw_content         TEXT,
    source_url          TEXT,
    storage_path        TEXT,
    file_mime_type      TEXT,
    file_size_bytes     BIGINT,
    processed_at        TIMESTAMPTZ,
    summary             TEXT,
    key_details         JSONB                   NOT NULL DEFAULT '[]'::JSONB,
    token_estimate      INT                     NOT NULL DEFAULT 0 CHECK (token_estimate >= 0),
    status              knowledge_source_status NOT NULL DEFAULT 'uploaded',
    is_active           BOOLEAN                 NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_ks_org    ON knowledge_sources (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_status ON knowledge_sources (organization_id, status, is_active) WHERE deleted_at IS NULL;

CREATE TABLE agent_knowledge_sources (
    agent_id            UUID        NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    knowledge_source_id UUID        NOT NULL REFERENCES knowledge_sources (id) ON DELETE CASCADE,
    priority            INT         NOT NULL DEFAULT 0,
    is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
    attached_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (agent_id, knowledge_source_id)
);

CREATE INDEX idx_aks_agent ON agent_knowledge_sources (agent_id) WHERE is_active = TRUE;
CREATE INDEX idx_aks_ks    ON agent_knowledge_sources (knowledge_source_id) WHERE is_active = TRUE;

-- ============================================================================
-- CONVERSATION FLOWS  (state machine definitions)
-- ============================================================================
CREATE TABLE conversation_flows (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID        NOT NULL,
    name                TEXT        NOT NULL,
    description         TEXT,
    trigger_intent      TEXT        NOT NULL,
    trigger_keywords    TEXT[]      NOT NULL DEFAULT '{}',
    steps               JSONB       NOT NULL DEFAULT '[]'::JSONB,
    is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
    priority            INT         NOT NULL DEFAULT 0,
    execution_count     INT         NOT NULL DEFAULT 0 CHECK (execution_count >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_flows_org     ON conversation_flows (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_flows_trigger ON conversation_flows (organization_id, trigger_intent, is_active);
CREATE INDEX idx_flows_kw      ON conversation_flows USING GIN (trigger_keywords);

-- ============================================================================
-- CONVERSATIONS
-- ============================================================================
CREATE TABLE conversations (
    id                          UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID                    NOT NULL,
    customer_id                 UUID,                   -- FK → customers service
    integration_id              UUID,                   -- FK → integrations service
    agent_id                    UUID                    REFERENCES agents (id) ON DELETE SET NULL,
    channel                     TEXT                    NOT NULL,   -- 'whatsapp', 'instagram', etc.
    platform                    TEXT,

    -- External thread identifiers
    external_id                 TEXT                    NOT NULL,
    external_thread_id          TEXT,
    external_user_id            TEXT,
    external_user_name          TEXT,

    -- State
    status                      conversation_status     NOT NULL DEFAULT 'open',
    ai_enabled                  BOOLEAN                 NOT NULL DEFAULT TRUE,

    -- Escalation
    escalated_to_human          BOOLEAN                 NOT NULL DEFAULT FALSE,
    escalated_at                TIMESTAMPTZ,
    escalation_reason           TEXT,
    assigned_to                 UUID,                   -- FK → staff/users

    -- Timestamps
    last_message_at             TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    last_ai_response_at         TIMESTAMPTZ,
    resolved_at                 TIMESTAMPTZ,
    handed_off_at               TIMESTAMPTZ,

    -- Counters (denormalized, updated by trigger)
    message_count               INT                     NOT NULL DEFAULT 0 CHECK (message_count >= 0),
    turn_count                  INT                     NOT NULL DEFAULT 0 CHECK (turn_count >= 0),

    -- AI classification
    intent                      TEXT,
    -- FK to booking session (resolved after ai_booking_sessions)
    active_booking_session_id   UUID,
    -- FK to resulting entity (e.g. appointment)
    resulting_entity_type       TEXT,
    resulting_entity_id         UUID,

    context                     JSONB                   NOT NULL DEFAULT '{}'::JSONB,
    metadata                    JSONB                   NOT NULL DEFAULT '{}'::JSONB,

    created_at                  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ
);

CREATE INDEX idx_conv_org         ON conversations (organization_id, status, last_message_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_conv_customer    ON conversations (customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_conv_integration ON conversations (integration_id) WHERE integration_id IS NOT NULL;
CREATE INDEX idx_conv_agent       ON conversations (agent_id, status) WHERE agent_id IS NOT NULL;
CREATE INDEX idx_conv_external    ON conversations (integration_id, external_id);
CREATE INDEX idx_conv_escalated   ON conversations (organization_id, escalated_to_human)
    WHERE escalated_to_human = TRUE;
CREATE INDEX idx_conv_assigned    ON conversations (assigned_to, status) WHERE assigned_to IS NOT NULL;
CREATE INDEX idx_conv_context     ON conversations USING GIN (context);
CREATE INDEX idx_conv_brin        ON conversations USING BRIN (created_at);

-- ============================================================================
-- MESSAGES  (high-volume; BRIN index for time-range scans)
-- ============================================================================
CREATE TABLE messages (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID                NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    -- Denormalized for RLS efficiency (avoids JOIN per row)
    organization_id     UUID                NOT NULL,

    role                message_role,
    sender_type         message_sender_type NOT NULL,
    sender_id           UUID,               -- user_id, staff_id, agent_id
    content             TEXT                NOT NULL,
    message_type        message_type        NOT NULL DEFAULT 'text',

    -- Media
    media_url           TEXT,
    media_urls          TEXT[]              NOT NULL DEFAULT '{}',
    media_type          TEXT,

    -- External delivery
    external_id         TEXT,
    external_message_id TEXT,
    status              message_status      NOT NULL DEFAULT 'sent',
    delivered_at        TIMESTAMPTZ,
    read_at             TIMESTAMPTZ,
    error_message       TEXT,

    -- AI metadata
    ai_intent           TEXT,
    ai_entities         JSONB,
    ai_confidence       NUMERIC(3,2)        CHECK (ai_confidence BETWEEN 0 AND 1),
    ai_processed_at     TIMESTAMPTZ,
    requires_human      BOOLEAN             NOT NULL DEFAULT FALSE,

    -- Function/tool call data
    function_call       JSONB,
    function_result     JSONB,

    -- Performance
    tokens_used         INT,
    latency_ms          INT                 CHECK (latency_ms >= 0),

    metadata            JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_msg_conv      ON messages (conversation_id, created_at DESC);
CREATE INDEX idx_msg_org       ON messages (organization_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_msg_sender    ON messages (sender_type, sender_id) WHERE sender_id IS NOT NULL;
CREATE INDEX idx_msg_intent    ON messages (ai_intent) WHERE ai_intent IS NOT NULL;
CREATE INDEX idx_msg_external  ON messages (external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_msg_human     ON messages (conversation_id, requires_human) WHERE requires_human = TRUE;
CREATE INDEX idx_msg_entities  ON messages USING GIN (ai_entities);
CREATE INDEX idx_msg_brin      ON messages USING BRIN (created_at);

COMMENT ON COLUMN messages.organization_id IS 'Denormalized from conversations for RLS without JOIN.';

-- ============================================================================
-- AI BOOKING SESSIONS  (multi-step state machine)
-- ============================================================================
CREATE TABLE ai_booking_sessions (
    id                          UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID                    NOT NULL,
    conversation_id             UUID                    NOT NULL
        REFERENCES conversations (id) ON DELETE CASCADE,
    customer_id                 UUID,

    -- FSM state
    status                      booking_session_status  NOT NULL DEFAULT 'collecting_service',
    current_step                INT                     NOT NULL DEFAULT 1 CHECK (current_step >= 1),

    -- Collected data
    selected_service_id         UUID,
    selected_staff_id           UUID,
    selected_location_id        UUID,
    selected_start_time         TIMESTAMPTZ,
    selected_end_time           TIMESTAMPTZ,
    selected_timezone           TEXT,
    collected_name              TEXT,
    collected_email             TEXT,
    collected_phone             TEXT,
    custom_fields               JSONB                   NOT NULL DEFAULT '{}'::JSONB,

    -- Pricing
    promo_code                  TEXT,
    promo_discount_amount       NUMERIC(10,2),

    -- Confirmation
    slots_offered               JSONB                   NOT NULL DEFAULT '[]'::JSONB,
    confirmation_sent_at        TIMESTAMPTZ,
    confirmation_expires_at     TIMESTAMPTZ,
    confirmed_at                TIMESTAMPTZ,

    -- Outcome
    resulting_entity_id         UUID,       -- e.g. appointment_id from scheduling service
    resulting_entity_type       TEXT        DEFAULT 'appointment',

    -- Quality / debugging
    ai_confidence               NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    attempt_count               INT         NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    last_error                  TEXT,
    abandon_reason              TEXT,

    -- TTL
    expires_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 minutes',

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bs_conversation ON ai_booking_sessions (conversation_id);
CREATE INDEX idx_bs_org_status   ON ai_booking_sessions (organization_id, status)
    WHERE status NOT IN ('confirmed', 'abandoned');
CREATE INDEX idx_bs_customer     ON ai_booking_sessions (customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX idx_bs_expires      ON ai_booking_sessions (expires_at)
    WHERE status NOT IN ('confirmed', 'abandoned');

COMMENT ON TABLE ai_booking_sessions IS
    'Multi-step booking FSM. One active session per conversation at a time.';

-- Resolve circular FK: conversations → ai_booking_sessions
ALTER TABLE conversations
    ADD CONSTRAINT fk_conv_active_booking_session
    FOREIGN KEY (active_booking_session_id)
    REFERENCES ai_booking_sessions (id) ON DELETE SET NULL;

-- ============================================================================
-- AI TOOL CALLS AUDIT LOG  (append-only)
-- ============================================================================
CREATE TABLE ai_tool_calls (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    conversation_id UUID        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    message_id      UUID        REFERENCES messages (id) ON DELETE SET NULL,
    agent_id        UUID        NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    session_id      UUID        REFERENCES ai_booking_sessions (id) ON DELETE SET NULL,
    tool_name       TEXT        NOT NULL,
    input_params    JSONB       NOT NULL DEFAULT '{}'::JSONB,
    output_result   JSONB,
    success         BOOLEAN,
    error_message   TEXT,
    duration_ms     INT         CHECK (duration_ms >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only — no updated_at
CREATE INDEX idx_tool_calls_conv    ON ai_tool_calls (conversation_id, created_at DESC);
CREATE INDEX idx_tool_calls_org     ON ai_tool_calls (organization_id, created_at DESC);
CREATE INDEX idx_tool_calls_tool    ON ai_tool_calls (tool_name, success, created_at DESC);
CREATE INDEX idx_tool_calls_session ON ai_tool_calls (session_id) WHERE session_id IS NOT NULL;
CREATE INDEX idx_tool_calls_failed  ON ai_tool_calls (tool_name, created_at DESC) WHERE success = FALSE;
CREATE INDEX idx_tool_calls_brin    ON ai_tool_calls USING BRIN (created_at);

COMMENT ON TABLE ai_tool_calls IS 'Append-only AI tool/function call audit log. Essential for debugging.';

-- ============================================================================
-- AI FALLBACK RULES
-- ============================================================================
CREATE TABLE ai_fallback_rules (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL,
    condition       TEXT        NOT NULL CHECK (condition IN (
        'low_confidence', 'unknown_intent', 'multiple_intents',
        'error', 'timeout', 'max_turns_exceeded'
    )),
    threshold       NUMERIC(3,2) CHECK (threshold BETWEEN 0 AND 1),
    action          TEXT        NOT NULL CHECK (action IN (
        'escalate', 'use_template', 'request_clarification',
        'end_conversation', 'retry'
    )),
    template_message TEXT,
    notify_staff    BOOLEAN     NOT NULL DEFAULT TRUE,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    priority        INT         NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_fallback_org       ON ai_fallback_rules (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_fallback_condition ON ai_fallback_rules (condition, is_active);

-- ============================================================================
-- AI AGENT METRICS  (daily aggregation)
-- ============================================================================
CREATE TABLE ai_agent_metrics (
    id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID        NOT NULL,
    agent_id                    UUID        NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    metric_date                 DATE        NOT NULL,
    conversations_total         INT         NOT NULL DEFAULT 0,
    conversations_converted     INT         NOT NULL DEFAULT 0,
    conversations_handed_off    INT         NOT NULL DEFAULT 0,
    messages_sent               INT         NOT NULL DEFAULT 0,
    avg_turns_to_convert        NUMERIC(5,2),
    avg_latency_ms              INT,
    tokens_used                 INT         NOT NULL DEFAULT 0,
    revenue_generated           NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_metrics_unique UNIQUE (agent_id, metric_date)
);

CREATE INDEX idx_agent_metrics_org  ON ai_agent_metrics (organization_id, metric_date DESC);
CREATE INDEX idx_agent_metrics_brin ON ai_agent_metrics USING BRIN (metric_date);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION msg_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Update conversation counters on new message
CREATE OR REPLACE FUNCTION msg_update_conversation_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE conversations
    SET message_count       = message_count + 1,
        turn_count          = turn_count + CASE
            WHEN NEW.sender_type IN ('customer') THEN 1 ELSE 0 END,
        last_message_at     = NEW.created_at,
        last_ai_response_at = CASE
            WHEN NEW.sender_type = 'ai_agent' THEN NEW.created_at
            ELSE last_ai_response_at END,
        updated_at          = NOW()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$;

-- Archive stale open conversations
CREATE OR REPLACE FUNCTION msg_archive_stale_conversations(p_days INT DEFAULT 90)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE n INT;
BEGIN
    WITH u AS (
        UPDATE conversations
        SET status     = 'archived',
            updated_at = NOW()
        WHERE status = 'open'
          AND last_message_at < NOW() - (p_days || ' days')::INTERVAL
        RETURNING id
    )
    SELECT COUNT(*) INTO n FROM u;
    RETURN n;
END;
$$;

-- Expire stale booking sessions
CREATE OR REPLACE FUNCTION msg_expire_booking_sessions()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE n INT;
BEGIN
    WITH u AS (
        UPDATE ai_booking_sessions
        SET status         = 'abandoned',
            abandon_reason = 'session_expired',
            updated_at     = NOW()
        WHERE expires_at < NOW()
          AND status NOT IN ('confirmed', 'abandoned')
        RETURNING id
    )
    SELECT COUNT(*) INTO n FROM u;
    RETURN n;
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'agents', 'knowledge_sources', 'conversation_flows',
        'conversations', 'messages', 'ai_booking_sessions',
        'ai_fallback_rules'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION msg_set_updated_at();',
            t
        );
    END LOOP;
END $$;

CREATE TRIGGER trg_msg_conv_stats
    AFTER INSERT ON messages
    FOR EACH ROW
    EXECUTE FUNCTION msg_update_conversation_stats();

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_ai_conversation_metrics AS
SELECT
    c.organization_id,
    DATE(c.created_at)          AS conversation_date,
    c.channel,
    COUNT(*)                    AS total_conversations,
    COUNT(*) FILTER (WHERE c.escalated_to_human) AS escalated,
    COUNT(*) FILTER (WHERE c.status = 'resolved') AS resolved,
    AVG(c.message_count)::NUMERIC(6,1) AS avg_messages,
    AVG(c.turn_count)::NUMERIC(6,1)    AS avg_turns
FROM conversations c
WHERE c.deleted_at IS NULL
GROUP BY c.organization_id, DATE(c.created_at), c.channel;

CREATE OR REPLACE VIEW v_ai_booking_funnel AS
SELECT
    bs.organization_id,
    DATE(bs.created_at)    AS session_date,
    c.channel,
    COUNT(*)               AS total_sessions,
    COUNT(*) FILTER (WHERE bs.status = 'confirmed')  AS confirmed,
    COUNT(*) FILTER (WHERE bs.status = 'abandoned')  AS abandoned,
    ROUND(
        COUNT(*) FILTER (WHERE bs.status = 'confirmed')::NUMERIC
        / NULLIF(COUNT(*), 0) * 100, 2
    )                      AS conversion_rate_pct,
    AVG(bs.current_step)::NUMERIC(4,1) AS avg_steps
FROM ai_booking_sessions bs
JOIN conversations c ON bs.conversation_id = c.id
GROUP BY bs.organization_id, DATE(bs.created_at), c.channel;

CREATE OR REPLACE VIEW v_agent_performance AS
SELECT
    ag.id AS agent_id, ag.organization_id, ag.name,
    COUNT(c.id)                                         AS total_conversations,
    COUNT(c.id) FILTER (WHERE c.status = 'resolved')   AS resolved,
    COUNT(c.id) FILTER (WHERE c.escalated_to_human)    AS escalated,
    COUNT(c.id) FILTER (WHERE c.resulting_entity_id IS NOT NULL) AS converted,
    ROUND(
        COUNT(c.id) FILTER (WHERE c.resulting_entity_id IS NOT NULL)::NUMERIC
        / NULLIF(COUNT(c.id), 0) * 100, 2
    )                                                   AS conversion_rate_pct,
    AVG(c.turn_count)::NUMERIC(5,1)                    AS avg_turns
FROM agents ag
LEFT JOIN conversations c ON c.agent_id = ag.id AND c.deleted_at IS NULL
WHERE ag.deleted_at IS NULL
GROUP BY ag.id, ag.organization_id, ag.name;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY agents_isolation ON agents FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_isolation ON conversations FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_isolation ON messages FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE ai_tool_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY tool_calls_isolation ON ai_tool_calls FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_messages_conv_time
    ON conversation_id, created_at FROM messages;

CREATE STATISTICS IF NOT EXISTS stats_conv_agent_status
    ON agent_id, status FROM conversations;

ANALYZE;

COMMIT;
