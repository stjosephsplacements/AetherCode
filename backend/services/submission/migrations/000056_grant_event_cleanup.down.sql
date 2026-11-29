SET ROLE aether_submission_owner;

REVOKE DELETE ON TABLE app.outbox_events FROM aether_submission_app;
REVOKE DELETE ON TABLE app.inbox_messages FROM aether_submission_projection_worker;

RESET ROLE;
