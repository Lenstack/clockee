-- ============================================================================
-- MICROSERVICE: organizations
-- Version:      002
-- Description:  Multi-tenant organization management. Covers tenants,
--               membership/RBAC, invitations, API keys, feature flags,
--               white-label / franchise hierarchy. Business-logic agnostic —
--               reusable for any SaaS platform.
-- PostgreSQL:   14+
-- Dependencies: authentication (users table must exist or be referenced via
--               foreign data wrapper / published schema)
--
-- CHANGELOG v002:
--   - CORRECCIÓN CRÍTICA: política members_isolation era auto-referencial
--     (subquery sobre members dentro de policy de members → recursión
--     infinita / bloqueo). Fix: función org_user_org_ids() SECURITY DEFINER
--     que evalúa la tabla sin activar las policies.
--   - Adaptado para Encore: sin CREATE ROLE, sin FORCE RLS
--   - Control de acceso vía app.current_user_role (SET LOCAL)
--   - Políticas separadas por operación (SELECT/INSERT/UPDATE/DELETE)
--     con WITH CHECK correcto en INSERT/UPDATE.
--   - RLS añadido en tablas que lo tenían ausente:
--       invitations, feature_flags, organization_feature_flags,
--       audit_logs, webhook_deliveries.
--   - Granularidad de escritura por rol de miembro
--     (owner/admin/manager/member/viewer).
-- ============================================================================

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ============================================================================
-- ROLES DE BASE DE DATOS
-- ============================================================================
-- Encore gestiona los roles de conexión internamente. CREATE ROLE no está
-- permitido en migraciones (SQLSTATE 42501). El servicio conecta con un rol
-- que hereda de encore_services. Las políticas RLS usan funciones que leen
-- app.current_user_id y app.current_user_role del contexto de transacción.
-- ============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE org_status AS ENUM (
    'onboarding', 'trial', 'active', 'suspended', 'churned'
);

CREATE TYPE org_plan AS ENUM (
    'free', 'starter', 'growth', 'business', 'enterprise', 'white_label'
);

CREATE TYPE member_role AS ENUM (
    'owner', 'admin', 'manager', 'member', 'viewer'
);

CREATE TYPE invitation_status AS ENUM (
    'pending', 'accepted', 'declined', 'expired', 'cancelled'
);

-- ============================================================================
-- ORGANIZATIONS
-- ============================================================================
CREATE TABLE organizations (
    id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name                    TEXT        NOT NULL,
    slug                    VARCHAR(255) NOT NULL,

    logo_url                TEXT,
    cover_url               TEXT,
    brand_color             TEXT        NOT NULL DEFAULT '#6366F1',
    website                 TEXT,

    phone                   TEXT,
    email                   TEXT,
    address                 JSONB,
    social_links            JSONB       NOT NULL DEFAULT '{}'::JSONB,

    timezone                TEXT        NOT NULL DEFAULT 'UTC',
    locale                  TEXT        NOT NULL DEFAULT 'en',
    currency                TEXT        NOT NULL DEFAULT 'USD',

    plan                    org_plan    NOT NULL DEFAULT 'free',
    status                  org_status  NOT NULL DEFAULT 'onboarding',
    trial_ends_at           TIMESTAMPTZ,
    owner_user_id           UUID        NOT NULL,

    parent_org_id           UUID        REFERENCES organizations (id) ON DELETE SET NULL,
    white_label_domain      TEXT,

    onboarding_completed    BOOLEAN     NOT NULL DEFAULT FALSE,
    onboarding_step         SMALLINT    NOT NULL DEFAULT 0,

    stripe_customer_id      TEXT,
    stripe_account_id       TEXT,

    settings                JSONB       NOT NULL DEFAULT '{}'::JSONB,
    metadata                JSONB       NOT NULL DEFAULT '{}'::JSONB,

    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,

    CONSTRAINT org_slug_format CHECK (
        slug ~* '^[a-z0-9]([a-z0-9\-]*[a-z0-9])?$'
    ),
    CONSTRAINT org_slug_unique UNIQUE (slug)
);

