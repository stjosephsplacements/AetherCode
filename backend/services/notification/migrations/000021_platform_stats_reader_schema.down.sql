SET ROLE aether_notification_owner;

DO $revoke$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aether_notification_platform_stats_reader') THEN
        REVOKE USAGE ON SCHEMA notification FROM aether_notification_platform_stats_reader;
    END IF;
END
$revoke$;

RESET ROLE;
