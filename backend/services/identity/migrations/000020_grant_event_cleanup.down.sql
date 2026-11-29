SET ROLE aether_identity_owner;

REVOKE DELETE ON TABLE app.outbox_events FROM aether_identity_app;

RESET ROLE;
