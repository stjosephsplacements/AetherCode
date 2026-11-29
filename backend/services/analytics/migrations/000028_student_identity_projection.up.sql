SET ROLE aether_analytics_owner;

-- Memberships name the student record (users.students.id). Assignments and attempts name the account
-- (principal id). The rebuilds joined one to the other, so batch progress and placement rollups stayed empty.
CREATE TABLE analytics.student_identity_projections (
    tenant_id uuid NOT NULL,
    student_id uuid NOT NULL,
    principal_id uuid NOT NULL,
    -- Null until the enrollment is seen; a membership snapshot does not carry it.
    college_department_id uuid,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_id, student_id)
);
CREATE INDEX student_identity_projections_principal_idx
    ON analytics.student_identity_projections (tenant_id, principal_id);

ALTER TABLE analytics.student_identity_projections ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics.student_identity_projections FORCE ROW LEVEL SECURITY;
CREATE POLICY analytics_student_identity_projection_worker
    ON analytics.student_identity_projections
    FOR ALL TO aether_analytics_projection_worker USING (true) WITH CHECK (true);
CREATE POLICY analytics_student_identity_owner_maintenance
    ON analytics.student_identity_projections
    FOR ALL TO aether_analytics_owner USING (true) WITH CHECK (true);
REVOKE ALL ON TABLE analytics.student_identity_projections FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON TABLE analytics.student_identity_projections TO aether_analytics_projection_worker;

-- Both ids are already in the retained enrollment and membership facts.
INSERT INTO analytics.student_identity_projections (tenant_id, student_id, principal_id, college_department_id)
SELECT fact.tenant_id, (fact.payload->>'student_id')::uuid,
       (array_agg((fact.payload->>'principal_id')::uuid ORDER BY fact.occurred_at DESC))[1],
       (array_agg((fact.payload->>'college_department_id')::uuid ORDER BY fact.occurred_at DESC)
            FILTER (WHERE fact.payload->>'college_department_id' IS NOT NULL))[1]
FROM analytics.event_facts AS fact
WHERE fact.event_type IN ('user.student.enrolled.v1', 'user.student_batch_affiliation.snapshot.v1')
  AND fact.payload->>'student_id' IS NOT NULL
  AND fact.payload->>'principal_id' IS NOT NULL
GROUP BY fact.tenant_id, (fact.payload->>'student_id')::uuid;

-- 000017 and 000019 matched only a batch scope, so department staff, whose capability names their department,
-- read no batch progress at all. A batch is theirs when every member's college department is theirs; a member
-- with an unknown department keeps it hidden.
CREATE FUNCTION analytics.current_context_covers_batch(p_tenant_id uuid, p_batch_id uuid)
RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, analytics, authz AS $covers$
    SELECT authz.current_context_covers_node(p_batch_id) OR COALESCE((
        SELECT bool_and(COALESCE(authz.current_context_covers_node(identity.college_department_id), false))
        FROM analytics.student_batch_affiliation_projections AS affiliation
        LEFT JOIN analytics.student_identity_projections AS identity
          ON identity.tenant_id = affiliation.tenant_id
         AND identity.student_id = affiliation.student_id
        WHERE affiliation.tenant_id = p_tenant_id
          AND affiliation.batch_id = p_batch_id
          AND affiliation.lifecycle_state = 'active'
    ), false)
