//go:build integration

package repo_test

import (
	"context"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/stjosephsplacements/AetherCode/services/user/internal/adapters/repo"
	"github.com/stjosephsplacements/AetherCode/services/user/internal/app"
	"github.com/stretchr/testify/require"
)

// The application role writes a college role, empties it and deletes it.
func TestCollegeAdminWritesRoles(t *testing.T) {
	ctx := context.Background()
	pool := migratedPool(ctx, t)
	tenant, actor := uuid.NewString(), uuid.NewString()
	_, err := pool.Exec(ctx, `INSERT INTO authz.actor_tenant_authorizations (actor_id,tenant_id,authz_revision,is_authorized,grant_kind,grant_source_id) VALUES ($1,$2,1,true,'tenant',gen_random_uuid())`, actor, tenant)
	require.NoError(t, err)
	_, err = pool.Exec(ctx, `INSERT INTO authz.principal_authorization_revisions (actor_id,authz_revision) VALUES ($1,1)`, actor)
	require.NoError(t, err)
	_, err = pool.Exec(ctx, `UPDATE authz.authorization_projection_resync_state SET active_resync_id=gen_random_uuid(), completion_event_id=gen_random_uuid(), expected_snapshot_count=1, expected_manifest_sha256=sha256('manifest'), completed_at=clock_timestamp(), projection_ready=true`)
	require.NoError(t, err)
	_, err = pool.Exec(ctx, `INSERT INTO users.role_assignments (id,principal_id,role_name,scope_kind,tenant_id,scope_id,granted_by_principal_id) VALUES (gen_random_uuid(),$1,'college_admin','college',$2,$2,$1)`, actor, tenant)
	require.NoError(t, err)
	_, err = pool.Exec(ctx, `SELECT users.ensure_guild_roles('college', $1)`, tenant)
	require.NoError(t, err)

	store := repo.NewPostgres(pool)
	withContext(ctx, t, pool, actor, tenant, "users.roles", func(tx pgx.Tx) {
		_, err := tx.Exec(ctx, `SELECT set_config('app.actor_id',$1,true)`, actor)
		require.NoError(t, err)
		role, err := store.CreateRole(ctx, tx, app.CreateRole{TenantID: tenant, Name: "Exam coordinator", Tier: 1, Position: 1, Permissions: []string{"user.students.read"}})
		require.NoError(t, err)
		require.Equal(t, []string{"user.students.read"}, role.Permissions)

		none := []string{}
		role, err = store.UpdateRole(ctx, tx, app.UpdateRole{TenantID: tenant, RoleID: role.ID, Permissions: &none})
		require.NoError(t, err)
		require.Empty(t, role.Permissions)

		require.NoError(t, store.DeleteRole(ctx, tx, tenant, role.ID))
	})
}