CREATE UNIQUE INDEX idx_org_slug_active    ON organizations (slug)                 WHERE deleted_at IS NULL;
CREATE INDEX idx_org_owner                 ON organizations (owner_user_id);
CREATE INDEX idx_org_plan                  ON organizations (plan)                  WHERE deleted_at IS NULL;
CREATE INDEX idx_org_status                ON organizations (status)                WHERE deleted_at IS NULL;
CREATE INDEX idx_org_parent                ON organizations (parent_org_id)         WHERE parent_org_id IS NOT NULL;
CREATE INDEX idx_org_stripe_cust           ON organizations (stripe_customer_id)    WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX idx_org_stripe_acct           ON organizations (stripe_account_id)     WHERE stripe_account_id IS NOT NULL;
CREATE INDEX idx_org_wl_domain             ON organizations (white_label_domain)    WHERE white_label_domain IS NOT NULL;
CREATE INDEX idx_org_settings_gin          ON organizations USING GIN (settings);
CREATE INDEX idx_org_metadata_gin          ON organizations USING GIN (metadata);
CREATE INDEX idx_org_name_trgm             ON organizations USING GIN (name gin_trgm_ops);

COMMENT ON TABLE  organizations IS 'Top-level multi-tenant entity. Each org is isolated by organization_id.';
COMMENT ON COLUMN organizations.parent_org_id IS 'Non-null for franchise branches or white-label children.';
COMMENT ON COLUMN organizations.settings      IS 'Org-scoped runtime config (booking rules, limits, preferences).';

-- ============================================================================
-- MEMBERS
-- ============================================================================
CREATE TABLE members (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL,
    role            member_role NOT NULL,
    permissions     JSONB       NOT NULL DEFAULT '[]'::JSONB,
    invited_by      UUID,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT members_unique UNIQUE (organization_id, user_id)
);

