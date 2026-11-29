-- ADR-0104: the platform statistics worker finds the students whose coding profiles it refreshes. 000058 and
-- 000059 grant only when the role already exists, so a database migrated before the role was created has none of
-- them, and users.students hides every row from the worker: it needs a policy of its own.
SET ROLE aether_user_owner;

DO $grant$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aether_user_platform_stats_worker') THEN
        GRANT USAGE ON SCHEMA users TO aether_user_platform_stats_worker;
        GRANT SELECT, INSERT, UPDATE, DELETE ON users.platform_stats TO aether_user_platform_stats_worker;
        GRANT SELECT, INSERT, UPDATE, DELETE ON users.platform_stats_sync_requests TO aether_user_platform_stats_worker;
        GRANT EXECUTE ON FUNCTION users.platform_stats_upsert_link(uuid, uuid, text, text) TO aether_user_platform_stats_worker;
        GRANT EXECUTE ON FUNCTION users.platform_stats_claim_refresh(integer) TO aether_user_platform_stats_worker;
        GRANT EXECUTE ON FUNCTION users.platform_stats_save(uuid, text, jsonb, text, text) TO aether_user_platform_stats_worker;
        -- It needs to match a profile link to a student, not to read the student record.
        REVOKE SELECT ON users.students FROM aether_user_platform_stats_worker;
        GRANT SELECT (id, tenant_id, principal_id, deleted_at) ON users.students TO aether_user_platform_stats_worker;
        CREATE POLICY students_platform_stats_worker ON users.students
            FOR SELECT TO aether_user_platform_stats_worker
            USING (deleted_at IS NULL);
    END IF;
END
$grant$;

RESET ROLE;
