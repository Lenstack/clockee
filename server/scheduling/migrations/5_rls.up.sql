-- ============================================================================
-- MICROSERVICE: scheduling
-- Version:      005
-- Description:  Row-Level Security for all scheduling tables.
--               Multi-tenant isolation by organization_id.
--               Requires Go middleware to SET app.current_user_* before
--               each database transaction.
-- PostgreSQL:   14+
-- Dependencies: run after all prior scheduling migrations (001-004)
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Current authenticated user UUID from session context
CREATE OR REPLACE FUNCTION sched_current_uid()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$;

-- TRUE if caller is a privileged process (service, admin, super_admin)
CREATE OR REPLACE FUNCTION sched_is_privileged()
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

-- Organization IDs that the current user belongs to (set by Go middleware)
CREATE OR REPLACE FUNCTION sched_current_user_org_ids()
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
GRANT EXECUTE ON FUNCTION sched_current_uid()             TO PUBLIC;
GRANT EXECUTE ON FUNCTION sched_is_privileged()           TO PUBLIC;
GRANT EXECUTE ON FUNCTION sched_current_user_org_ids()    TO PUBLIC;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'locations', 'service_categories', 'services', 'resources',
        'staff', 'staff_locations', 'service_staff', 'service_locations',
        'service_resources', 'staff_pools', 'staff_pool_members',
        'staff_assignment_state', 'availabilities', 'availability_exceptions',
        'booking_pages', 'booking_page_services', 'booking_page_staff',
        'appointments', 'appointment_resources', 'appointment_history',
        'group_appointments', 'appointment_attendees', 'recurring_patterns',
        'waitlist_entries', 'queue_entries', 'business_rules',
        'forms', 'form_assignments', 'form_submissions',
        'meeting_polls', 'meeting_poll_options', 'meeting_poll_participants',
        'meeting_poll_votes', 'promo_codes', 'reviews', 'service_business_rules'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- ============================================================================
-- RLS POLICIES
-- Each table gets 4 policies: SELECT, INSERT, UPDATE, DELETE
-- Pattern: privileged bypass OR org-scoped access
-- ============================================================================

-- ── LOCATIONS ────────────────────────────────────────────────────────────────
CREATE POLICY locations_select ON locations FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY locations_insert ON locations FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY locations_update ON locations FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY locations_delete ON locations FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── SERVICE CATEGORIES ──────────────────────────────────────────────────────
CREATE POLICY svc_cat_select ON service_categories FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY svc_cat_insert ON service_categories FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY svc_cat_update ON service_categories FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY svc_cat_delete ON service_categories FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── SERVICES ─────────────────────────────────────────────────────────────────
CREATE POLICY services_select ON services FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY services_insert ON services FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY services_update ON services FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY services_delete ON services FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── RESOURCES ────────────────────────────────────────────────────────────────
CREATE POLICY resources_select ON resources FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY resources_insert ON resources FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY resources_update ON resources FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY resources_delete ON resources FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── STAFF ────────────────────────────────────────────────────────────────────
CREATE POLICY staff_select ON staff FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY staff_insert ON staff FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY staff_update ON staff FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY staff_delete ON staff FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── STAFF_LOCATIONS (no organization_id, joined through staff) ───────────────
-- Allow through staff's org; service/privileged bypass
CREATE POLICY staff_locations_select ON staff_locations FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY staff_locations_insert ON staff_locations FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY staff_locations_delete ON staff_locations FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── SERVICE_STAFF (no organization_id, joined through service) ───────────────
CREATE POLICY svc_staff_select ON service_staff FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_staff_insert ON service_staff FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_staff_update ON service_staff FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_staff_delete ON service_staff FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── SERVICE_LOCATIONS (no organization_id, joined through service) ───────────
CREATE POLICY svc_locations_select ON service_locations FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_locations_insert ON service_locations FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_locations_delete ON service_locations FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── SERVICE_RESOURCES (no organization_id, joined through service) ───────────
CREATE POLICY svc_resources_select ON service_resources FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_resources_insert ON service_resources FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY svc_resources_delete ON service_resources FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── STAFF POOLS ──────────────────────────────────────────────────────────────
CREATE POLICY pools_select ON staff_pools FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY pools_insert ON staff_pools FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY pools_update ON staff_pools FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY pools_delete ON staff_pools FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── STAFF POOL MEMBERS (no organization_id, joined through pool) ─────────────
CREATE POLICY spm_select ON staff_pool_members FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY spm_insert ON staff_pool_members FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY spm_update ON staff_pool_members FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY spm_delete ON staff_pool_members FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── STAFF ASSIGNMENT STATE (no organization_id, joined through pool) ─────────
CREATE POLICY sas_select ON staff_assignment_state FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY sas_update ON staff_assignment_state FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff_pools sp
        WHERE sp.id = pool_id
        AND sp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── AVAILABILITIES (no organization_id, joined through staff) ─────────────────
CREATE POLICY avail_select ON availabilities FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_insert ON availabilities FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_update ON availabilities FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_delete ON availabilities FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── AVAILABILITY EXCEPTIONS (no organization_id, joined through staff) ────────
CREATE POLICY avail_exc_select ON availability_exceptions FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_exc_insert ON availability_exceptions FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_exc_update ON availability_exceptions FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY avail_exc_delete ON availability_exceptions FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM staff s
        WHERE s.id = staff_id
        AND s.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── BOOKING PAGES ────────────────────────────────────────────────────────────
