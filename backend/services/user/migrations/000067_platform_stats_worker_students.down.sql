SET ROLE aether_user_owner;

DO $revoke$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aether_user_platform_stats_worker') THEN
        DROP POLICY IF EXISTS students_platform_stats_worker ON users.students;
        REVOKE SELECT (id, tenant_id, principal_id, deleted_at) ON users.students FROM aether_user_platform_stats_worker;
        GRANT SELECT ON users.students TO aether_user_platform_stats_worker;
    END IF;
END
$revoke$;

RESET ROLE;