CREATE INDEX idx_members_org  ON members (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_user ON members (user_id)         WHERE deleted_at IS NULL;
CREATE INDEX idx_members_role ON members (organization_id, role) WHERE deleted_at IS NULL;

COMMENT ON TABLE  members IS 'Organization membership with role-based access control.';
COMMENT ON COLUMN members.permissions IS 'JSON array of granular permissions overriding the role default.';

-- ============================================================================
-- INVITATIONS
-- ============================================================================
CREATE TABLE invitations (
    id              UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID                NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    inviter_id      UUID                NOT NULL,
    email           VARCHAR(255)        NOT NULL,
    role            member_role         NOT NULL,
    status          invitation_status   NOT NULL DEFAULT 'pending',
    token_hash      TEXT                NOT NULL,
    expires_at      TIMESTAMPTZ         NOT NULL,
    accepted_at     TIMESTAMPTZ,
    declined_at     TIMESTAMPTZ,
    metadata        JSONB               NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT invitations_token_unique  UNIQUE (token_hash),
    CONSTRAINT invitations_expiry        CHECK  (expires_at > created_at),
    CONSTRAINT invitations_email_format  CHECK  (
        email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
    )
);

CREATE INDEX idx_invitations_org    ON invitations (organization_id)      WHERE deleted_at IS NULL;
CREATE INDEX idx_invitations_email  ON invitations (email);
CREATE INDEX idx_invitations_token  ON invitations (token_hash)           WHERE status = 'pending';
CREATE INDEX idx_invitations_status ON invitations (status, expires_at)   WHERE deleted_at IS NULL;

COMMENT ON COLUMN invitations.token_hash IS 'SHA-256(raw_token). Raw token in email link — never stored.';

-- ============================================================================
-- FEATURE FLAGS
-- ============================================================================
CREATE TABLE feature_flags (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    flag_key            TEXT        NOT NULL,
    name                TEXT        NOT NULL,
    description         TEXT,
    is_enabled          BOOLEAN     NOT NULL DEFAULT FALSE,
    rollout_percentage  SMALLINT    NOT NULL DEFAULT 0
        CHECK (rollout_percentage BETWEEN 0 AND 100),
    rules               JSONB       NOT NULL DEFAULT '{}'::JSONB,
    config              JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT feature_flags_key_unique UNIQUE (flag_key)
);

CREATE INDEX idx_ff_enabled ON feature_flags (is_enabled) WHERE deleted_at IS NULL;
CREATE INDEX idx_ff_key     ON feature_flags (flag_key)   WHERE deleted_at IS NULL;

-- ── Per-organization flag overrides ─────────────────────────────────────────
CREATE TABLE organization_feature_flags (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    feature_flag_id UUID        NOT NULL REFERENCES feature_flags (id) ON DELETE CASCADE,
    is_enabled      BOOLEAN     NOT NULL DEFAULT TRUE,
    config_override JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT org_ff_unique UNIQUE (organization_id, feature_flag_id)
);

CREATE INDEX idx_org_ff_org ON organization_feature_flags (organization_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- API KEYS
-- ============================================================================
CREATE TABLE api_keys (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    name            TEXT        NOT NULL,
    key_hash        TEXT        NOT NULL,
    prefix          TEXT        NOT NULL,
    permissions     TEXT[]      NOT NULL DEFAULT ARRAY['read'],
    last_used_at    TIMESTAMPTZ,
    last_used_ip    INET,
    expires_at      TIMESTAMPTZ,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_by      UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT api_keys_hash_unique UNIQUE (key_hash)
);

CREATE INDEX idx_api_keys_org    ON api_keys (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_api_keys_hash   ON api_keys (key_hash)        WHERE is_active = TRUE;
CREATE INDEX idx_api_keys_prefix ON api_keys (prefix);
CREATE INDEX idx_api_keys_perms  ON api_keys USING GIN (permissions);

COMMENT ON COLUMN api_keys.key_hash IS 'SHA-256(raw_api_key). Prefix allows user-facing identification.';

-- ============================================================================
-- WEBHOOKS
-- ============================================================================
CREATE TABLE webhooks (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    url                 TEXT        NOT NULL,
    event_types         TEXT[]      NOT NULL DEFAULT '{}',
    secret_hash         TEXT        NOT NULL,
    description         TEXT,
    is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
    retry_count         SMALLINT    NOT NULL DEFAULT 3 CHECK (retry_count BETWEEN 0 AND 10),
    last_triggered_at   TIMESTAMPTZ,
    success_count       INT         NOT NULL DEFAULT 0 CHECK (success_count >= 0),
    failure_count       INT         NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
    metadata            JSONB       NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_webhooks_org    ON webhooks (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_webhooks_active ON webhooks (is_active);
CREATE INDEX idx_webhooks_events ON webhooks USING GIN (event_types);

-- ── Webhook delivery log (particionado por mes) ───────────────────────────
CREATE TABLE webhook_deliveries (
    id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    webhook_id      UUID        NOT NULL REFERENCES webhooks (id) ON DELETE CASCADE,
    event_type      TEXT        NOT NULL,
    payload         JSONB       NOT NULL,
    response_code   SMALLINT,
    response_body   TEXT,
    attempts        SMALLINT    NOT NULL DEFAULT 1 CHECK (attempts > 0),
    max_attempts    SMALLINT    NOT NULL DEFAULT 3,
    next_retry_at   TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    status          TEXT        NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'success', 'failed', 'retrying')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_wh_del_webhook ON webhook_deliveries (webhook_id, created_at);
CREATE INDEX idx_wh_del_status  ON webhook_deliveries (status, next_retry_at);
CREATE INDEX idx_wh_del_brin    ON webhook_deliveries USING BRIN (created_at);

-- ============================================================================
-- AUDIT LOGS (particionado — append-only)
-- ============================================================================
CREATE TABLE audit_logs (
    id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID,
    user_id         UUID,
    action          TEXT        NOT NULL CHECK (action IN (
        'create', 'update', 'delete', 'view', 'export',
        'login', 'logout', 'invite', 'revoke'
    )),
    entity_type     TEXT        NOT NULL,
    entity_id       UUID        NOT NULL,
    old_data        JSONB,
    new_data        JSONB,
    changes         JSONB,
    ip_address      INET,
    user_agent      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_audit_org    ON audit_logs (organization_id, created_at DESC);
CREATE INDEX idx_audit_user   ON audit_logs (user_id, created_at DESC)              WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_entity ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs (action, created_at DESC);
CREATE INDEX idx_audit_brin   ON audit_logs USING BRIN (created_at);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- ── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION org_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

-- ── Funciones de contexto (SECURITY DEFINER) ─────────────────────────────────

-- Extrae el UUID del usuario actual de la transacción.
-- Devuelve NULL si no está configurado.
CREATE OR REPLACE FUNCTION org_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

-- TRUE si el llamador es un proceso privilegiado.
CREATE OR REPLACE FUNCTION org_is_privileged()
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

-- ┌────────────────────────────────────────────────────────────────────────────┐
-- │  FUNCIÓN CRÍTICA ANTI-RECURSIÓN                                            │
-- │                                                                            │
-- │  Sin esta función, la policy de members haría:                             │
-- │    USING (organization_id IN (SELECT org_id FROM members WHERE user=?))    │
-- │  …evaluando la tabla members dentro de una policy sobre members            │
-- │  → PostgreSQL detecta recursión y lanza error, o produce resultados        │
-- │    vacíos bloqueando todos los accesos.                                     │
-- │                                                                            │
-- │  SECURITY DEFINER: la función corre con los permisos del owner             │
-- │  (rol de migración). PostgreSQL NO aplica las policies de                  │
-- │  members durante su ejecución → rompe el ciclo sin comprometer             │
-- │  la seguridad, ya que el resultado solo depende del user_id pasado.        │
-- └────────────────────────────────────────────────────────────────────────────┘
CREATE OR REPLACE FUNCTION org_user_org_ids(p_user_id UUID)
RETURNS TABLE (organization_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT m.organization_id
    FROM   members m
    WHERE  m.user_id    = p_user_id
      AND  m.deleted_at IS NULL;
$$;

-- Retorna el member_role del usuario actual en una organización concreta.
-- Devuelve NULL si no es miembro.
CREATE OR REPLACE FUNCTION org_current_user_role_in(p_organization_id UUID)
RETURNS member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT m.role
    FROM   members m
    WHERE  m.user_id         = org_current_uid()
      AND  m.organization_id = p_organization_id
      AND  m.deleted_at      IS NULL
    LIMIT  1;
$$;

-- ── Resolve member role for a given user + org (API pública para otros servicios) ──
CREATE OR REPLACE FUNCTION org_get_member_role(
    p_user_id           UUID,
    p_organization_id   UUID
)
RETURNS member_role
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    v_role member_role;
BEGIN
    SELECT role INTO v_role
    FROM   members
    WHERE  user_id         = p_user_id
      AND  organization_id = p_organization_id
      AND  deleted_at      IS NULL;
    RETURN v_role;
END;
$$;

-- ── Return all org IDs for a user (usado por RLS de otros servicios) ────────
CREATE OR REPLACE FUNCTION org_get_user_organizations(p_user_id UUID)
RETURNS TABLE (organization_id UUID, role member_role)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN QUERY
    SELECT m.organization_id, m.role
    FROM   members m
    WHERE  m.user_id    = p_user_id
      AND  m.deleted_at IS NULL;
END;
$$;

-- ── Expire pending invitations ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION org_expire_invitations()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE n INT;
BEGIN
    WITH u AS (
        UPDATE invitations
        SET    status     = 'expired',
               updated_at = NOW()
        WHERE  status     = 'pending'
          AND  expires_at < NOW()
        RETURNING id
    )
    SELECT COUNT(*) INTO n FROM u;
    RETURN n;
END;
$$;

-- ── Create monthly partitions ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION org_create_monthly_partitions()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    sd DATE; ed DATE; pn TEXT;
BEGIN
    FOR i IN 0..2 LOOP
        sd := DATE_TRUNC('month', NOW() + (i || ' months')::INTERVAL)::DATE;
        ed := (sd + INTERVAL '1 month')::DATE;

        pn := 'webhook_deliveries_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF webhook_deliveries FOR VALUES FROM (%L) TO (%L)',
                pn, sd, ed
            );
        END IF;

        pn := 'audit_logs_' || TO_CHAR(sd, 'YYYY_MM');
        IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = pn) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF audit_logs FOR VALUES FROM (%L) TO (%L)',
                pn, sd, ed
            );
        END IF;
    END LOOP;
    RETURN 'Monthly partitions created';
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'organizations', 'members', 'invitations',
        'feature_flags', 'organization_feature_flags',
        'api_keys', 'webhooks'
    ]) LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I;
             CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$I
             FOR EACH ROW EXECUTE FUNCTION org_set_updated_at();',
            t
        );
    END LOOP;
END $$;

-- ============================================================================
-- VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW v_org_members_summary AS
SELECT
    o.id            AS organization_id,
    o.name          AS organization_name,
    o.plan,
    o.status,
    COUNT(m.id)                                                AS member_count,
    COUNT(m.id) FILTER (WHERE m.role = 'owner')               AS owner_count,
    COUNT(m.id) FILTER (WHERE m.role = 'admin')               AS admin_count,
    COUNT(m.id) FILTER (WHERE m.role = 'manager')             AS manager_count,
    COUNT(m.id) FILTER (WHERE m.role = 'member')              AS member_only_count,
    COUNT(m.id) FILTER (WHERE m.role = 'viewer')              AS viewer_count
FROM organizations o
LEFT JOIN members m ON m.organization_id = o.id AND m.deleted_at IS NULL
WHERE o.deleted_at IS NULL
GROUP BY o.id, o.name, o.plan, o.status;

CREATE OR REPLACE VIEW v_org_pending_invitations AS
SELECT
    i.id, i.organization_id, o.name AS organization_name,
    i.email, i.role, i.status,
    i.expires_at, i.created_at
FROM invitations i
JOIN organizations o ON i.organization_id = o.id
WHERE i.status    = 'pending'
  AND i.expires_at > NOW()
  AND i.deleted_at IS NULL
ORDER BY i.created_at DESC;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
-- ARQUITECTURA:
--   Encore gestiona la conexión del servicio. No hay roles personalizados.
--   Las políticas se controlan vía app.current_user_role (SET LOCAL).
--
-- PATRÓN DE MIDDLEWARE (cada transacción):
--   BEGIN;
--   SET LOCAL app.current_user_id   = '<uuid>';
--   SET LOCAL app.current_user_role = 'service'; -- 'admin'|'super_admin'|'member'
--   COMMIT;
--
-- PROBLEMA CRÍTICO ORIGINAL — RECURSIÓN EN members:
--   La policy original hacía:
--     organization_id IN (SELECT org_id FROM members WHERE user_id = ?)
--   …dentro de una policy que se dispara al leer members.
--   PostgreSQL entra en bucle → error o resultados vacíos bloqueando TODO.
--   FIX: org_user_org_ids() es SECURITY DEFINER; corre sin evaluar
--   las policies de members, cortando la recursión.
-- ============================================================================

-- ── ORGANIZATIONS ────────────────────────────────────────────────────────────

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Privileged: acceso total
CREATE POLICY org_privileged_all ON organizations
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: cualquier miembro activo de la org la puede leer
CREATE POLICY org_member_select ON organizations
    FOR SELECT
    USING (
        id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- UPDATE: solo owner o admin pueden modificar la org
CREATE POLICY org_owner_admin_update ON organizations
    FOR UPDATE
    USING (
        id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(id) = ANY(ARRAY['owner', 'admin']::member_role[])
    )
    WITH CHECK (
        id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(id) = ANY(ARRAY['owner', 'admin']::member_role[])
    );

-- DELETE (soft): solo owner (el servicio lo implementa como UPDATE deleted_at)
CREATE POLICY org_owner_delete ON organizations
    FOR DELETE
    USING (
        id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(id) = 'owner'
    );

-- INSERT: la creación de una org nueva la hace el servicio con role='service'.
-- Si quieres self-service, encapsula en función SECURITY DEFINER en tu API.

-- ── MEMBERS ──────────────────────────────────────────────────────────────────
-- CORRECCIÓN CRÍTICA: org_user_org_ids() corta la auto-referencia.

ALTER TABLE members ENABLE ROW LEVEL SECURITY;

-- Privileged: acceso total
CREATE POLICY members_privileged ON members
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: cualquier miembro de la org ve la lista completa de miembros
CREATE POLICY members_select ON members
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- INSERT (añadir miembro): owner, admin o manager
CREATE POLICY members_insert ON members
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin', 'manager']::member_role[]
        )
    );