CREATE POLICY bp_select ON booking_pages FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bp_insert ON booking_pages FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bp_update ON booking_pages FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bp_delete ON booking_pages FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── BOOKING PAGE SERVICES (no organization_id, joined through booking_page) ──
CREATE POLICY bps_select ON booking_page_services FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY bps_insert ON booking_page_services FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY bps_delete ON booking_page_services FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── BOOKING PAGE STAFF (no organization_id, joined through booking_page) ─────
CREATE POLICY bpst_select ON booking_page_staff FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY bpst_insert ON booking_page_staff FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY bpst_delete ON booking_page_staff FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM booking_pages bp
        WHERE bp.id = booking_page_id
        AND bp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── APPOINTMENTS ─────────────────────────────────────────────────────────────
CREATE POLICY appt_select ON appointments FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY appt_insert ON appointments FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY appt_update ON appointments FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY appt_delete ON appointments FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── APPOINTMENT RESOURCES ────────────────────────────────────────────────────
CREATE POLICY appt_res_select ON appointment_resources FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY appt_res_insert ON appointment_resources FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY appt_res_delete ON appointment_resources FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── APPOINTMENT HISTORY ──────────────────────────────────────────────────────
CREATE POLICY appt_hist_select ON appointment_history FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
-- History is append-only; service inserts via triggers
CREATE POLICY appt_hist_insert ON appointment_history FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── GROUP APPOINTMENTS ───────────────────────────────────────────────────────
CREATE POLICY group_appt_select ON group_appointments FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY group_appt_insert ON group_appointments FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY group_appt_update ON group_appointments FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY group_appt_delete ON group_appointments FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── APPOINTMENT ATTENDEES (no organization_id, joined through appointment) ────
CREATE POLICY attendees_select ON appointment_attendees FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY attendees_insert ON appointment_attendees FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY attendees_update ON appointment_attendees FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY attendees_delete ON appointment_attendees FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── RECURRING PATTERNS (no organization_id, joined through appointment) ───────
CREATE POLICY recur_select ON recurring_patterns FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY recur_insert ON recurring_patterns FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY recur_update ON recurring_patterns FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY recur_delete ON recurring_patterns FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.id = appointment_id
        AND a.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── WAITLIST ENTRIES ─────────────────────────────────────────────────────────
CREATE POLICY wl_select ON waitlist_entries FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY wl_insert ON waitlist_entries FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY wl_update ON waitlist_entries FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY wl_delete ON waitlist_entries FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── QUEUE ENTRIES ────────────────────────────────────────────────────────────
CREATE POLICY queue_select ON queue_entries FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY queue_insert ON queue_entries FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY queue_update ON queue_entries FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY queue_delete ON queue_entries FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── BUSINESS RULES ───────────────────────────────────────────────────────────
CREATE POLICY bizrules_select ON business_rules FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bizrules_insert ON business_rules FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bizrules_update ON business_rules FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY bizrules_delete ON business_rules FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── FORMS ────────────────────────────────────────────────────────────────────
CREATE POLICY forms_select ON forms FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY forms_insert ON forms FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY forms_update ON forms FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY forms_delete ON forms FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── FORM ASSIGNMENTS ─────────────────────────────────────────────────────────
CREATE POLICY form_assign_select ON form_assignments FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY form_assign_insert ON form_assignments FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY form_assign_update ON form_assignments FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY form_assign_delete ON form_assignments FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── FORM SUBMISSIONS ─────────────────────────────────────────────────────────
CREATE POLICY form_sub_select ON form_submissions FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY form_sub_insert ON form_submissions FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY form_sub_update ON form_submissions FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── MEETING POLLS ────────────────────────────────────────────────────────────
CREATE POLICY mp_select ON meeting_polls FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY mp_insert ON meeting_polls FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY mp_update ON meeting_polls FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY mp_delete ON meeting_polls FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── MEETING POLL OPTIONS (no organization_id, joined through poll) ───────────
CREATE POLICY mpo_select ON meeting_poll_options FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpo_insert ON meeting_poll_options FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpo_update ON meeting_poll_options FOR UPDATE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpo_delete ON meeting_poll_options FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── MEETING POLL PARTICIPANTS (no organization_id, joined through poll) ──────
CREATE POLICY mpp_select ON meeting_poll_participants FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpp_insert ON meeting_poll_participants FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpp_delete ON meeting_poll_participants FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── MEETING POLL VOTES (no organization_id, joined through poll) ─────────────
CREATE POLICY mpv_select ON meeting_poll_votes FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpv_insert ON meeting_poll_votes FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY mpv_delete ON meeting_poll_votes FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM meeting_polls mp
        WHERE mp.id = poll_id
        AND mp.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ── PROMO CODES ──────────────────────────────────────────────────────────────
CREATE POLICY promo_select ON promo_codes FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY promo_insert ON promo_codes FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY promo_update ON promo_codes FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY promo_delete ON promo_codes FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── REVIEWS ──────────────────────────────────────────────────────────────────
CREATE POLICY reviews_select ON reviews FOR SELECT USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY reviews_insert ON reviews FOR INSERT WITH CHECK (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY reviews_update ON reviews FOR UPDATE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);
CREATE POLICY reviews_delete ON reviews FOR DELETE USING (
    sched_is_privileged() OR organization_id = ANY(sched_current_user_org_ids())
);

-- ── SERVICE BUSINESS RULES (no organization_id, joined through service) ──────
CREATE POLICY sbr_select ON service_business_rules FOR SELECT USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY sbr_insert ON service_business_rules FOR INSERT WITH CHECK (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);
CREATE POLICY sbr_delete ON service_business_rules FOR DELETE USING (
    sched_is_privileged()
    OR EXISTS (
        SELECT 1 FROM services svc
        WHERE svc.id = service_id
        AND svc.organization_id = ANY(sched_current_user_org_ids())
    )
);

-- ============================================================================
-- STATISTICS
-- ============================================================================
ANALYZE;
