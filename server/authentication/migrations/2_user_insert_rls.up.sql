-- ============================================================================
-- FIX: Allow INSERT into users without authenticated session
--
-- The original RLS policy (users_own_row) requires either:
--   - current_user_role IN ('admin', 'super_admin')
--   - current_user_id IS DISTINCT FROM ''
--
-- But during registration / magic-link signup / OAuth login, no user context
-- exists yet. This INSERT-only policy allows creating new users.
-- ============================================================================

CREATE POLICY users_insert ON users
    FOR INSERT
    WITH CHECK (true);
