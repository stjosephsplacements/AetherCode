SET ROLE aether_tenant_owner;

-- The publisher deletes published outbox rows once they pass the stream's retention, but this
-- service's role was never granted DELETE, so every cleanup failed and the table only grew.
GRANT DELETE ON TABLE app.outbox_events TO aether_tenant_app;

RESET ROLE;
