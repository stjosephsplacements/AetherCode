SET ROLE aether_submission_owner;

-- A candidate's screen asks for one attempt's submissions every few seconds, and grading asks whether any request of
-- an attempt is still open. Nothing indexed evaluation requests by attempt, so each of those read every request ever
-- made.
CREATE INDEX evaluation_requests_attempt_idx
    ON submission.evaluation_requests (tenant_id, attempt_id, queued_at DESC, id DESC);

-- Starting an exam counts the candidate's attempts at that assignment. The existing index only covers rows with a
-- start idempotency key, which that count does not ask for, so it read every attempt.
CREATE INDEX attempts_assignment_idx
    ON submission.attempts (tenant_id, candidate_assignment_id);

RESET ROLE;
