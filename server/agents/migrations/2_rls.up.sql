-- ============================================================================
-- MICROSERVICE: agents
-- Version:      002
-- Description:  Row-Level Security for all agent management tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_*.
-- PostgreSQL:   14+
-- Dependencies: run after migration 001
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION agents_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

CREATE OR REPLACE FUNCTION agents_is_privileged()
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

CREATE OR REPLACE FUNCTION agents_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION agents_current_uid()          TO PUBLIC;
GRANT EXECUTE ON FUNCTION agents_is_privileged()        TO PUBLIC;
GRANT EXECUTE ON FUNCTION agents_current_user_org_ids() TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'agents', 'agent_versions', 'knowledge_sources',
        'agent_knowledge_sources', 'conversation_flows',
        'agent_response_templates', 'agent_fallback_rules',
        'agent_training_data', 'agent_performance_metrics',
        'agent_channel_routing'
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
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY agents_insert ON agents FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY agents_update ON agents FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY agents_delete ON agents FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT VERSIONS (no org_id, joined through agents) ─────────────────────────
CREATE POLICY av_select ON agent_versions FOR SELECT USING (
    agents_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(agents_current_user_org_ids())
    )
);
CREATE POLICY av_insert ON agent_versions FOR INSERT WITH CHECK (
    agents_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(agents_current_user_org_ids())
    )
);

-- ── KNOWLEDGE SOURCES ─────────────────────────────────────────────────────────
CREATE POLICY ks_select ON knowledge_sources FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY ks_insert ON knowledge_sources FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY ks_update ON knowledge_sources FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY ks_delete ON knowledge_sources FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT KNOWLEDGE SOURCES (no org_id, joined through agent or knowledge_source) ─
CREATE POLICY aks_select ON agent_knowledge_sources FOR SELECT USING (
    agents_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(agents_current_user_org_ids())
    )
    OR EXISTS (
        SELECT 1 FROM knowledge_sources ks
        WHERE ks.id = knowledge_source_id
        AND ks.organization_id = ANY(agents_current_user_org_ids())
    )
);
CREATE POLICY aks_insert ON agent_knowledge_sources FOR INSERT WITH CHECK (
    agents_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(agents_current_user_org_ids())
    )
);
CREATE POLICY aks_update ON agent_knowledge_sources FOR UPDATE USING (
    agents_is_privileged()
    OR EXISTS (
        SELECT 1 FROM agents a
        WHERE a.id = agent_id
        AND a.organization_id = ANY(agents_current_user_org_ids())
    )
);

-- ── CONVERSATION FLOWS ────────────────────────────────────────────────────────
CREATE POLICY flows_select ON conversation_flows FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY flows_insert ON conversation_flows FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY flows_update ON conversation_flows FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY flows_delete ON conversation_flows FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT RESPONSE TEMPLATES ──────────────────────────────────────────────────
CREATE POLICY art_select ON agent_response_templates FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY art_insert ON agent_response_templates FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY art_update ON agent_response_templates FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY art_delete ON agent_response_templates FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT FALLBACK RULES ──────────────────────────────────────────────────────
CREATE POLICY afr_select ON agent_fallback_rules FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY afr_insert ON agent_fallback_rules FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY afr_update ON agent_fallback_rules FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY afr_delete ON agent_fallback_rules FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT TRAINING DATA ───────────────────────────────────────────────────────
CREATE POLICY atd_select ON agent_training_data FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY atd_insert ON agent_training_data FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY atd_update ON agent_training_data FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY atd_delete ON agent_training_data FOR DELETE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT PERFORMANCE METRICS ─────────────────────────────────────────────────
CREATE POLICY apm_select ON agent_performance_metrics FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY apm_insert ON agent_performance_metrics FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY apm_update ON agent_performance_metrics FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

-- ── AGENT CHANNEL ROUTING ─────────────────────────────────────────────────────
CREATE POLICY acr_select ON agent_channel_routing FOR SELECT USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY acr_insert ON agent_channel_routing FOR INSERT WITH CHECK (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);
CREATE POLICY acr_update ON agent_channel_routing FOR UPDATE USING (
    agents_is_privileged() OR organization_id = ANY(agents_current_user_org_ids())
);

ANALYZE;
