SET ROLE aether_analytics_owner;

-- The projection consumer deletes processed inbox rows once they pass the stream's retention, but
-- 000005 never granted its role DELETE, so every cleanup failed and the table only grew.
GRANT DELETE ON TABLE app.inbox_messages TO aether_analytics_projection_worker;

RESET ROLE;
