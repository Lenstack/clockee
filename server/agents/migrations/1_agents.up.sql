-- ============================================================================
-- MICROSERVICE: agents
-- Version:      001
-- Description:  AI agent management layer — decoupled from the messaging
--               service. Covers agent configuration lifecycle, knowledge
--               base management, response templates, training data,
--               fallback rules, channel-to-agent routing, and daily
--               performance aggregation. Business-logic agnostic.
-- PostgreSQL:   14+
-- Dependencies: organizations service
-- NOTE:         The agents table here is the authoritative config store.
--               The messaging service holds a lightweight reference (agent_id)
--               and reads config via API or a shared read replica.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, service TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), checksum TEXT
);
INSERT INTO schema_migrations (version, service, checksum)
VALUES ('001', 'agents', md5('agents-001'))
ON CONFLICT (version) DO NOTHING;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE agent_status AS ENUM (
    'active', 'paused', 'training', 'error', 'archived'
);

CREATE TYPE agent_type AS ENUM (
    'booking', 'support', 'followup', 'reminder',
    'upsell', 'review_request', 'onboarding', 'custom'
);

CREATE TYPE ai_provider AS ENUM (
    'openai', 'anthropic', 'google', 'mistral', 'cohere', 'custom'
);

CREATE TYPE knowledge_source_type AS ENUM (
    'text', 'url', 'file', 'faq', 'manual', 'database', 'api_endpoint'
);

CREATE TYPE knowledge_source_status AS ENUM (
    'uploaded', 'processing', 'ready', 'failed', 'outdated'
);

CREATE TYPE fallback_condition AS ENUM (
    'low_confidence', 'unknown_intent', 'multiple_intents',
    'error', 'timeout', 'max_turns_exceeded', 'blocked_content'
);

CREATE TYPE fallback_action AS ENUM (
    'escalate', 'use_template', 'request_clarification',
    'end_conversation', 'retry', 'transfer_to_agent'
);

