# User service

The user service is the canonical source for profiles, student records,
medallion role assignments, mentor-to-batch links, placement-staff membership,
student department history, and authorization revisions in `aether_users`.

## Account management (ADR-0019)

Administrators manage accounts through these routes, authorized as `write`
on the `accounts` resource. Identity creates the credentials over its private
mTLS endpoints; this service decides who may act and records college
membership.

| Method | Path | Effect |
|--------|------|--------|
| `POST` | `/v1/tenants/{tenant_id}/students/import` | Up to 500 `{roll_number, name, email?}` rows into one batch. Username is the lowercase roll number. Existing roll numbers are skipped; any invalid row or taken username rejects the file. Returns one-time passwords. |
| `POST` | `/v1/tenants/{tenant_id}/batches/{batch_id}/passwords` | Reissue every password in the batch and sign the students out. |
| `POST` | `/v1/tenants/{tenant_id}/accounts/{principal_id}/password` | Reset one account's password. |
| `PUT` | `/v1/tenants/{tenant_id}/accounts/{principal_id}/status` | `active` or `disabled`. |
| `POST` | `/v1/tenants/{tenant_id}/staff` | Create a `college_admin`, or a `department_user` (faculty) with `department_id`. |

A college may manage only its own students and staff that hold no role
anywhere else (`users.tenant_only_principals`). An import validates its
targets, waits for Identity to hash the passwords, then enrolls under a second
fresh capability, because a capability lasts five seconds. If enrollment fails,
the new accounts are discarded so a retry can reuse the usernames. Responses
that contain passwords are sent with `Cache-Control: no-store`.

`user.student_batch_affiliation.snapshot.v1` carries `principal_id` as well as
`student_id` (migration 000026), because consumers that grant access identify
students by principal.

## Who am I (ADR-0023)

`GET /v1/me` returns the caller's active role assignments and, for a student,
the tenant of their self-scoped student role. It verifies the gateway's
identity assertion with the same verifier as `Authorize` and reads through
the `authz_reader` connection. There is no resource to authorize: the caller
is the principal the verified assertion names, so nobody can read another
principal's roles. The web frontend uses it to pick a home and a tenant.

## Two-department invariant

Every active student has exactly one active college and one active placement
membership. The append-only-style `student_department_memberships` history is
paired with `current_student_affiliations`, whose trigger verifies that both
referenced memberships belong to the same student and tenant and have the
required types. Partial unique indexes prevent more than one active membership
of either type; active-student and current-affiliation triggers prevent an
incomplete affiliation state.

Department, batch, tenant, and identity IDs are opaque UUID references. This
service deliberately has no cross-database foreign keys.

## Canonical authorization data

The global question bank is authored by every college's staff (ADR-0020). The
`question-bank` route sets `StaffAuthoring`, so `college_admin` and
`department_user` assignments apply to its tenant-less requests. Tenant grants
from those two roles carry `"authoring": true` in `authz.grants_snapshot.v1`.

`users.role_assignments` is the source for the Golden/Silver/Bronze scope
model. It stores role, scope kind, optional tenant, scope UUID, lifecycle, and
granting principal. `users.placement_department_memberships` supplies the
explicit relationship required for placement access. `users.authz_revisions` is the
monotonically increasing revision returned by `authz/v1.Authorize`.

The private `authz/v1.Authorize` gRPC implementation:

1. Reads the subject's current revision and active role assignments through the
   dedicated `aether_user_authz_reader` credential.
2. Evaluates role bit sets plus tenant/department/batch scope and
   placement department membership; access to a cross-college student must be
   derived from that student's current placement membership.
3. Returns allow/deny, the resolved tenant/resource scope, and the exact
   `authz_revision` used for the decision.
4. Relies on every role or placement relationship change to emit the
   `authz.revision_changed.v1` outbox event and publish a full effective grant
   snapshot for that revision to each service projection.

Database triggers increment the revision and enqueue this event synchronously
for role assignments, placement staff changes, and student placement-membership
changes. A stale target projection therefore cannot match a newly signed
decision and denies access.

## Projection bootstrap and retention recovery

Normal grant events are retained in JetStream for eight days, so a durable
consumer cannot safely recover by replay alone after a longer outage. User is
the sole authority for the targeted, outbox-backed resync protocol documented
in [`backend/libs/pkg/authzprojection`](../../libs/pkg/authzprojection/README.md).
It accepts only the fixed platform service target enum, validates the exact
versioned subject and strict request payload, deduplicates request/resync IDs,
and admits at most one batch per target every 30 seconds.