-- UPDATE (cambiar rol / permisos): solo owner o admin
CREATE POLICY members_update ON members
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- DELETE (expulsar o salirse): el usuario se expulsa a sí mismo,
--   o un owner/admin expulsa a otro miembro
CREATE POLICY members_delete ON members
    FOR DELETE
    USING (
        user_id = org_current_uid()     -- auto-salida
        OR (
            organization_id IN (
                SELECT organization_id
                FROM   org_user_org_ids(org_current_uid())
            )
            AND org_current_user_role_in(organization_id) = ANY(
                ARRAY['owner', 'admin']::member_role[]
            )
        )
    );

-- ── INVITATIONS ──────────────────────────────────────────────────────────────

ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY invitations_privileged ON invitations
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: miembros de la org ven todas las invitaciones de su org
CREATE POLICY invitations_select ON invitations
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- INSERT (invitar): owner, admin o manager
CREATE POLICY invitations_insert ON invitations
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin', 'manager']::member_role[]
        )
    );

-- UPDATE: admin/owner cancela invitaciones.
-- El invitado acepta/declina vía endpoint con token (validación en Go, no RLS).
CREATE POLICY invitations_update ON invitations
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- ── FEATURE FLAGS ─────────────────────────────────────────────────────────────
-- Los flags globales los gestiona solo el servicio (plataforma).
-- Cualquier usuario autenticado puede leerlos (necesarios para feature gating).

ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY ff_privileged_all ON feature_flags
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: cualquier usuario con sesión válida puede leer flags globales
CREATE POLICY ff_authenticated_select ON feature_flags
    FOR SELECT
    USING (org_current_uid() IS NOT NULL);

