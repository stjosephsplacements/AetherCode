SET ROLE aether_submission_owner;

-- The cleanups delete published outbox rows and processed inbox rows once they pass the stream's
-- retention, but 000005 granted neither role DELETE, so every cleanup failed and both tables only grew.
GRANT DELETE ON TABLE app.outbox_events TO aether_submission_app;
GRANT DELETE ON TABLE app.inbox_messages TO aether_submission_projection_worker;

RESET ROLE;