For each accepted request User emits a complete current grant snapshot for
every principal revision plus a SHA-256 count/manifest completion event. A
target service's local database remains RLS-deny-by-default until it has
applied the entire matching manifest. User follows the same rule for its own
local projection at startup and on messaging-consumer recovery.

When messaging is enabled, `USER_PROJECTION_DATABASE_URL` must use the
dedicated `aether_user_projection_worker` credential. `NATS_URL` is required
outside development; no request-serving credential receives direct access to
resync state or canonical authorization tables.

`000014_authorization_resync_identity_target` expands the fixed target enum to
include Identity after Identity gained a complete local grant projection. The
allow-list remains database-enforced; adding a consumer alone cannot cause User
to issue a batch to an unapproved service.

## Authorization ingress

`authz/v1.Authorize` is private. In staging and production it accepts only a
TLS 1.3 client certificate chain verified by the configured client CA and an
exact configured SPIFFE URI SAN. `AUTHZ_MTLS_SERVICE_TARGETS` is a JSON object
that binds each workload SPIFFE ID to the only service database it may target;
for example,
`{"spiffe://aethercode.local/ns/platform/sa/submission":"submission"}`.
Common Names are ignored. An absent or unmapped URI SAN, multiple mapped
identities, or a request for another target service is denied before policy
evaluation.

Each protected call also includes `identity_assertion`. Authz verifies it with
the shared strict Ed25519 verifier and rejects assertions that do not bind the
same principal and request ID. Production configuration requires
`AUTHZ_IDENTITY_ASSERTION_ISSUER`, `AUTHZ_IDENTITY_ASSERTION_AUDIENCE`, and
`AUTHZ_IDENTITY_ASSERTION_PUBLIC_KEYS` (a JSON `key_id` to base64 public-key
map). Identity signing keys never leave the Identity service. These checks are
fail-closed; no positive authorization cache survives a request boundary.

## RLS and signed context

Request-serving tables are `FORCE RLS`. A protected transaction calls
`authz.set_context(actor, tenant, revision, 'allow', capability_id, action,
resource, issued_at, expires_at, key_id, signature)` before reading or writing.
The HMAC capability is valid for at most five seconds, database-audience-bound,
bound to its Authz decision ID, and consumed once into a random context row
bound to the backend PID and transaction ID.
Only `aether_user_projection_worker` can apply the local authorization
projection; the app role has no direct DML on `authz` data.

Student RLS adds a placement-specific relationship check: a projected
`placement` grant is valid only for a student with an active placement
membership whose department matches the grant source. Tenant and platform
grants retain their normal tenant-wide behavior.

Policies use only `user.read` and `user.write` with fixed resources:
`users.profiles`, `users.students`, `users.student_department_memberships`,
`users.current_student_affiliations`, `users.mentor_batch_assignments`,
`users.role_assignments`, and `users.placement_department_memberships`. A
write capability supplies the same-resource visibility PostgreSQL needs to
target an update or delete; the mutation policy itself still requires the exact
`user.write` capability.

Required groups are `aether_user_owner`, `aether_user_migrator`,
`aether_user_app`, `aether_user_authz_reader`, and
`aether_user_projection_worker`. The reader is a separate, read-only
authorization-process credential, not a request API credential.

## Roles, flags and overwrites (ADR-0066, migration 000039)

Expand step of the Discord-style model; no authorization decision reads it yet. `users.permission_flags`
is the append-only registry (bit index per flag: meta flags 0-11, then `service.resource.read|write|delete`
from 16; a test fails when a route has no flag). `users.roles` holds guild roles (platform, college,
placement) with a tier, position and `bit(256)` permissions; managed roles change only in a migration that
sets `users.allow_managed_change`. `users.permission_overwrites` holds allow/deny sets per scope node for
a role or member. `users.ensure_guild_roles` seeds the managed roles of a guild; run it for every new
college. `users.role_assignments.role_id` is filled by the backfill. The Go side is `libs/pkg/rbac`.

### Roles and overwrites API (migration 000040)

