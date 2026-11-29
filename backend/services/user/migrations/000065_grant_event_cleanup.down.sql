SET ROLE aether_user_owner;

REVOKE DELETE ON TABLE app.outbox_events FROM aether_user_app;

RESET ROLE;
