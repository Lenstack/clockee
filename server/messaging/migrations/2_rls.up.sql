-- ============================================================================
-- MICROSERVICE: messaging
-- Version:      002
-- Description:  Row-Level Security for all messaging & AI conversation tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 001
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION msg_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION msg_is_privileged()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN COALESCE(
        current_setting('app.current_user_role', true), ''
    ) = ANY(ARRAY['admin', 'super_admin', 'service']);
END;
$$;

CREATE OR REPLACE FUNCTION msg_current_user_org_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT COALESCE(
        (SELECT array_agg(trim(x)::UUID)
         FROM unnest(string_to_array(NULLIF(current_setting('app.current_user_org_ids', true), ''), ',')) AS x
         WHERE trim(x) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
        ARRAY[]::UUID[]
    );
$$;

-- ============================================================================
-- GRANTS
-- ============================================================================
GRANT EXECUTE ON FUNCTION msg_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION msg_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION msg_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'agents', 'knowledge_sources', 'agent_knowledge_sources',
        'conversation_flows', 'conversations', 'messages',
        'ai_booking_sessions', 'ai_tool_calls', 'ai_fallback_rules',
        'ai_agent_metrics'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE IF EXISTS %I ENABLE ROW LEVEL SECURITY;', t);
        EXECUTE format('ALTER TABLE IF EXISTS %I FORCE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- ── AGENTS ────────────────────────────────────────────────────────────────────
CREATE POLICY agents_select ON agents FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY agents_insert ON agents FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY agents_update ON agents FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY agents_delete ON agents FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── KNOWLEDGE SOURCES ─────────────────────────────────────────────────────────
CREATE POLICY ks_select ON knowledge_sources FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY ks_insert ON knowledge_sources FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY ks_update ON knowledge_sources FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY ks_delete ON knowledge_sources FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── AGENT KNOWLEDGE SOURCES (no org_id, joined through agent or knowledge_source) ─
CREATE POLICY aks_select ON agent_knowledge_sources FOR SELECT USING (
    msg_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(msg_current_user_org_ids())
    )
    OR EXISTS (
        SELECT 1 FROM knowledge_sources ks
        WHERE ks.id = knowledge_source_id
        AND ks.organization_id = ANY(msg_current_user_org_ids())
    )
);
CREATE POLICY aks_insert ON agent_knowledge_sources FOR INSERT WITH CHECK (
    msg_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(msg_current_user_org_ids())
    )
);
CREATE POLICY aks_update ON agent_knowledge_sources FOR UPDATE USING (
    msg_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(msg_current_user_org_ids())
    )
);

-- ── CONVERSATION FLOWS ────────────────────────────────────────────────────────
CREATE POLICY flows_select ON conversation_flows FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY flows_insert ON conversation_flows FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY flows_update ON conversation_flows FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY flows_delete ON conversation_flows FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── CONVERSATIONS ─────────────────────────────────────────────────────────────
CREATE POLICY conv_select ON conversations FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY conv_insert ON conversations FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY conv_update ON conversations FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY conv_delete ON conversations FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── MESSAGES (has denormalized organization_id for RLS efficiency) ─────────────
CREATE POLICY msg_select ON messages FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY msg_insert ON messages FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY msg_update ON messages FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY msg_delete ON messages FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── AI BOOKING SESSIONS ───────────────────────────────────────────────────────
CREATE POLICY bs_select ON ai_booking_sessions FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY bs_insert ON ai_booking_sessions FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY bs_update ON ai_booking_sessions FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── AI TOOL CALLS ─────────────────────────────────────────────────────────────
CREATE POLICY tool_calls_select ON ai_tool_calls FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY tool_calls_insert ON ai_tool_calls FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── AI FALLBACK RULES ─────────────────────────────────────────────────────────
CREATE POLICY fallback_select ON ai_fallback_rules FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY fallback_insert ON ai_fallback_rules FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY fallback_update ON ai_fallback_rules FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY fallback_delete ON ai_fallback_rules FOR DELETE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

-- ── AI AGENT METRICS ──────────────────────────────────────────────────────────
CREATE POLICY agent_metrics_select ON ai_agent_metrics FOR SELECT USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY agent_metrics_insert ON ai_agent_metrics FOR INSERT WITH CHECK (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);
CREATE POLICY agent_metrics_update ON ai_agent_metrics FOR UPDATE USING (
    msg_is_privileged() OR organization_id = ANY(msg_current_user_org_ids())
);

ANALYZE;
