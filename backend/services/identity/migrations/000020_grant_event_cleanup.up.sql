SET ROLE aether_identity_owner;

-- The publisher deletes published outbox rows once they pass the stream's retention, but this
-- service's role was never granted DELETE, so every cleanup failed and the table only grew.
GRANT DELETE ON TABLE app.outbox_events TO aether_identity_app;

RESET ROLE;
