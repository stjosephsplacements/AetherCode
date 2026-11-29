SET ROLE aether_analytics_owner;

-- 000009 narrowed the application role to named columns; 000012 added these without granting them, so every
-- export read, whose policy tests deleted_at, was refused.
GRANT SELECT (deleted_at, deleted_by, deletion_reason)
ON TABLE analytics.report_exports TO aether_analytics_app;

RESET ROLE;
