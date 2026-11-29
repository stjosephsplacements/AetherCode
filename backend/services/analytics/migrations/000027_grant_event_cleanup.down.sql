SET ROLE aether_analytics_owner;

REVOKE DELETE ON TABLE app.inbox_messages FROM aether_analytics_projection_worker;

RESET ROLE;
