SET ROLE aether_analytics_owner;

REVOKE SELECT (deleted_at, deleted_by, deletion_reason)
ON TABLE analytics.report_exports FROM aether_analytics_app;

RESET ROLE;
