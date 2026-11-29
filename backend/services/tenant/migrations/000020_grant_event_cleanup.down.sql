SET ROLE aether_tenant_owner;

REVOKE DELETE ON TABLE app.outbox_events FROM aether_tenant_app;

RESET ROLE;