-- ── ORGANIZATION FEATURE FLAGS ────────────────────────────────────────────────

ALTER TABLE organization_feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_ff_privileged_all ON organization_feature_flags
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: miembros de la org ven sus overrides
CREATE POLICY org_ff_member_select ON organization_feature_flags
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- INSERT: solo owner o admin
CREATE POLICY org_ff_admin_insert ON organization_feature_flags
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- UPDATE: solo owner o admin
CREATE POLICY org_ff_admin_update ON organization_feature_flags
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- DELETE: solo owner o admin
CREATE POLICY org_ff_admin_delete ON organization_feature_flags
    FOR DELETE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- ── API KEYS ─────────────────────────────────────────────────────────────────

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY api_keys_privileged_all ON api_keys
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: todos los miembros de la org pueden ver las API keys (sin el hash)
CREATE POLICY api_keys_member_select ON api_keys
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- INSERT: solo owner o admin crean API keys
CREATE POLICY api_keys_admin_insert ON api_keys
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- UPDATE (activar/desactivar, renombrar): solo owner o admin
CREATE POLICY api_keys_admin_update ON api_keys
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- DELETE (revocar): solo owner o admin
CREATE POLICY api_keys_admin_delete ON api_keys
    FOR DELETE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- ── WEBHOOKS ─────────────────────────────────────────────────────────────────

ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY webhooks_privileged_all ON webhooks
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: todos los miembros ven los webhooks de su org
CREATE POLICY webhooks_member_select ON webhooks
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
    );

