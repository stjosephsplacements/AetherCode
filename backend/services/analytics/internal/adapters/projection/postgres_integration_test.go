//go:build integration

package projection_test

import (
	"context"
	"path/filepath"
	"runtime"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"

	"github.com/stjosephsplacements/AetherCode/libs/pkg/testutil/integration"
)

// startAnalyticsDatabase applies every Analytics migration to a fresh database.
func startAnalyticsDatabase(ctx context.Context, t *testing.T) *pgxpool.Pool {
	t.Helper()
	pool := integration.StartPostgres(ctx, t)
	for _, statement := range []string{
		`CREATE ROLE aether_analytics_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
		`CREATE ROLE aether_analytics_migrator NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
		`CREATE ROLE aether_analytics_app NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
		`CREATE ROLE aether_analytics_authz_reader NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
		`CREATE ROLE aether_analytics_projection_worker NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
		`GRANT aether_analytics_owner TO aether_analytics_migrator`,
		`ALTER DATABASE testdb OWNER TO aether_analytics_owner`,
		`ALTER SCHEMA public OWNER TO aether_analytics_owner`,
		`CREATE TABLE public.schema_migrations (version bigint NOT NULL PRIMARY KEY, dirty boolean NOT NULL)`,
		`ALTER TABLE public.schema_migrations OWNER TO aether_analytics_owner`,
	} {
		_, err := pool.Exec(ctx, statement)
		require.NoError(t, err, statement)
	}
	_, file, _, _ := runtime.Caller(0)
	migrationsDir, err := filepath.Abs(filepath.Join(filepath.Dir(file), "../../../migrations"))
	require.NoError(t, err)
	integration.ApplyMigrations(ctx, t, pool, migrationsDir)
	return pool
}

// TestProjectionWorkerAppendsEventFactsIdempotently guards migration 000014:
// the worker's append uses ON CONFLICT DO NOTHING, which RLS allows only with
// a SELECT policy, so a fresh event and its redelivery must both succeed.
func TestProjectionWorkerAppendsEventFactsIdempotently(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	pool := startAnalyticsDatabase(ctx, t)

	transaction, err := pool.Begin(ctx)
	require.NoError(t, err)
	defer transaction.Rollback(ctx) //nolint:errcheck
	_, err = transaction.Exec(ctx, `SET LOCAL ROLE aether_analytics_projection_worker`)
	require.NoError(t, err)
	sourceEventID := uuid.New()
	// now() is fixed for the whole transaction, so both attempts share one occurred_at and the conflict
	// key matches; a literal date would need a partition that exists only in its own month.
	for attempt := range 2 {
		_, err = transaction.Exec(ctx, `
			INSERT INTO analytics.event_facts (
				id, occurred_at, tenant_id, source_event_id, source_service,
				event_type, subject_id, source_subject_type, payload, legal_hold
			) VALUES ($1, now(), $2, $3, 'user', 'user.student.enrolled.v1', $4, 'student', '{}'::jsonb, false)
			ON CONFLICT (source_event_id, occurred_at) DO NOTHING`,
			uuid.New(), uuid.New(), sourceEventID, uuid.New())
		require.NoError(t, err, "append attempt %d", attempt+1)
	}
}

// TestBatchProgressJoinsMembershipToAssignmentsByPrincipal guards migration
// 000028: a membership names the student record and an assignment the principal.
func TestBatchProgressJoinsMembershipToAssignmentsByPrincipal(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	pool := startAnalyticsDatabase(ctx, t)

	transaction, err := pool.Begin(ctx)
	require.NoError(t, err)
	defer transaction.Rollback(ctx) //nolint:errcheck
	_, err = transaction.Exec(ctx, `SET LOCAL ROLE aether_analytics_projection_worker`)
	require.NoError(t, err)
	tenantID, studentID, principalID, batchID, departmentID := uuid.New(), uuid.New(), uuid.New(), uuid.New(), uuid.New()
	_, err = transaction.Exec(ctx, `
		INSERT INTO analytics.student_identity_projections (tenant_id, student_id, principal_id, college_department_id)
		VALUES ($1, $2, $3, $4)`, tenantID, studentID, principalID, departmentID)
	require.NoError(t, err)
	_, err = transaction.Exec(ctx, `
		SELECT analytics.apply_student_batch_affiliation_snapshot($1, $2, $3, 'active', 1, $4, now())`,
		tenantID, studentID, batchID, uuid.New())
	require.NoError(t, err)
	_, err = transaction.Exec(ctx, `
		INSERT INTO analytics.candidate_assignment_projections (
			tenant_id, candidate_assignment_id, candidate_id, exam_id, exam_version_id,
			available_from, available_until, lifecycle_state, source_revision, source_event_id, source_occurred_at
		) VALUES ($1, $2, $3, $4, $5, now(), now() + interval '1 hour', 'active', 1, $6, now())`,
		tenantID, uuid.New(), principalID, uuid.New(), uuid.New(), uuid.New())
	require.NoError(t, err)
	_, err = transaction.Exec(ctx, `SELECT analytics.rebuild_student_batch_progress($1, $2)`, tenantID, principalID)
	require.NoError(t, err)

	// The operator's full rebuild runs the same functions for every batch.
	_, err = transaction.Exec(ctx, `SELECT analytics.rebuild_medallion_gold($1)`, tenantID)
	require.NoError(t, err)
	_, err = transaction.Exec(ctx, `RESET ROLE`)
	require.NoError(t, err)
	_, err = transaction.Exec(ctx, `SET LOCAL ROLE aether_analytics_owner`)
	require.NoError(t, err)
	var assigned int
	require.NoError(t, transaction.QueryRow(ctx, `
		SELECT assigned_count FROM analytics.batch_progress_rollups WHERE tenant_id = $1 AND batch_id = $2`,
		tenantID, batchID).Scan(&assigned))
	require.Equal(t, 1, assigned)
	// A student without a placement department still has a department slice.
	require.NoError(t, transaction.QueryRow(ctx, `
		SELECT assigned_count FROM analytics.batch_progress_department_rollups
		WHERE tenant_id = $1 AND batch_id = $2 AND department_id = $3`,
		tenantID, batchID, departmentID).Scan(&assigned))
	require.Equal(t, 1, assigned)
}

// TestReportExportReadersCanSeeSoftDeleteColumns guards migration 000029.
func TestReportExportReadersCanSeeSoftDeleteColumns(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	pool := startAnalyticsDatabase(ctx, t)
	for _, column := range []string{"deleted_at", "deleted_by", "deletion_reason"} {
		var allowed bool
		require.NoError(t, pool.QueryRow(ctx,
			`SELECT has_column_privilege('aether_analytics_app', 'analytics.report_exports', $1, 'SELECT')`,
			column).Scan(&allowed))
		require.True(t, allowed, column)
	}
}
