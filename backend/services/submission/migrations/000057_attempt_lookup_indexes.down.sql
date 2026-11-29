SET ROLE aether_submission_owner;

DROP INDEX submission.evaluation_requests_attempt_idx;
DROP INDEX submission.attempts_assignment_idx;

RESET ROLE;