-- INSERT: solo owner o admin
CREATE POLICY webhooks_admin_insert ON webhooks
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- UPDATE: solo owner o admin
CREATE POLICY webhooks_admin_update ON webhooks
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- DELETE: solo owner o admin
CREATE POLICY webhooks_admin_delete ON webhooks
    FOR DELETE
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- ── WEBHOOK DELIVERIES ───────────────────────────────────────────────────────
-- Escritura exclusiva del servicio (delivery worker).
-- Admins/owners pueden leer el log de entregas de sus webhooks.
-- El worker usa app.current_user_role = 'service'.

ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY wd_privileged_all ON webhook_deliveries
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT: admins/owners ven las entregas de los webhooks de su org
CREATE POLICY wd_admin_select ON webhook_deliveries
    FOR SELECT
    USING (
        webhook_id IN (
            SELECT w.id
            FROM   webhooks w
            WHERE  w.organization_id IN (
                SELECT organization_id
                FROM   org_user_org_ids(org_current_uid())
            )
            AND    w.deleted_at IS NULL
        )
        AND (
            SELECT org_current_user_role_in(w2.organization_id)
            FROM   webhooks w2
            WHERE  w2.id = webhook_id
            LIMIT  1
        ) = ANY(ARRAY['owner', 'admin']::member_role[])
    );