`GET /v1/permission-flags`; `GET|POST /v1/tenants/{t}/roles`, `PATCH|DELETE .../roles/{id}`;
`GET|PUT /v1/tenants/{t}/role-overwrites`, `DELETE .../role-overwrites/{id}`. Resources `roles` and
`role_overwrites` belong to college administrators and to custom roles that hold the flag. The database
enforces the hierarchy (a role must rank below the acting member's highest role), the grant ceiling (no
permissions the actor lacks, unless administrator) and managed-role immutability in triggers that apply to
the application role. A custom role is assigned with `role_name: custom` and a `role_id`.

### Decision model

Every decision comes from the role bit sets (ADR-0066, ADR-0075, ADR-0079). The Casbin engine, the
`shadow` comparison and the `AUTHZ_ENGINE` switch were removed after the campus cutover; the service
ignores that variable. A delegated super admin keeps its grants-only behaviour.

## Soft Delete Behavior

All user entities support soft delete (archival without physical removal):

- **Default queries**: Filter `deleted_at IS NULL` automatically
- **Soft delete**: `DELETE /students/:id` with `{"reason": "..."}` (all authorized roles)
- **Hard delete**: `DELETE /students/:id/hard` with `{"reason": "..."}` (SuperAdmin only)
- **Cascade**: Soft deleting a student cascades to department affiliations
- **Audit trail**: `deleted_by` and `deletion_reason` columns track who deleted and why

### Authorization Rules

| Role | Soft Delete | Hard Delete | View Archived |
|------|-------------|-------------|---------------|
| SuperAdmin | ✓ | ✓ | ✓ |
| CollegeAdmin | ✓ (own tenant) | ✗ | ✓ (own tenant) |
| DepartmentUser | ✓ (own dept) | ✗ | ✓ (own dept) |
| Mentor | ✗ | ✗ | ✗ |
| Student | ✗ | ✗ | ✗ |

Ref: [ADR-0013](../../docs/adr/0013-soft-delete-architecture.md)

## Platform profile cache (ADR-0059 §3)

Students link coding handles in the notification service. Cached stats live in
`users.platform_stats`, refreshed by an optional in-process worker
(`USER_PLATFORM_STATS_ENABLED`). Staff read the cache from Analytics → Profiles.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/v1/tenants/{tenant_id}/platform-profiles` | Paged cached rows; filters `platform`, `status`, `batch_id`. |
| `POST` | `/v1/tenants/{tenant_id}/platform-profiles/sync` | Queue refresh for every student (10 minute rate limit). |
| `POST` | `/v1/tenants/{tenant_id}/students/{student_id}/platform-profiles/sync` | Queue one student. |

Individual student pages still fall back to live fetches when cache is empty.

## Collection endpoints

Three cursor-paginated list endpoints follow the Class B pattern (staff roles
hold `/*` scope; tenant RLS is the primary isolation boundary):

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/v1/tenants/{tenant_id}/students` | Student roster. Optional query params: `status` (`pending`/`active`/`inactive`/`withdrawn`), `batch_id` (UUID), `department_id` (UUID), `enrollment_number_prefix`. |
| `GET` | `/v1/tenants/{tenant_id}/batches/{batch_id}/mentors` | Mentor assignments for one batch. |
| `GET` | `/v1/role-assignments` | Platform-wide role listing. Tenant read from `X-Tenant-ID` header (optional). Optional query params: `principal_id`, `role_name`, `scope_kind`. |

All three accept `limit` (1–100, default 20) and `cursor` (opaque base64url
keyset token). They return `{"items": [...], "next_cursor": "..."}`.

## Migrations and verification

`000001_bootstrap` installs the shared security contract. `000002_user_domain`
creates the user model, reliability tables, invariant triggers, authorization
data, outbox revision events, and RLS policies. `000003_authorization_policy_bootstrap`
seeds the canonical policy baseline and advances assigned principals' revisions
when policy rows change. Run with
`make migrate SVC=user DIR=up`; integration coverage must include both
affiliations, placement revocation, revision lag denial, and duplicate-event
idempotency, plus the full-manifest bootstrap/resync path.

`000063_restore_student_visibility` restores the 000044 rules that 000056
undid: a platform grant sees every college, a department user or mentor only the
students of the signed context's nodes, and a grant without its applied
revision snapshot nobody. Placement officers still see their track and the
unplaced pool. Function only, no data change.

`000064_grant_role_flag_bits` lets the application role execute
`users.flag_bits`. 000039 revoked it from everyone and nothing granted it back,
so creating or editing a college role and putting an overwrite failed with a
permission error. Grant only, no data change.
