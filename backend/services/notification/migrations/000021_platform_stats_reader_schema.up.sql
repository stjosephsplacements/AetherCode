-- ADR-0104: 000020 lets the statistics reader execute notification.worker_profile_links but not reach the schema
-- that holds it, so every call was refused.
SET ROLE aether_notification_owner;

DO $grant$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aether_notification_platform_stats_reader') THEN
        GRANT USAGE ON SCHEMA notification TO aether_notification_platform_stats_reader;
        GRANT EXECUTE ON FUNCTION notification.worker_profile_links(uuid) TO aether_notification_platform_stats_reader;
    END IF;
END
$grant$;

RESET ROLE;