$covers$;
REVOKE ALL ON FUNCTION analytics.current_context_covers_batch(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION analytics.current_context_covers_batch(uuid, uuid) TO aether_analytics_app;

ALTER POLICY analytics_batch_progress_rollups_app_read ON analytics.batch_progress_rollups
    USING (
        authz.current_context_allows_read(tenant_id, 'analytics.read', 'analytics.write', 'analytics.batch_progress_rollups')
        AND analytics.current_context_covers_batch(tenant_id, batch_id)
    );
ALTER POLICY analytics_batch_progress_dept_rollups_signed_read ON analytics.batch_progress_department_rollups
    USING (
        authz.current_context_allows_read(tenant_id, 'analytics.read', 'analytics.write', 'analytics.batch_progress_department_rollups')
        AND (authz.current_context_covers_node(batch_id) OR authz.current_context_covers_node(department_id))
    );

CREATE OR REPLACE FUNCTION analytics.rebuild_batch_progress(p_tenant_id uuid, p_batch_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, analytics AS $function$
BEGIN
    IF p_tenant_id IS NULL OR p_batch_id IS NULL THEN
        RAISE EXCEPTION 'tenant and batch identifiers are required';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext(p_tenant_id::text), hashtext(p_batch_id::text));

    DELETE FROM analytics.batch_progress_rollups AS rollup
    WHERE rollup.tenant_id = p_tenant_id
      AND rollup.batch_id = p_batch_id
      AND NOT EXISTS (
          SELECT 1
          FROM analytics.student_batch_affiliation_projections AS affiliation
          JOIN analytics.student_identity_projections AS identity
            ON identity.tenant_id = affiliation.tenant_id
           AND identity.student_id = affiliation.student_id
          JOIN analytics.candidate_assignment_projections AS assignment
            ON assignment.tenant_id = affiliation.tenant_id
           AND assignment.candidate_id = identity.principal_id
          WHERE affiliation.tenant_id = p_tenant_id
            AND affiliation.batch_id = p_batch_id
            AND affiliation.lifecycle_state = 'active'
            AND assignment.lifecycle_state = 'active'
            AND assignment.exam_version_id = rollup.exam_version_id
      );

    WITH active_assignments AS (
        SELECT identity.principal_id AS student_id, assignment.candidate_assignment_id,
               assignment.exam_id, assignment.exam_version_id, affiliation.source_revision
        FROM analytics.student_batch_affiliation_projections AS affiliation
        JOIN analytics.student_identity_projections AS identity
          ON identity.tenant_id = affiliation.tenant_id
         AND identity.student_id = affiliation.student_id
        JOIN analytics.candidate_assignment_projections AS assignment
          ON assignment.tenant_id = affiliation.tenant_id
         AND assignment.candidate_id = identity.principal_id
        WHERE affiliation.tenant_id = p_tenant_id
          AND affiliation.batch_id = p_batch_id
          AND affiliation.lifecycle_state = 'active'
          AND assignment.lifecycle_state = 'active'
    ), assigned_students AS (
        SELECT student_id, exam_version_id, max(source_revision) AS source_revision
        FROM active_assignments
        GROUP BY student_id, exam_version_id
    ), latest_completed_attempts AS (
        SELECT DISTINCT ON (assignment.student_id, assignment.exam_version_id)
               assignment.student_id, assignment.exam_version_id, attempt.score
        FROM active_assignments AS assignment
        JOIN analytics.attempt_projections AS attempt
          ON attempt.tenant_id = p_tenant_id
         AND attempt.candidate_assignment_id = assignment.candidate_assignment_id
         AND attempt.candidate_id = assignment.student_id
         AND attempt.exam_id = assignment.exam_id
         AND attempt.exam_version_id = assignment.exam_version_id
        ORDER BY assignment.student_id, assignment.exam_version_id,
                 attempt.completed_at DESC, attempt.attempt_number DESC, attempt.attempt_id DESC
    ), started_students AS (
        SELECT DISTINCT assignment.student_id, assignment.exam_version_id
        FROM active_assignments AS assignment
        JOIN analytics.attempt_started_projections AS attempt_started
          ON attempt_started.tenant_id = p_tenant_id
         AND attempt_started.candidate_assignment_id = assignment.candidate_assignment_id
         AND attempt_started.candidate_id = assignment.student_id
         AND attempt_started.exam_id = assignment.exam_id
         AND attempt_started.exam_version_id = assignment.exam_version_id
        UNION
        SELECT student_id, exam_version_id
        FROM latest_completed_attempts
    )
    INSERT INTO analytics.batch_progress_rollups (
        tenant_id, batch_id, exam_version_id, assigned_count, started_count,
        completed_count, average_score, source_revision, computed_at, version
    )
    SELECT p_tenant_id, p_batch_id, assigned.exam_version_id,
           count(*)::integer,
           count(started.student_id)::integer,
           count(completed.student_id)::integer,
           avg(completed.score), max(assigned.source_revision), clock_timestamp(), 1
    FROM assigned_students AS assigned
    LEFT JOIN started_students AS started
      ON started.student_id = assigned.student_id
     AND started.exam_version_id = assigned.exam_version_id
    LEFT JOIN latest_completed_attempts AS completed
      ON completed.student_id = assigned.student_id
     AND completed.exam_version_id = assigned.exam_version_id
    GROUP BY assigned.exam_version_id
    ON CONFLICT (tenant_id, batch_id, exam_version_id) DO UPDATE
    SET assigned_count = EXCLUDED.assigned_count,
        started_count = EXCLUDED.started_count,
        completed_count = EXCLUDED.completed_count,
        average_score = EXCLUDED.average_score,
        source_revision = EXCLUDED.source_revision,
        computed_at = clock_timestamp(),
        version = analytics.batch_progress_rollups.version + 1;
END
$function$;

CREATE OR REPLACE FUNCTION analytics.rebuild_batch_progress_by_department(
    p_tenant_id uuid,
    p_batch_id  uuid
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, analytics AS $function$
BEGIN
    IF p_tenant_id IS NULL OR p_batch_id IS NULL THEN
        RAISE EXCEPTION 'tenant and batch identifiers are required';
    END IF;
    PERFORM pg_advisory_xact_lock(
        hashtext(p_tenant_id::text), hashtext(p_batch_id::text)
    );

    -- Remove rows whose exam version no longer has active assignments in this batch.
    DELETE FROM analytics.batch_progress_department_rollups AS rollup
    WHERE rollup.tenant_id = p_tenant_id
      AND rollup.batch_id  = p_batch_id
      AND NOT EXISTS (
          SELECT 1
          FROM analytics.student_batch_affiliation_projections AS affiliation
          JOIN analytics.student_identity_projections AS identity
            ON identity.tenant_id = affiliation.tenant_id
           AND identity.student_id = affiliation.student_id
          JOIN analytics.candidate_assignment_projections AS assignment
            ON assignment.tenant_id    = affiliation.tenant_id
           AND assignment.candidate_id = identity.principal_id
          WHERE affiliation.tenant_id       = p_tenant_id
            AND affiliation.batch_id        = p_batch_id
            AND affiliation.lifecycle_state = 'active'
            AND assignment.lifecycle_state  = 'active'
            AND assignment.exam_version_id  = rollup.exam_version_id
      );

    WITH active_assignments AS (
        SELECT
            identity.principal_id AS student_id,
            identity.college_department_id,
            assignment.candidate_assignment_id,
            assignment.exam_id,
            assignment.exam_version_id,
            affiliation.source_revision
        FROM analytics.student_batch_affiliation_projections AS affiliation
        JOIN analytics.student_identity_projections AS identity
          ON identity.tenant_id = affiliation.tenant_id
         AND identity.student_id = affiliation.student_id
        JOIN analytics.candidate_assignment_projections AS assignment
          ON assignment.tenant_id    = affiliation.tenant_id
         AND assignment.candidate_id = identity.principal_id
        WHERE affiliation.tenant_id       = p_tenant_id
          AND affiliation.batch_id        = p_batch_id
          AND affiliation.lifecycle_state = 'active'
          AND assignment.lifecycle_state  = 'active'
          AND identity.college_department_id IS NOT NULL
    ), assigned_students AS (
        SELECT
            student_id,
            college_department_id,
            exam_version_id,
            max(source_revision) AS source_revision
        FROM active_assignments
        GROUP BY student_id, college_department_id, exam_version_id
    ), latest_completed_attempts AS (
        SELECT DISTINCT ON (assignment.student_id, assignment.exam_version_id)
               assignment.student_id,
               assignment.college_department_id,
               assignment.exam_version_id,
               attempt.score
        FROM active_assignments AS assignment
        JOIN analytics.attempt_projections AS attempt
          ON attempt.tenant_id               = p_tenant_id
         AND attempt.candidate_assignment_id = assignment.candidate_assignment_id
         AND attempt.candidate_id            = assignment.student_id
         AND attempt.exam_id                 = assignment.exam_id
         AND attempt.exam_version_id         = assignment.exam_version_id
        ORDER BY
            assignment.student_id,
            assignment.exam_version_id,
            attempt.completed_at DESC,
            attempt.attempt_number DESC,
            attempt.attempt_id DESC
    ), started_students AS (
        SELECT DISTINCT assignment.student_id, assignment.college_department_id, assignment.exam_version_id
        FROM active_assignments AS assignment
        JOIN analytics.attempt_started_projections AS attempt_started
          ON attempt_started.tenant_id               = p_tenant_id
         AND attempt_started.candidate_assignment_id = assignment.candidate_assignment_id
         AND attempt_started.candidate_id            = assignment.student_id
         AND attempt_started.exam_id                 = assignment.exam_id
         AND attempt_started.exam_version_id         = assignment.exam_version_id
        UNION
        SELECT student_id, college_department_id, exam_version_id
        FROM latest_completed_attempts
    )
    INSERT INTO analytics.batch_progress_department_rollups (
        tenant_id, batch_id, department_id, exam_version_id,
        assigned_count, started_count, completed_count, average_score,
        source_revision, computed_at, version
    )
    SELECT
        p_tenant_id,
        p_batch_id,
        assigned.college_department_id,
        assigned.exam_version_id,
        count(*)::integer,
        count(started.student_id)::integer,
        count(completed.student_id)::integer,
        avg(completed.score),
        max(assigned.source_revision),
        clock_timestamp(),
        1
    FROM assigned_students AS assigned
    LEFT JOIN started_students AS started
      ON started.student_id          = assigned.student_id
     AND started.college_department_id = assigned.college_department_id
     AND started.exam_version_id     = assigned.exam_version_id
    LEFT JOIN latest_completed_attempts AS completed
      ON completed.student_id          = assigned.student_id
     AND completed.college_department_id = assigned.college_department_id
     AND completed.exam_version_id     = assigned.exam_version_id
    GROUP BY assigned.college_department_id, assigned.exam_version_id
    ON CONFLICT (tenant_id, batch_id, department_id, exam_version_id) DO UPDATE
    SET assigned_count  = EXCLUDED.assigned_count,
        started_count   = EXCLUDED.started_count,
        completed_count = EXCLUDED.completed_count,
        average_score   = EXCLUDED.average_score,
        source_revision = EXCLUDED.source_revision,
        computed_at     = clock_timestamp(),
        version         = analytics.batch_progress_department_rollups.version + 1;
END
$function$;

CREATE OR REPLACE FUNCTION analytics.rebuild_student_batch_progress(p_tenant_id uuid, p_student_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, analytics AS $function$
DECLARE active_batch_id uuid;
BEGIN
    IF p_tenant_id IS NULL OR p_student_id IS NULL THEN
        RAISE EXCEPTION 'tenant and student identifiers are required';
    END IF;
    SELECT affiliation.batch_id INTO active_batch_id
    FROM analytics.student_batch_affiliation_projections AS affiliation
    JOIN analytics.student_identity_projections AS identity
      ON identity.tenant_id = affiliation.tenant_id
     AND identity.student_id = affiliation.student_id
    WHERE affiliation.tenant_id = p_tenant_id
      AND identity.principal_id = p_student_id
      AND affiliation.lifecycle_state = 'active';
    IF FOUND THEN
        PERFORM analytics.rebuild_batch_progress(p_tenant_id, active_batch_id);
        PERFORM analytics.rebuild_batch_progress_by_department(p_tenant_id, active_batch_id);
        PERFORM analytics.rebuild_gold_mentor_batch(p_tenant_id, active_batch_id);
    END IF;
END
$function$;

CREATE OR REPLACE FUNCTION analytics.rebuild_student_placement(p_tenant_id uuid, p_student_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, analytics, analytics_gold AS $function$
DECLARE
    affiliation_record analytics.student_affiliation_projections%ROWTYPE;
    latest_attempt analytics.attempt_projections%ROWTYPE;
    identity_record analytics.student_identity_projections%ROWTYPE;
BEGIN
    -- Enrollment names the student record and a graded attempt names the account; either finds the student.
    SELECT * INTO identity_record
    FROM analytics.student_identity_projections
    WHERE tenant_id = p_tenant_id AND (student_id = p_student_id OR principal_id = p_student_id)
    ORDER BY updated_at DESC
    LIMIT 1;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    DELETE FROM analytics.placement_student_rollups
    WHERE tenant_id = p_tenant_id AND student_id = identity_record.student_id;
    DELETE FROM analytics_gold.gold_placement_student
    WHERE tenant_id = p_tenant_id AND student_id = identity_record.student_id;

    SELECT * INTO affiliation_record
    FROM analytics.student_affiliation_projections
    WHERE tenant_id = p_tenant_id AND student_id = identity_record.student_id;
    IF NOT FOUND THEN
        RETURN;
    END IF;
    SELECT * INTO latest_attempt
    FROM analytics.attempt_projections
    WHERE tenant_id = p_tenant_id AND candidate_id = identity_record.principal_id
    ORDER BY completed_at DESC, attempt_id DESC
    LIMIT 1;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    INSERT INTO analytics.placement_student_rollups (
        tenant_id, placement_department_id, student_id, home_department_id,
        latest_exam_version_id, latest_score, latest_activity_at, source_revision, computed_at, version
    ) VALUES (
        p_tenant_id, affiliation_record.placement_department_id, identity_record.student_id,
        affiliation_record.college_department_id, latest_attempt.exam_version_id,
        latest_attempt.score, latest_attempt.completed_at, latest_attempt.attempt_number,
        clock_timestamp(), 1
    ) ON CONFLICT (tenant_id, placement_department_id, student_id) DO UPDATE
    SET home_department_id = EXCLUDED.home_department_id,
        latest_exam_version_id = EXCLUDED.latest_exam_version_id,
        latest_score = EXCLUDED.latest_score,
        latest_activity_at = EXCLUDED.latest_activity_at,
        source_revision = EXCLUDED.source_revision,
        computed_at = clock_timestamp(),
        version = analytics.placement_student_rollups.version + 1;

    INSERT INTO analytics_gold.gold_placement_student (
        tenant_id, placement_department_id, student_id, home_department_id,
        latest_exam_version_id, latest_score, latest_activity_at, source_revision, computed_at, version
    ) VALUES (
        p_tenant_id, affiliation_record.placement_department_id, identity_record.student_id,
        affiliation_record.college_department_id, latest_attempt.exam_version_id,
        latest_attempt.score, latest_attempt.completed_at, latest_attempt.attempt_number,
        clock_timestamp(), 1
    ) ON CONFLICT (tenant_id, placement_department_id, student_id) DO UPDATE
    SET home_department_id = EXCLUDED.home_department_id,
        latest_exam_version_id = EXCLUDED.latest_exam_version_id,
        latest_score = EXCLUDED.latest_score,
        latest_activity_at = EXCLUDED.latest_activity_at,
        source_revision = EXCLUDED.source_revision,
        computed_at = clock_timestamp(),
        version = analytics_gold.gold_placement_student.version + 1;
END
$function$;

CREATE OR REPLACE FUNCTION analytics.rebuild_medallion_gold(
    p_tenant_id uuid,
    p_from timestamptz DEFAULT NULL,
    p_to timestamptz DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, analytics, analytics_gold AS $function$
DECLARE
    student_row record;
    batch_row record;
BEGIN
    IF p_tenant_id IS NULL THEN
        RAISE EXCEPTION 'tenant_id is required';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('analytics.rebuild_medallion_gold:' || p_tenant_id::text, 0));

    FOR student_row IN
        SELECT DISTINCT student_id
        FROM analytics.student_affiliation_projections
        WHERE tenant_id = p_tenant_id
          AND placement_department_id IS NOT NULL
    LOOP
        PERFORM analytics.rebuild_student_placement(p_tenant_id, student_row.student_id);
    END LOOP;

    FOR batch_row IN
        SELECT DISTINCT batch_id
        FROM analytics.student_batch_affiliation_projections
        WHERE tenant_id = p_tenant_id AND lifecycle_state = 'active' AND batch_id IS NOT NULL
    LOOP
        PERFORM analytics.rebuild_batch_progress(p_tenant_id, batch_row.batch_id);
        PERFORM analytics.rebuild_batch_progress_by_department(p_tenant_id, batch_row.batch_id);
        PERFORM analytics.rebuild_gold_mentor_batch(p_tenant_id, batch_row.batch_id);
    END LOOP;

    -- Optional window is accepted for API compatibility; silver still rebuilds from full projections.
    IF p_from IS NOT NULL AND p_to IS NOT NULL AND p_from > p_to THEN
        RAISE EXCEPTION 'rebuild window is invalid';
    END IF;
END
$function$;

-- Fill the rollups for what is already projected.
SELECT analytics.rebuild_medallion_gold(tenant.tenant_id)
FROM (SELECT DISTINCT tenant_id FROM analytics.student_identity_projections) AS tenant;

RESET ROLE;