-- ============================================================================
-- AGENTS  (authoritative configuration store)
-- ============================================================================
CREATE TABLE agents (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID            NOT NULL,

    -- Identity
    name                    TEXT            NOT NULL DEFAULT 'Assistant',
    description             TEXT,
    type                    agent_type      NOT NULL DEFAULT 'booking',
    status                  agent_status    NOT NULL DEFAULT 'active',

    -- Channel binding (NULL = all channels)
    platform                TEXT,           -- 'whatsapp', 'instagram', 'webchat', etc.

    -- AI model config
    provider                ai_provider     NOT NULL DEFAULT 'anthropic',
    model_name              TEXT            NOT NULL DEFAULT 'claude-sonnet-4-5',
    -- ENCRYPTED at application layer (AES-256-GCM)
    api_key_encrypted       TEXT,
    api_key_hint            TEXT,           -- last 4 chars for UX identification
    temperature             NUMERIC(3,2)    NOT NULL DEFAULT 0.7
        CHECK (temperature BETWEEN 0 AND 2),
    max_tokens              INT             NOT NULL DEFAULT 1000 CHECK (max_tokens > 0),
    max_context_messages    INT             NOT NULL DEFAULT 20 CHECK (max_context_messages > 0),

    -- Prompts
    system_prompt           TEXT            NOT NULL DEFAULT '',
    greeting_message        TEXT,
    fallback_message        TEXT,
    out_of_scope_message    TEXT,

    -- Tool access (whitelist of callable tools)
    allowed_tool_names      TEXT[]          NOT NULL DEFAULT '{}',

    -- Language
    primary_language        TEXT            NOT NULL DEFAULT 'en',
    additional_languages    TEXT[]          NOT NULL DEFAULT '{}',
    auto_detect_language    BOOLEAN         NOT NULL DEFAULT TRUE,

    -- Scope restrictions
    allowed_service_ids     UUID[]          NOT NULL DEFAULT '{}',
    allowed_location_ids    UUID[]          NOT NULL DEFAULT '{}',
    timezone                TEXT            NOT NULL DEFAULT 'UTC',

    -- Handoff rules
    handoff_enabled         BOOLEAN         NOT NULL DEFAULT TRUE,
    handoff_after_turns     INT             NOT NULL DEFAULT 5 CHECK (handoff_after_turns > 0),
    handoff_on_keywords     TEXT[]          NOT NULL DEFAULT '{}',

    -- Flags
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    is_default              BOOLEAN         NOT NULL DEFAULT FALSE,
    is_configured           BOOLEAN         NOT NULL DEFAULT FALSE,

    -- Version tracking (for A/B and rollback)
    version                 INT             NOT NULL DEFAULT 1,
    parent_version_id       UUID            REFERENCES agents (id) ON DELETE SET NULL,

    metadata                JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_agents_org       ON agents (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_active    ON agents (organization_id, is_active, is_default) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_platform  ON agents (organization_id, platform) WHERE deleted_at IS NULL;
CREATE INDEX idx_agents_tools     ON agents USING GIN (allowed_tool_names);
CREATE INDEX idx_agents_type      ON agents (organization_id, type) WHERE deleted_at IS NULL;

COMMENT ON COLUMN agents.api_key_encrypted IS 'AES-256-GCM encrypted API key. Decrypt only at runtime.';
COMMENT ON COLUMN agents.api_key_hint IS 'Last 4 chars of raw key for user identification.';
COMMENT ON COLUMN agents.version IS 'Monotonically increasing. Bump on config change for audit trail.';

-- ============================================================================
-- AGENT VERSION HISTORY  (immutable config snapshots)
-- ============================================================================
CREATE TABLE agent_versions (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id        UUID        NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    version         INT         NOT NULL,
    snapshot        JSONB       NOT NULL,   -- full config snapshot at this version
    changed_by      UUID,                   -- FK → auth.users
    change_notes    TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT agent_versions_unique UNIQUE (agent_id, version)
);

CREATE INDEX idx_agent_versions_agent ON agent_versions (agent_id, version DESC);

COMMENT ON TABLE agent_versions IS
    'Immutable config snapshots per agent version. Enables rollback and A/B testing.';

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

    -- Content
    raw_content         TEXT,           -- for 'text' / 'faq' types
    source_url          TEXT,           -- for 'url' types
    storage_path        TEXT,           -- for 'file' types (S3 key etc.)
    file_mime_type      TEXT,
    file_size_bytes     BIGINT,

    -- Processing output
    processed_at        TIMESTAMPTZ,
    summary             TEXT,
    key_details         JSONB           NOT NULL DEFAULT '[]'::JSONB,
    token_estimate      INT             NOT NULL DEFAULT 0 CHECK (token_estimate >= 0),
    embedding_model     TEXT,           -- model used to generate embeddings
    vector_index_id     TEXT,           -- external vector store reference (Pinecone, pgvector, etc.)

    status              knowledge_source_status NOT NULL DEFAULT 'uploaded',
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    refresh_interval_hours INT,         -- NULL = manual refresh only
    last_refresh_at     TIMESTAMPTZ,

    metadata            JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_ks_org    ON knowledge_sources (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_status ON knowledge_sources (organization_id, status, is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_type   ON knowledge_sources (organization_id, type) WHERE deleted_at IS NULL;
CREATE INDEX idx_ks_refresh ON knowledge_sources (last_refresh_at)
    WHERE refresh_interval_hours IS NOT NULL AND deleted_at IS NULL;

-- Agent ↔ Knowledge Source (many-to-many)
CREATE TABLE agent_knowledge_sources (
    agent_id            UUID    NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    knowledge_source_id UUID    NOT NULL REFERENCES knowledge_sources (id) ON DELETE CASCADE,
    priority            INT     NOT NULL DEFAULT 0,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    attached_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (agent_id, knowledge_source_id)
);

CREATE INDEX idx_aks_agent ON agent_knowledge_sources (agent_id) WHERE is_active = TRUE;
CREATE INDEX idx_aks_ks    ON agent_knowledge_sources (knowledge_source_id) WHERE is_active = TRUE;

-- ============================================================================
-- CONVERSATION FLOWS  (deterministic script-based flows)
-- ============================================================================
CREATE TABLE conversation_flows (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID    NOT NULL,
    agent_id            UUID    REFERENCES agents (id) ON DELETE SET NULL,
    name                TEXT    NOT NULL,
    description         TEXT,
    -- Trigger conditions
    trigger_intent      TEXT    NOT NULL,
    trigger_keywords    TEXT[]  NOT NULL DEFAULT '{}',
    trigger_channels    TEXT[]  NOT NULL DEFAULT '{}',  -- empty = all channels
    -- Flow definition (JSON state machine)
    steps               JSONB   NOT NULL DEFAULT '[]'::JSONB,
    -- Metadata
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    priority            INT     NOT NULL DEFAULT 0,
    execution_count     BIGINT  NOT NULL DEFAULT 0,
    last_executed_at    TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_flows_org     ON conversation_flows (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_flows_agent   ON conversation_flows (agent_id) WHERE agent_id IS NOT NULL;
CREATE INDEX idx_flows_trigger ON conversation_flows (organization_id, trigger_intent, is_active);
CREATE INDEX idx_flows_kw      ON conversation_flows USING GIN (trigger_keywords);

-- ============================================================================
-- RESPONSE TEMPLATES  (canned/templated replies per intent)
-- ============================================================================
CREATE TABLE agent_response_templates (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID    NOT NULL,
    agent_id        UUID    REFERENCES agents (id) ON DELETE SET NULL,
    intent          TEXT    NOT NULL,
    language        TEXT    NOT NULL DEFAULT 'en',
    template        TEXT    NOT NULL,
    -- Variable definitions: [{"key": "customer_name", "required": true}]
    variables       JSONB   NOT NULL DEFAULT '[]'::JSONB,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    priority        INT     NOT NULL DEFAULT 0,
    use_count       BIGINT  NOT NULL DEFAULT 0 CHECK (use_count >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_art_org    ON agent_response_templates (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_art_intent ON agent_response_templates (organization_id, intent, is_active);
CREATE INDEX idx_art_lang   ON agent_response_templates (language, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- FALLBACK RULES  (what to do when AI confidence is insufficient)
-- ============================================================================
CREATE TABLE agent_fallback_rules (
    id              UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID                NOT NULL,
    agent_id        UUID                REFERENCES agents (id) ON DELETE CASCADE,
    condition       fallback_condition  NOT NULL,
    threshold       NUMERIC(3,2)        CHECK (threshold BETWEEN 0 AND 1),
    action          fallback_action     NOT NULL,
    template_message TEXT,
    notify_staff    BOOLEAN             NOT NULL DEFAULT TRUE,
    -- Transfer target (if action = 'transfer_to_agent')
    transfer_agent_id UUID              REFERENCES agents (id) ON DELETE SET NULL,
    is_active       BOOLEAN             NOT NULL DEFAULT TRUE,
    priority        INT                 NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_fallback_org       ON agent_fallback_rules (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_fallback_agent     ON agent_fallback_rules (agent_id) WHERE agent_id IS NOT NULL;
CREATE INDEX idx_fallback_condition ON agent_fallback_rules (condition, is_active);

-- ============================================================================
-- TRAINING DATA  (human-corrected Q&A pairs for fine-tuning / RLHF)
-- ============================================================================
CREATE TABLE agent_training_data (
    id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID    NOT NULL,
    agent_id            UUID    REFERENCES agents (id) ON DELETE SET NULL,
    -- Source conversation reference (messaging service)
    conversation_id     UUID,
    message_id          UUID,

    -- Original exchange
    user_input          TEXT    NOT NULL,
    ai_response         TEXT    NOT NULL,
    detected_intent     TEXT,
    extracted_entities  JSONB,

    -- Human feedback
    feedback_rating     SMALLINT CHECK (feedback_rating BETWEEN 1 AND 5),
    feedback_comment    TEXT,
    was_corrected       BOOLEAN NOT NULL DEFAULT FALSE,
    corrected_response  TEXT,
    corrected_intent    TEXT,
    corrected_by        UUID,   -- FK → auth.users

    -- Outcome
    was_escalated       BOOLEAN NOT NULL DEFAULT FALSE,
    resulted_in_booking BOOLEAN NOT NULL DEFAULT FALSE,

    -- Training status
    included_in_training BOOLEAN NOT NULL DEFAULT FALSE,
    training_version     INT,

    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_training_org      ON agent_training_data (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_training_agent    ON agent_training_data (agent_id) WHERE agent_id IS NOT NULL;
CREATE INDEX idx_training_intent   ON agent_training_data (detected_intent) WHERE detected_intent IS NOT NULL;
CREATE INDEX idx_training_rating   ON agent_training_data (feedback_rating) WHERE feedback_rating IS NOT NULL;
CREATE INDEX idx_training_corrected ON agent_training_data (was_corrected) WHERE was_corrected = TRUE;
CREATE INDEX idx_training_pending  ON agent_training_data (included_in_training, created_at DESC)
    WHERE included_in_training = FALSE;

-- ============================================================================
-- AGENT PERFORMANCE METRICS  (daily aggregation)
-- ============================================================================
CREATE TABLE agent_performance_metrics (
    id                          UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id             UUID    NOT NULL,
    agent_id                    UUID    NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    metric_date                 DATE    NOT NULL,

    -- Volume
    conversations_total         INT     NOT NULL DEFAULT 0,
    conversations_resolved      INT     NOT NULL DEFAULT 0,
    conversations_escalated     INT     NOT NULL DEFAULT 0,
    conversations_converted     INT     NOT NULL DEFAULT 0,

    -- Messaging
    messages_sent               INT     NOT NULL DEFAULT 0,
    messages_received           INT     NOT NULL DEFAULT 0,

    -- Quality
    avg_turns_to_resolve        NUMERIC(5,2),
    avg_response_latency_ms     INT,
    avg_confidence_score        NUMERIC(3,2),
    tokens_consumed             INT     NOT NULL DEFAULT 0,

    -- Business impact
    revenue_attributed          NUMERIC(12,2) NOT NULL DEFAULT 0,

    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT agent_perf_unique UNIQUE (agent_id, metric_date)
);

CREATE INDEX idx_agent_perf_org  ON agent_performance_metrics (organization_id, metric_date DESC);
CREATE INDEX idx_agent_perf_brin ON agent_performance_metrics USING BRIN (metric_date);

-- ============================================================================
-- CHANNEL ROUTING  (which agent handles which platform/channel per org)
-- ============================================================================
CREATE TABLE agent_channel_routing (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID    NOT NULL,
    agent_id        UUID    NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
    channel         TEXT    NOT NULL,   -- 'whatsapp', 'instagram', 'webchat', etc.
    -- Optional integration or social channel scoping
    integration_id  UUID,
    channel_id      UUID,
    priority        INT     NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT routing_unique UNIQUE (organization_id, channel, integration_id, channel_id)
);

CREATE INDEX idx_routing_org   ON agent_channel_routing (organization_id, is_active);
CREATE INDEX idx_routing_agent ON agent_channel_routing (agent_id, is_active);

COMMENT ON TABLE agent_channel_routing IS
    'Maps inbound channels to agents. Priority-ordered; first match wins.';

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION agents_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- Snapshot agent config on update (version history)
CREATE OR REPLACE FUNCTION agents_snapshot_on_update()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND (
        OLD.system_prompt IS DISTINCT FROM NEW.system_prompt OR
        OLD.model_name    IS DISTINCT FROM NEW.model_name OR
        OLD.temperature   IS DISTINCT FROM NEW.temperature OR
        OLD.allowed_tool_names IS DISTINCT FROM NEW.allowed_tool_names OR
        OLD.handoff_enabled IS DISTINCT FROM NEW.handoff_enabled
    ) THEN
        -- Bump version
        NEW.version := OLD.version + 1;
        NEW.parent_version_id := OLD.id;

        -- Save snapshot
        INSERT INTO agent_versions (agent_id, version, snapshot, change_notes)
        VALUES (OLD.id, OLD.version, to_jsonb(OLD), 'Auto-snapshot on config change');
    END IF;
    RETURN NEW;
END;
$$;

-- Resolve best agent for a given org + channel
CREATE OR REPLACE FUNCTION agents_resolve_for_channel(
    p_org_id    UUID,
    p_channel   TEXT
)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_agent_id UUID;
BEGIN
    -- 1. Try explicit channel routing
    SELECT agent_id INTO v_agent_id
    FROM agent_channel_routing
    WHERE organization_id = p_org_id
      AND channel         = p_channel
      AND is_active       = TRUE
    ORDER BY priority DESC
    LIMIT 1;

    -- 2. Fall back to platform-scoped default agent
    IF v_agent_id IS NULL THEN
        SELECT id INTO v_agent_id
        FROM agents
        WHERE organization_id = p_org_id
          AND platform        = p_channel
          AND is_default      = TRUE
          AND is_active       = TRUE
          AND deleted_at      IS NULL
        LIMIT 1;
    END IF;

    -- 3. Fall back to org-level default agent
    IF v_agent_id IS NULL THEN
        SELECT id INTO v_agent_id
        FROM agents
        WHERE organization_id = p_org_id
          AND is_default      = TRUE
          AND is_active       = TRUE
          AND deleted_at      IS NULL
        LIMIT 1;
    END IF;

    RETURN v_agent_id;
END;
$$;

-- Increment response template use count
CREATE OR REPLACE FUNCTION agents_track_template_use(p_template_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    UPDATE agent_response_templates
    SET use_count  = use_count + 1,
        updated_at = NOW()
    WHERE id = p_template_id;
END;
$$;

-- Mark knowledge source as needing refresh
CREATE OR REPLACE FUNCTION agents_flag_stale_sources()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE n INT;
BEGIN
    WITH u AS (
        UPDATE knowledge_sources
        SET status     = 'outdated',
            updated_at = NOW()
        WHERE refresh_interval_hours IS NOT NULL
          AND last_refresh_at IS NOT NULL
          AND last_refresh_at < NOW() - (refresh_interval_hours || ' hours')::INTERVAL
          AND status  = 'ready'
          AND deleted_at IS NULL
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
        'agent_response_templates', 'agent_fallback_rules',
        'agent_training_data', 'agent_performance_metrics',
        'agent_channel_routing', 'agent_knowledge_sources'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION agents_set_updated_at();',
            t
        );
    END LOOP;
END $$;

CREATE TRIGGER trg_agents_snapshot_version
    BEFORE UPDATE ON agents
    FOR EACH ROW
    EXECUTE FUNCTION agents_snapshot_on_update();

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_agents_overview AS
SELECT
    a.id, a.organization_id, a.name, a.type, a.status,
    a.provider, a.model_name, a.primary_language,
    a.platform, a.is_default, a.is_configured, a.version,
    COUNT(aks.knowledge_source_id) FILTER (WHERE aks.is_active) AS knowledge_sources_count,
    COUNT(acr.id)                                               AS channel_routings_count
FROM agents a
LEFT JOIN agent_knowledge_sources aks ON aks.agent_id = a.id
LEFT JOIN agent_channel_routing   acr ON acr.agent_id = a.id AND acr.is_active
WHERE a.deleted_at IS NULL
GROUP BY a.id, a.organization_id, a.name, a.type, a.status,
         a.provider, a.model_name, a.primary_language,
         a.platform, a.is_default, a.is_configured, a.version;

CREATE OR REPLACE VIEW v_agent_performance_30d AS
SELECT
    apm.agent_id, a.name AS agent_name, a.organization_id,
    SUM(apm.conversations_total)     AS total_conversations,
    SUM(apm.conversations_converted) AS total_converted,
    SUM(apm.conversations_escalated) AS total_escalated,
    ROUND(SUM(apm.conversations_converted)::NUMERIC
        / NULLIF(SUM(apm.conversations_total), 0) * 100, 2) AS conversion_rate_pct,
    ROUND(AVG(apm.avg_confidence_score), 3)  AS avg_confidence,
    SUM(apm.tokens_consumed)                 AS total_tokens,
    SUM(apm.revenue_attributed)              AS total_revenue_attributed
FROM agent_performance_metrics apm
JOIN agents a ON apm.agent_id = a.id
WHERE apm.metric_date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY apm.agent_id, a.name, a.organization_id;

CREATE OR REPLACE VIEW v_knowledge_source_health AS
SELECT
    ks.id, ks.organization_id, ks.name, ks.type, ks.status,
    ks.token_estimate, ks.last_refresh_at,
    ks.refresh_interval_hours,
    COUNT(aks.agent_id) AS attached_agents
FROM knowledge_sources ks
LEFT JOIN agent_knowledge_sources aks ON aks.knowledge_source_id = ks.id AND aks.is_active
WHERE ks.deleted_at IS NULL
GROUP BY ks.id, ks.organization_id, ks.name, ks.type, ks.status,
         ks.token_estimate, ks.last_refresh_at, ks.refresh_interval_hours;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY agents_isolation ON agents FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE knowledge_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY ks_isolation ON knowledge_sources FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE agent_training_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY training_isolation ON agent_training_data FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE conversation_flows ENABLE ROW LEVEL SECURITY;
CREATE POLICY flows_isolation ON conversation_flows FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE agent_response_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY templates_isolation ON agent_response_templates FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

ALTER TABLE agent_performance_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_perf_isolation ON agent_performance_metrics FOR ALL
    USING (organization_id = NULLIF(current_setting('app.current_organization_id', TRUE), '')::UUID
        OR NULLIF(current_setting('app.current_user_role', TRUE), '') = 'super_admin');

-- ============================================================================
-- STATISTICS
-- ============================================================================
CREATE STATISTICS IF NOT EXISTS stats_agents_org_type
    ON organization_id, type FROM agents;

CREATE STATISTICS IF NOT EXISTS stats_ks_org_status
    ON organization_id, status FROM knowledge_sources;

ANALYZE;

COMMIT;