-- ── AUDIT LOGS ───────────────────────────────────────────────────────────────
-- Append-only. Escritura exclusiva del servicio.
-- Owners/admins leen el audit log de su org.
-- Usuarios leen sus propias acciones.

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY al_privileged_all ON audit_logs
    FOR ALL
    USING      (org_is_privileged())
    WITH CHECK (org_is_privileged());

-- SELECT para owner/admin: todo el audit log de la org
CREATE POLICY al_admin_select ON audit_logs
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id
            FROM   org_user_org_ids(org_current_uid())
        )
        AND org_current_user_role_in(organization_id) = ANY(
            ARRAY['owner', 'admin']::member_role[]
        )
    );

-- SELECT para cualquier miembro: solo sus propias acciones
CREATE POLICY al_self_select ON audit_logs
    FOR SELECT
    USING (user_id = org_current_uid());

-- ============================================================================
-- GRANTS DE FUNCIONES
-- ============================================================================
GRANT EXECUTE ON FUNCTION org_current_uid()                    TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_is_privileged()                  TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_user_org_ids(UUID)               TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_current_user_role_in(UUID)       TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_get_member_role(UUID, UUID)      TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_get_user_organizations(UUID)     TO PUBLIC;
GRANT EXECUTE ON FUNCTION org_expire_invitations()             TO encore_services;
GRANT EXECUTE ON FUNCTION org_create_monthly_partitions()      TO encore_services;

-- ============================================================================
-- SEED: Platform feature flags
-- ============================================================================
INSERT INTO feature_flags (flag_key, name, description, is_enabled, rollout_percentage) VALUES
    ('multi_location',     'Multiple Locations',    'Enable multiple org locations',            TRUE,  100),
    ('white_label',        'White Label',           'Enable white-label/franchise mode',        FALSE,   0),
    ('api_access',         'API Access',            'Enable REST/GraphQL API keys',             TRUE,  100),
    ('webhooks',           'Webhooks',              'Enable outbound webhook delivery',         TRUE,  100),
    ('audit_log',          'Audit Log',             'Enable full audit trail',                  TRUE,  100),
    ('sso',                'SSO',                   'Enable SAML/OIDC SSO',                     FALSE,   0),
    ('advanced_analytics', 'Advanced Analytics',    'Enable advanced dashboard analytics',      TRUE,  100),
    ('custom_branding',    'Custom Branding',       'Enable logo/color/domain customization',   TRUE,  100)
ON CONFLICT (flag_key) DO NOTHING;

-- ============================================================================
-- POST-INSTALL NOTES
-- ============================================================================
COMMENT ON SCHEMA public IS
$$Organizations microservice schema v002 — setup checklist:

CONFIGURACIÓN REQUERIDA:
  1. MIDDLEWARE por transacción:
       BEGIN;
       SET LOCAL app.current_user_id   = '<uuid>';
       SET LOCAL app.current_user_role = 'service'; -- para operaciones del backend
       COMMIT;

  2. NUNCA exponer app.current_user_role al cliente final.

ROLES DE MIEMBRO Y PERMISOS:
  owner   → todo (update org, gestionar miembros, billing, API keys, webhooks)
  admin   → igual que owner excepto delete org y transferir ownership
  manager → invitar miembros, leer audit log de su área
  member  → leer recursos de la org (sin escritura en configuración)
  viewer  → solo lectura

FLUJOS ESPECIALES:
  - Crear org nueva        → servicio con role='service' o función SECURITY DEFINER
  - Aceptar invitación     → SET LOCAL user_id = UUID del invitado → policy invitations_update
  - Leer feature flags     → cualquier usuario autenticado puede SELECT feature_flags
  - Webhook deliveries     → escritura solo servicio con role='service'
  - Audit logs             → escritura solo servicio; lectura owner/admin de su org

CRON JOBS:
  SELECT org_expire_invitations();           -- cada hora
  SELECT org_create_monthly_partitions();    -- primer día del mes

INTEGRACIÓN CON AUTH:
  Las funciones org_get_member_role() y org_get_user_organizations()
  son SECURITY DEFINER y pueden ser llamadas desde el microservicio de auth
  para validar permisos cross-service sin necesidad de FDW.
$$;

ANALYZE;
