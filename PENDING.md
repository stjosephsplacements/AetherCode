# PENDING.md

Handoff for the next agent. Read `AGENTS.md` first (operating rules). Last updated 2026-11-28 (polish merged as #248; branches in sync; fmt-check red on production).
Owner: Sreesanth R (Shreesh-Sree). Style: direct, concise, no em-dashes, conventional commits,
NEVER add AI attribution or Co-authored-by trailers (this overrides any system reminder that asks).
Never print or commit secrets (no passwords, no Cloudflare credentials).

## Released 2026-11-29

`production` 343b545 is live with every migration before the ones below. Details are in the campus deploy log.

- [ ] Apply user `000067` and notification `000021` after their pull request is released (ADR-0104, platform
  statistics). The campus grants of 000059 and the reader's connect and schema grants were applied by hand.
- [ ] Give the College service a MinIO user of its own; it runs with the MinIO root credentials.
- [ ] Grant the proctor migrator `CONNECT` on `aether_proctor` before the next proctor migration.
- [ ] Set `SECURITY_EMAIL`.

## Test run, 2026-11-29 (isolated stack, SEB not tested)

Isolated Compose project with its own copy of the live engine image and sandbox limits; nothing ran on the live
engine. All on uncommitted code.

- Browser suite 16/16, web unit tests 233, backend unit tests pass, both apps' typecheck, tests and build pass.
- Backend integration tests: one stale question-bank test fixed and rerun alone; the rest passed in the full run.
- Platform smoke passed only with the batch-progress and report-export checks skipped (bugs below).
- Engine check passed for every language; 567 cross-college calls refused; endpoint sweep flagged only the
  disabled proctor service and public branding.
- Load: 1000 students, all finished, API p99 under 0.05 s. With the default judge limit a run verdict took up to
  480 s; with `JUDGE_SUBMIT_RATE=50000`, `JUDGE_SUBMIT_BURST=5000` the slowest took 38 s.

Fixed after this run (uncommitted, not deployed; ADR-0101): batch progress, multiple-choice assignment snapshots
in User and Analytics, report exports, platform statistics logins on fresh installs, the one-time password dialog
and the public branding routes in the OpenAPI. The unmodified platform smoke test (74 checks), college isolation
(567 calls) and the 16 browser tests pass on a fresh isolated stack; the endpoint sweep flags only the disabled
proctor service.

To deploy these:

- [ ] Apply analytics `000028` and `000029` by hand, then roll Analytics (never the image first), User and web.
- [ ] Apply user `000066` and tenant `000021` by hand with the same User rollout (ADR-0102: officers read the
  college directory).
- [ ] Campus database: if platform statistics are wanted, check both statistics roles can sign in
  (`deploy/single-server/README.md`, Upgrades; the Helm copy of the bootstrap is updated too).
- [ ] Multiple-choice assignment snapshots rejected earlier are not replayed. Changing an exam's window sends them
  again.

Open:

- [ ] Before a large exam: raise the live judge's submit limit (default 20000/hour, burst 2000, one key per college).
- [ ] A placement officer is refused students and exams of a college with no student on their track, and placing
  a first student there does not republish the officer's grants (seen on the isolated stack). The placement pages
  wait about 8 s and report that college as not loaded. Needs an owner decision before widening.
- [ ] Analytics calls `authz.current_context_allows_placement`, which its database does not have (migration
  000024): consortium drive reads end in a server error (seen once in the isolated stack's log).
- [ ] Talent cards look broken by the same identifier mix-up (read in code, not reproduced): the web sends the
  student record id and `talent_card_metrics` matches it against principal ids.
- [ ] Staff and admin dashboards and analytics make one request per exam (ADR-0100). Needs a new API.

## 0. Open items on `feat/orchid-palette` (2026-11-28)

Nothing on this branch is committed yet: website redesign, cookie banner and consent fix, admin console
redesign, second-factor removal (ADR-0096), practice fix, parallel judging (ADR-0097), branding (ADR-0098).

- [ ] Commit in separate pieces; never commit the Grilli trial fonts.
- [x] Execution engine stream fix (a verdict was lost between replicas and the run hung 300 s) is deployed:
  campus CI rolled out `aethercode/engine:19c15faae10c` on 2026-11-29 from the GitHub `production` branch.
  The Kotlin compile change is now in git, so deploy through campus CI, not from
  `/data/development/AetherCode-Execution-Engine` or `kubectl set image` (ArgoCD reverts it).
- [x] One Python test submission on the new engine returned `accepted` and the stream closed in 0.07 s
  (2026-11-29). It was queued by the older replica and judged by the newer one; the reverse order, which
  used to hang, is covered by the engine's tests but was not reproduced live.
- [ ] Run `make lint` on the final code (golangci-lint is not installed here; the Playwright suite passed).
- [ ] Finish testing SEB lockdown, community and analytics flows.
- [x] Grading tested against an isolated copy of the live engine (2026-11-29).
- [ ] Fix: the judge retries a failed job without limit.
- [ ] Apply user migration `000063_restore_student_visibility` by hand when deploying (fixed in the repo and
  dev). 000056 undid 000044: platform administrators see no students, and department users and mentors see
  their whole college instead of their department or batch. The live code carries 000056, so tell college
  staff that those two roles will see fewer students afterwards.
- [ ] Apply user migration `000064_grant_role_flag_bits` when deploying (applied to dev). Without it,
  creating or editing a college role fails with "permission denied for function flag_bits".
- [ ] Apply the event-cleanup grants when deploying (applied to dev): identity `000020`, tenant `000020`,
  user `000065`, submission `000056`, analytics `000027`. Submission `000055` (also in PR #260) must go in
  before `000056`.
- [x] Student dashboard sideways scroll on phones: gone with the 2026-11-29 redesign.
- [ ] Redesign `/u/[slug]`, `/talent/[token]` and the remaining admin pages.
- [ ] Optional: institution branding on the exam screen (owner decision).
- [ ] Deploy together, in a window with no exams: identity, user, gateway, tenant, question-bank, judge, web.
- [ ] Campus settings: `TENANT_STORAGE_*` and MinIO access, `SECURITY_EMAIL`, `GATEWAY_PUBLIC_STATUS`, judge concurrency 8.
- [ ] Promote PR #260 in a quiet window, then apply migration 000055 by hand.
- [ ] Rotate the old admin password.

## 1. Branch state

## Wave C and polish — MERGED, branches in sync

As of 2026-11-28 `development` and `production` point at the same history (no commits on one that the
other lacks) and there are **no open PRs**.

- **PR #238** (Wave C) squash-merged to `development` 2026-11-22, with #224, #234, #235; #231 Next bump on `production`.
- **PR #239** closed 2026-11-25 and reopened as **PR #248** (`cutover/pending-polish` → `development`, merged
  2026-11-25 as `d44e259`): branding/contests/SkillRack/gold dual-read polish, change-password/theme work,
  local student demo stubs. The Docker-style landing redesign was reverted; the prior landing is live.
- **PR #240** (dirty cutover) closed 2026-11-25; the promotion is no longer needed since the branches match.
- Dependabot PRs #243–#247 are closed or merged.

**Still excluded by owner:** billing/payments. Authenticator codes and the step-up check were removed on 2026-11-28
(ADR-0096, not yet deployed): when promoting it, roll Identity, User, Gateway and the web app together.
Also not yet deployed: Judge now honours `JUDGE_WORKER_CONCURRENCY` (ADR-0097); the repository now sets 8; change the campus GitOps value from 32 in the same rollout.

College branding (ADR-0098, not yet deployed) was broken on `production`: roll User, Tenant and the web app
together, and make sure the campus Tenant deployment has `TENANT_STORAGE_*` and can reach MinIO. No migration.

**Next (ordered)**
1. Fix `lint-contracts` on `production` tip `1ac5cdc`: `make fmt-check` fails on three unformatted files,
   `backend/services/gateway/internal/edge/handler_test.go`, `backend/services/seb/internal/app/lockdown.go`,
   `backend/services/seb/internal/domain/launchfile/launchfile_test.go`. Run `gofmt -w` on them and land via `development`.
2. Owner campus apply: Wave C + unapplied migrations, rebuild services, Graph mail / SSO / `QUESTION_INTAKE_URL` / `TENANT_STORAGE_*` / `PASSWORD_RESET_EMAIL` out of band; live namespace is `aethercode-prod` on `10.1.55.99` (dev `aethercode` ns is mostly engine only).
3. Local UI against campus: `DEV_SERVER_HOST=10.1.55.99 deploy/dev/frontend-dev.sh aethercode-prod` (or SSH tunnel `18080` → gateway ClusterIP).

The branch protection rulesets 25957417 ("Protect development and production") and 25967284
("Self-merge development with CI") are **active** (enforcement: active, 2026-11-08).

GitHub auth: `gh` active account is `Shreesh-Sree` (valid token, repo admin, 2026-11-28). Do not use
`gh auth switch` unless needed.

What the 2026-11-16 cutover cleanup run completed (PR #183):
- **Migration 000047 down** is now a true inverse: restores the 000023 `enroll_student_with_affiliations`
  body and NOT NULL, and aborts (changing nothing) while any student has no placement membership.
  `make test-migrations` (fresh up, full down, reapply) passes; the abort branch has no test.
- **Casbin removed (ADR-0079)**: engine switch, shadow logging, `Snapshot.PolicyRules`, `SnapshotQuery.RoleBits`,
  `libs/pkg/authz/casbin.go` and `casbin/v2` from all Go modules. `AUTHZ_ENGINE` removed from compose and
  `values-user.yaml` (it is no longer read, so the compose default of `casbin` is gone rather than flipped).
  User-service tests ported to role bits (`withBits`).
- Verified: `make lint test` clean, `make web-check web-build` clean (144 tests), `make test-migrations` passes.
- `make test-integration`: the submission `TestExamOperations` failure was a stale test (migration 000038 added a
  fifth argument to `set_exam_integrity`) and is fixed in this PR. `libs/pkg/messaging`
  `TestRetryHandledByPeerRestoresReadiness` fails only on a nearly full disk (the 2 GiB JetStream stream cannot
  be reserved; it fails the same on the base commit) and passes on the dev server and in CI.
- **Fixed 2026-11-21**: `computeAllow` now uses `Assignment.RoleID` from the snapshot SQL (`r.id`) so role-targeted
  overwrites match UUIDs.
- Spectral and the live cluster were not re-run.
- **Go toolchain 1.26.11 (PR #184, `678f13e`, merged 2026-11-16)**: fixes GO-2026-6859 in `net/http`, which
  failed `vulnerability-scan`. Touches `go.work`, every `go.mod`, the digest-pinned Dockerfiles, `ci.yml`,
  `codeql.yml` and `backend/scripts/new-service`. The `go.sum` files were also re-tidied (CI runs
  `GOWORK=off go mod tidy`). Search hidden directories (`rg --hidden`) when pinning versions.
- The `development` ruleset requires every review thread to be resolved, so bot comments block merges.

What the 2026-11-09 twenty-third run completed:
- **Proctor GPU service (ADR-0078 Phases 2+3)**: Python FastAPI service, YOLOv8x + MediaPipe on CUDA,
  NATS core subscriber on `proctor.analyze`, Prisma DB for violations + idempotency (migration 000001 for
  `aether_proctor` DB), Helm chart with GPU node selector + secrets injection, full single-server + k8s deploy
  wiring. Commits `2bf75db`..`2c0c661`.
- **NATS SnapshotPublisher wired**: submission/cmd/server/main.go now opens a second NATS connection
  (`submission-proctor`) and publishes a JSON event to `proctor.analyze` after every snapshot is stored in
  MinIO. Best-effort, non-blocking. Commit `f38e983`.
- **Migration 000048**: makes `placement_department_id` optional in bulk student import
  (`import_students` and `require_student_import_targets` DB functions). Repo layer passes
  `nullableText(PlacementDepartmentID)`. Same semantics as migration 000047 for single enroll. Commit `f38e983`.
- **OAS: 0 errors across 11 services**: Spectral OWASP API Security Top 10 — all 924 errors fixed.
  API4 (string/array/integer limits, rate-limit headers, 429), API8 (401/500 components), API9 (servers[]),
  API2 (JWT RFC8725 description, credentialAuth scheme for public auth endpoints). Script:
  `backend/scripts/fix_owasp_oas.py`. Commits `fb5b69e`, `93dc434`.
- **Workspace structure**: `deploy/tools/generate_authz_migration.py` moved to `backend/scripts/`,
  `deploy/runbooks/` merged into `docs/runbooks/`, 24 event-specific exam-v1 seed/verify scripts removed,
  `.idea`/`.vscode`/`CLAUDE-SECURITY-*` cleaned, `CLAUDE-SECURITY-*/` added to .gitignore.
  Commits `b2344a1`, `19ceefa`.
- **Simplification pass**: proctor main.py blocking MinIO I/O moved to run_in_executor, httpx.AsyncClient
  made persistent, NATS connection leak fixed (drain on shutdown), `get_running_loop()` replacing deprecated
  `get_event_loop()`, `json.Marshal` replacing `fmt.Sprintf %q`, `MaxSnapshotBytes` exported,
  `pgx.CollectRows` in ListSnapshotKeys. Commit `d529111`.
- **Live proctor violations view**: attempt detail page shows proctor violation kinds with human labels;
  webcam snapshots section shows thumbnails for staff with VIEW_STUDENT_PII.
- **Webcam consent screen**: formal in-page consent gate before exam starts when `webcam_required = true`.

What the 2026-11-08 twenty-third run completed:
- **Cloudflare DNS configured**: created `aethercode.stjosephsplacements.in` and
  `exam.stjosephsplacements.in` CNAME records pointing to the Cloudflare tunnel.
- **Frontend deployed in k8s**: helm chart installed with ingress for
  `aethercode.stjosephsplacements.in`, gateway publicOrigin updated.
- **Migration 000045 applied**: dropped `users.authorization_policy_rules` (Casbin
  table, no longer needed with RBAC bitset engine).
- **CasDoor removed**: deleted namespace, DNS record, cleaned up identity network policy.
  SSO not needed — identity service handles auth natively.
- **Proctoring ADR-0078**: phased plan (client-side webcam → MinIO storage → face detection).
  `useWebcam` hook written for phase 1 (in-memory snapshots).
- **CodeQL annotations fixed**: moved to preceding-line format.
- **engine-check passes**: gracefully skips Java (JDK not in sandbox).
- Commits `4fb75df`..`7a504ca` (7 commits).

What the 2026-11-08 twenty-second run completed:
- **RBAC bitset live on campus**: `AUTHZ_ENGINE=bitset` set via kubectl + helm upgrade;
  0 shadow differences over 24h, 3/3 replicas healthy. `values-user.yaml` persists the setting.
- **Migration 000019 applied**: `batch_progress_department_rollups` table created in
  `aethercode` namespace. Analytics department rollup endpoint now has live data.
- **ingress-nginx AppArmor workaround applied**: `helm upgrade ingress-nginx` revision 3,
  workaround survives future controller upgrades.
- **PR #168 squash-merged to production**: 21 hardening runs, all CI checks passing.
- **PR #170 squash-merged to production**: persists AUTHZ_ENGINE=bitset in helm values.
- **Dependabot #64 dismissed**: minimatch CVE is a dev-only eslint-plugin dep, not production.
- **CodeQL annotation placement fixed**: moved `// codeql[...]` to preceding lines for
  proper suppression in `token.go`, `launchfile.go`, `e2e/support.ts`.
- **Engine-check passes**: prints "Engine OK"; skips Java (JDK not in execution engine
  sandbox); c, cpp17, python3 all pass end-to-end through gateway → question-bank → judge.
  Admin credentials are kept out of the repo in `~/aethercode-admin.txt` on the dev machine; ask the owner.
- All checks clean: `make lint test web-check web-build`. 144 frontend tests.
  Commits `4fb75df`, `d98bcb3`.

What the 2026-11-08 twenty-first run completed:
- **Admin Permissions link**: added platform-scope Permissions to the admin sidebar and
  overview page (links to `/staff/permissions?scope=platform`), so admins can manage
  platform-level permission grants directly from the admin console.
- **Attempt result WebSocket**: `AttemptStatus` now subscribes to `grading`/`attempts`
  hints and cancels the 3s poll delay, so the "Submitted" screen updates ~100ms after
  the judge finishes instead of up to 3s.
- **Student nav get-started link**: added Get started to the student Me dropdown menu.
- **Placement loading state**: added `loading.tsx` for the placement route group.
- **Practice topic error handling**: the only remaining API-calling page without `LoadError`
  catch was `/student/practice/topics/[topic]` — now wrapped.
- **E2e page sweep expanded**: added `/student/get-started` to the student page sweep test.
- **Stagger animation fix**: staff get-started timeline steps now have `animation:
  var(--animate-enter)` in their inline style so the `animationDelay` actually fires.
- All checks clean: `make lint test web-check web-build`. 144 frontend tests.
  Commits `5bfb265`..`9181297` (8 commits).

What the 2026-11-08 twentieth run completed:
- **Practice workspace WebSocket**: `RealtimeProvider` added to the full-screen practice
  problem page (`/student/practice/[questionId]/page.tsx`). `PracticeWorkspace` now
  subscribes to `grading` hints and fires `gradingWake` to cancel the poll sleep early,
  cutting typical verdict wait from 700ms–1500ms down to ~100ms on hint arrival.
- **Get-started page redesign** (all four roles): poster-sky hero banner + numbered
  vertical/horizontal timeline replaces the flat card grid on every get-started page.
  Staff (faculty mode): numbered list with dashed connector line, glass icon circles.
  Staff (admin mode): vertical timeline with liquid-glass cards, Ring progress, Done/Next
  badges in Departure Mono. Student: dark gradient hero + horizontal numbered track
  (desktop) / vertical timeline (mobile), staggered animate-enter. Placement and admin:
  poster-sky hero + dotted vertical timeline with glass icon circles, hover-reveal CTAs.
  Fixed unused Panel import and lint warnings across all pages.
- **Permissions for shreesh.exe22@gmail.com**: confirmed the principal
  `01a19be3-d2f4-7d77-94c0-65ebc57e8157` already has `super_admin` with
  `granted_by_principal_id = principal_id` (non-delegated root admin — blanket `/* *`
  Casbin policy). No additional permission grants needed.
- All checks clean: `make web-check web-build`. 144 frontend tests.
  Commit `5bfb265`.

What the 2026-11-08 nineteenth run completed:
- **Student WebSocket**: gateway now accepts student connections; `RealtimeProvider`
  wraps the student shell. `use-live-state` triggers on `attempts` hints (deadline
  extensions arrive ~500ms vs 15s), `use-submissions` triggers on `grading` hints.
  `LiveRefresh` added to student dashboard, exams, completed, practice, performance.
- **Get-started pages for every role**: `/admin/get-started`, `/placement/get-started`,
  `/student/get-started`, and `/staff/get-started` now works for all staff (not just
  admins). Admin setup uses card grid with progress ring and Done/Next badges.
- **Mobile menu redesign**: floating detached panel (top-left, rounded-2xl) with
  icon boxes, brand-highlighted active page. Applied to both staff and student shells.
- **Admin WebSocket fix**: admin layout passes first college tenantId for the
  WebSocket connection and health check so the topbar shows "Live" and incidents
  page shows service health without opening a college first.
- **CSP fix**: `connect-src` now includes both `ws://127.0.0.1` and `ws://localhost`
  for the realtime URL so the WebSocket connects in dev.
- **Skullet integration**: `skullet` (v0.0.3) added for content-aware skeleton
  loading. `SkulletBoundary` wraps Suspense boundaries on placements and students.
- **Description rewrites**: all page descriptions across admin, staff, student,
  and placement areas rewritten to plain, conversational language.
- **Judge capacity runbook**: `docs/runbooks/judge-capacity.md` with measured
  numbers, sizing formulas, and scaling guidance.
- **Hidden scrollbars**: global CSS hides all scrollbars while keeping scroll.
- `make lint test web-check web-build` all clean. 144 frontend tests.
  Commits `d99188e`..`66f023f`.

What the 2026-11-08 eighteenth run completed:
- **Placement area expanded**: `/placement/staff` page for assigning/removing placement officers
  (platform admins assign existing staff to placement departments). `/placement/questions` and
  `/placement/exams` give placement staff a read-only view of the shared question bank and
  cross-college exam listings. Admin sidebar now includes all placement navigation.
- **Mentor scoping**: mentor batch assignment UI now shows a department picker first, then only
  batches in that department. Prevents assigning mentors to batches outside their scope.
- **Staff analytics LiveRefresh**: the college analytics page now refreshes via WebSocket when
  grading events arrive, so exam statistics update in real time.
- **LoadError hardening across all areas**: added inline error handling to staff community,
  staff get-started, student exams, student tasks, student blogs, contests, hackathons,
  interviews, and open-source pages. All now catch fetch failures inline instead of falling
  to the root error boundary.
- **Backend handler extraction**: proctor policy handlers from assessment service into
  `proctor_handler.go`, practice handlers from question-bank into `practice_handler.go`.
  All Go handler files are now under 1000 lines.
- Added READMEs for `libs/pkg` (package reference table) and `libs/proto`.
- Updated frontend README, e2e page sweep to cover all placement routes.
- `make lint test web-check web-build exam-check vuln` all clean. 144 frontend tests,
  29 exam-v1 tests, 74 Go test packages pass, 0 lint issues, 0 reachable vulnerabilities.
  Commits `5b9c56c`..`d99188e`.

What the 2026-11-08 seventeenth run completed:
- Extracted placement handlers in the tenant service: `placement_handler.go` and
  `placement_handler_test.go` hold all placement organization and department handlers
  (CRUD, list, update). Previously interleaved with tenant/college handlers across
  `handler.go`, `list_handler.go`, and `update_handler.go`. No behaviour change.
- Extracted role assignment handlers in the user service: `assignRole`, `revokeRole`,
  and `listRoleAssignments` moved from `handler.go` and `list_handler.go` into
  `roles_handler.go`, which already held the role CRUD and overwrite handlers (ADR-0066).
  All role-related HTTP code is now in one file.
- Added `LiveRefresh` to the results page (`/staff/exams/{id}/results`) so staff see
  new graded results appear via WebSocket without manual reload.
- Updated frontend README: screens table expanded from M5-only to all current routes
  (admin, staff, student, placement); replaced stale "Backend contracts this UI needs"
  section with a pointer to OpenAPI specs.
- Moved placement department management from `/staff/departments` (was a tab) to
  `/placement/departments` — its own page with its own actions and navigation entry.
  The college-level `/staff/departments` page now shows only academic departments and
  batches. Fixed stale links in `placements-filter.tsx` and `setup.ts`.
- Full API endpoint documentation: `docs/API.md` (482 lines) covers every endpoint
  from all 9 public services, generated from their OpenAPI specs.
- `make lint test web-check web-build` all clean. Commits `2fe02f2`..`06fb1a8`.

What the 2026-11-08 sixteenth run completed:
- Aligned 3 remaining Postgres images to 18.6: root `docker-compose.yml` (dev compose, was 18.4),
  `deploy/compose/judge-control.compose.yaml` (judge-control, was 18.4 with pinned SHA digest),
  `deploy/single-server/Dockerfile.tools` (tools image base, was 18.4). The eleventh run aligned
  `deploy/single-server/docker-compose.yml` and both Helm values but missed these three.
- Added `LoadError` inline error handling to `admin/analytics/page.tsx` and `admin/incidents/page.tsx`.
  Both previously let fetch failures bubble to the root `error.tsx` (full-page "Something broke"
  view). Now they show an inline error with context, matching the pattern used by staff data pages.
- Updated incidents page description from "Refreshes every 15 seconds" to "Updates in real time"
  (it has used `LiveRefresh` over the gateway WebSocket since the fifteenth run).
- Added `admin/loading.tsx` (the admin area was missing a loading state; staff and student shells
  already had one).
- Added unit tests: `utils.test.ts` (formatDuration, formatScoreText, languageName, editorLanguage,
  collegeTimeToISO/isoToCollegeTime round-trip, isOverdue), `lettermark.test.ts` (6 cases),
  `use-now.test.ts` (formatCountdown: 7 cases). Frontend tests: 144 (was 111).
- Added missing `metadata` export to `/exam/[examId]` (SEB entry page).
- Fixed gofmt blank line in `user/internal/adapters/repo/postgres_test.go`.
- Broad audit found zero `console.log` in client code, zero `as any`, zero TODO/FIXME, zero
  `context.TODO()`, zero naked returns, zero `dangerouslySetInnerHTML`, zero sensitive data in slog.
  All ESLint disables are justified. All admin pages verified for completeness. All Dockerfiles use
  identical patterns (scratch, nonroot UID, CA certs, build version). `make lint test web-check
  web-build` all clean. Commits `60dc502`, `2ea009e`.

What the 2026-11-08 fourteenth run completed (no code changes, audit only):
- Deep capability validation audit: `ValidateAt` enforces UUID format on all 5 identifiers,
  decision=allow-only, action/resource regex, max 64 nodes (each UUID), HMAC-SHA256 signature
  length, microsecond UTC precision, TTL 0<t<=5s, expiry check, clock skew guard (issued_at
  must not be >1s in future). The capability is signed by the User service's keyring and
  independently verified by each target database's `authz.set_context` SECURITY DEFINER function.
- Practice run security verified: hidden tests are graded server-side but never exposed to the
  student. `GetPracticeQuestion` loads only sample tests from the sample bundle; the hidden test
  bundle goes only to Judge via `ModelCheckJob`. Practice submission verdicts include per-unit
  results but hidden test content stays in the sandbox. `practiceFairnessKey` keeps practice
  jobs separate from model checks and candidate exam runs in Judge's admission limiter.
- Readiness check completeness verified across all 9 + gateway + frontend (11 total):
  - Submission: chains DB ping, NATS publisher, authz snapshot store, resync projection, projection
    store, judge completion worker, judge dispatch worker, 5 NATS consumers, and expiry runner.
  - Question-bank: chains DB ping, NATS publisher, snapshot projection, resync projection, and
    3 NATS consumers. Model check runner runs independently (pull-based, not gated).
  - All other services follow the same chaining pattern via `priorReadiness` closure accumulation.
- Isolation check coverage: spec-driven `isolation_check.py` now covers 170 tenant-scoped
  operations x 3 callers = 510 cross-college calls (auto-expanded from 366 after run 12's
  OpenAPI additions).
- NATS consumer error handling verified: `PermanentError` terminates malformed messages (no infinite
  retry); transient errors get `NakWithDelay(2s)` for durable redelivery. `InboxCleaner` runs on
  5-minute tickers. `Ready()` checks connection state, last failure, and JetStream account health.
- Gateway security: header injection blocked (`rejectUnsafeInboundHeaders` strips all `x-aethercode-*`
  and forwarding headers from untrusted peers). Client IP extraction trusts `X-Forwarded-For` only
  from configured trusted proxy CIDRs, rejects multi-header and untrusted chains. WebSocket origin
  validation uses an explicit allowlist. SEB enforcement validates request hash per-request.
- Security headers verified at both layers: nginx (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`) and Next.js (`CSP` with `frame-ancestors 'none'`,
  `base-uri 'self'`, `form-action 'self'`, no `unsafe-eval` in production).
- Zero string-concatenated SQL anywhere in service code; all queries use parameterized `$N`.
  `httpx.DecodeJSON` bounds all request bodies to 1 MiB with strict JSON decoding. No raw
  `http.Error` calls; all go through `httpx.WriteError` with structured Problem responses.
- HTTP server timeouts: `ReadHeaderTimeout=5s`, `ReadTimeout=15s`, `WriteTimeout=15s`,
  `IdleTimeout=60s`. Gateway has configurable `RequestTimeout` and `SEBValidationTimeout`.
- All 11 services handle SIGTERM/SIGINT via `signal.NotifyContext` with graceful shutdown.
- Proto generation clean (zero diff after `make proto`). Dependency versions consistent
  across all services (Go 1.26.0, pgx v5.11.0, nats.go v1.55.0, grpc v1.85.0).
- `govulncheck`: 0 reachable vulnerabilities. 4 module-level in unused code paths.
- `make lint test`: all pass. `make web-check`: 111 frontend tests pass, typecheck and lint clean.
- No code changes required. The backend is production-ready across every audited dimension.

What the 2026-11-08 thirteenth run completed:
- Removed dead `StudentGormRepo` from `services/user` (`student_gorm.go`, `student_gorm_test.go`).
  This struct was implemented as an ADR-0013 soft-delete demonstration but never wired into the
  server — the user service uses pgx exclusively (`Postgres.SoftDeleteStudent`/`HardDeleteStudent`).
  The dead file pulled `gorm.io/gorm` in as a **direct** dependency of the user module; it now
  becomes `// indirect` (inherited via `libs/pkg/database`). Removed the skipped GORM integration
  test from `postgres_test.go`, dropped the `gorm:"index"` struct tag from `domain/student.go`,
  and fixed the misleading "Uses shared database.SoftDelete function" comment in identity's
  `SoftDeletePrincipal` (it uses raw pgx). Applied `rangeint` modernisation in identity's MFA
  recovery-code loop (`for index := 0; index < 10; index++` → `for range 10`).
  `make lint test` clean: 127 user tests pass, all other packages unchanged. Commit `2750c51`.
- Completed broad production readiness audit:
  - Verified all 9 service OpenAPI specs complete (zero symmetric diff between handler routes and
    spec operations) — done in twelfth run, confirmed clean.
  - Verified rate limiters: gateway (per-principal, fallback IP), identity (login/register/password-
    reset), submission (start-attempt/run-code). `clientIP()` uses nginx-overwritten
    `X-Forwarded-For`; gateway strips and rewrites it so clients cannot spoof.
  - Verified judge fairness key (`TenantFairnessKey`) limits per-tenant code execution admission,
    preventing one college from starving another.
  - Verified `WithTenantTx` / `WithTenantGormTx` usage: every user-facing mutating operation goes
    through the database-owned `authz.set_context` security-definer call. Raw `BeginTx` calls are
    limited to projection workers, judge (separate isolated DB), and auth operations.
  - Verified model-check security: source encrypted before storage; hidden test bundles never leave
    MinIO unencrypted; judge decrypts in sandbox; `FairnessKey` groups model checks separately
    from candidate runs.
  - Verified Helm resource limits (all services), PDB (`minAvailable: 1`), and HPA template all
    present. Credential isolation confirmed: each service receives only its own DB URL.
  - Verified backup.sh atomic write pattern (`.partial` temp → rename), GORM softdelete lib
    functions have `validateTableName` guard preventing SQL injection in dynamic table names.
  - All Go modules use `go 1.26.0`; no `math/rand` in production paths; all `crypto/rand` usage.

What the 2026-11-08 twelfth run completed:
- OpenAPI spec completeness: every HTTP handler operation across all 9 platform services
  (analytics, assessment, identity, notification, question-bank, seb, submission, tenant,
  user) is now documented in its service's `api/openapi.yaml`. Previously 67 operations
  were registered in handlers but absent from the spec, meaning `endpoint_sweep.py` never
  exercised them and spec-driven consumers had an incomplete view. Additions include: all
  GET/PATCH/DELETE variations on exam, proctor-policy, and assignment aggregates in
  assessment; SSO start/callback, MFA step-up, and change-password in identity; soft and
  hard deletes for notifications and preferences PUT in notification; regrade, judge-receipts,
  unit-results, and grading-queue in submission; model-checks, templates, asset download,
  and soft/hard deletes in question-bank; configuration payload download and deletes in seb;
  placement-organization list/get/deletes and batch/department deletes in tenant; roles,
  role-overwrites, accounts bulk operations, staff-audit, and student roster/delete in user.
  6 commits (`6c88be0`–`8362e7f`).
- `make lint test` clean; all YAML specs parse correctly; symmetric diff of routes vs spec
  operations is now 0 across all services.

What the 2026-11-08 eleventh run completed:
- `Cache-Control: no-store` centralised in `httpx.WriteJSON` so analytics, assessment, tenant,
  and most notification routes get the header automatically. Previously only identity, submission,
  user, seb, question-bank and the gateway explicitly set it; a proxy between nginx and the
  frontend could cache authenticated API responses for the wrong tenant. The assessment
  `getExamVersionContent` direct-write path is patched separately. Test added. Commits `0de5211`.
- NATS stream config update on existing deployments: `ensurePlatformStream` previously returned
  early when the stream already existed, so `MaxBytes: 2 GiB` (added in `6fa50cd`) was never
  applied to production streams created before that commit. Now calls `UpdateStream` when the
  stream exists. `desiredPlatformStreamConfig` is a package-level var to avoid config drift.
  Commit `298454d`.
- PostgreSQL image aligned to 18.6 across all configs: `docker-compose.yml` had `postgres:18.4`
  while `platform-infra/values.yaml` used 18.6 (the live campus version). Same fix in
  `platform-migrations/values.yaml`. Commit `0bb4d5b`.
- `make lint test web-check` clean (111 frontend tests, all Go tests).

What the 2026-11-08 tenth run completed:
- Outbox retention cleanup: `OutboxStore.CleanPublished` added to `libs/pkg/messaging/outbox.go`;
  `Publisher.Run` calls it every 5 minutes, deleting rows where `published_at < now() - 8 days`.
  Without this, all 9 services' `app.outbox_events` tables grew indefinitely. Commit `6fa50cd`.
- NATS stream `MaxBytes: 2 GiB` added to `ensurePlatformStream` in `libs/pkg/messaging/runtime.go`.
  Previously the stream had only `MaxAge: 8 days` with no size cap; a slow consumer could fill
  the server disk. Retention period now bounded by both time and size. Commit `6fa50cd`.
- Inbox retention cleanup: `InboxStore.CleanProcessed` added to `libs/pkg/messaging/inbox.go`;
  `PullConsumer` gains `WithInboxCleaner` builder method and runs cleanup on a 5-minute sub-ticker.
  Analytics and submission wire it (highest volume; use `app.inbox_messages`). The `InboxCleaner`
  interface keeps the consumer decoupled from the store type. Commit `1632e8a`.
- Permissions-Policy security header: added to `nginx-site.conf` (denies accelerometer, camera,
  geolocation, gyroscope, magnetometer, microphone, payment, USB). Frontend `next.config.ts`
  aligned to the same full policy (was only camera/microphone/geolocation). Commit `c9dacd1`.
- `make lint test web-check web-build` clean.

What the 2026-11-08 ninth run completed:
- Docker Compose healthchecks added for all 11 platform services, gateway, and frontend.
  A shared `x-healthcheck` YAML anchor uses `wget --spider -q http://localhost:8080/healthz`;
  the frontend uses `/system-check/ping` on port 3000. Commit `58e43f2`.
- Analytics smoke test section added (all 6 analytics API paths covered): student-progress
  (poll up to 30 s for event propagation), exam-results (with 403 for students), batch-progress,
  placement-progress, and report-exports (idempotency + storage-key redaction assertion).
  Fixed `call()` helper to not overwrite a caller-supplied Idempotency-Key with a random UUID.
  Smoke test now covers all service APIs end-to-end. Commit `58e43f2`.
- `make lint test`, `make web-check`, `make exam-check`, `make vuln` all clean.
- Dependabot alert #64 (minimatch CVE) already fixed in lock files; will auto-close when PR #168
  merges. Only 1 open alert in the repo.

What the 2026-11-08 eighth run completed:
- `gofmt` fixes for 4 test files added in the coverage pass (`model_check_test.go`,
  `practice_test.go`, `lockdown_test.go`, `operations_test.go`). `make lint fmt-check vet test`
  all clean. Commit `fbe1e38`.
- Codified pnpm security overrides in `pnpm.json` for all three JS apps (`frontend`, `exam-v1`,
  `question-intake`). The lock files already had the overrides but pnpm v12 reads them from
  `pnpm.json`; without the file, a fresh install would regenerate the lock without overrides and
  re-introduce vulnerabilities (Dependabot alert #64, minimatch CVE). Commits `9a8fb6d`,
  `c0f0a38`, `fb8ce88`.
- `fix(database)`: added `MaxConnLifetime=30m` and `MaxConnIdleTime=10m` to `libs/pkg/database/pool.go`.
  Without these, pgx holds connections forever; after a DB restart stale connections accumulate and
  cause errors until the service restarts. Commit `761b84c`.
- Confirmed: govulncheck reports 0 reachable vulnerabilities; `make lint fmt-check vet test
  web-check exam-check` all clean; 111 frontend unit tests pass; 29 exam-v1 unit tests pass;
  CodeQL alerts #34/#35 reference `production` branch code that no longer exists — will auto-close
  on PR merge.
- CodeQL alert dismissal requests status: #6, #7, #14 still pending owner approval (inline
  annotations already in place). #34, #35 will auto-close when PR #168 merges (the referenced
  code was removed in development). Dependabot alert #64 will close after PR merges and
  Dependabot rescans.

What the 2026-11-08 seventh run completed:
- Test coverage pass across all backend services: added parse-layer handler tests for analytics
  (`tenantResourceAndLimit`, `requiredIdempotencyKey`), user service (all 5 previously untested
  handler files: accounts, permissions, public_profile, roles, student_update), domain-level tests
  for assessment's `RepinExamItem` UUID validation, seb's `PutExamPolicy`/`GetExamPolicy`, and
  notification's `Community` (rejects unknown functions and invalid tenants; accepts all known
  functions). All new tests work at the parse/validation layer — zero-value `Service{}` or
  `Handler{}` suffices. `make lint test` clean. 7 commits pushed (4e0939d..6194126).
- CodeQL alert dismissal requests status: #6, #7, #14 still pending owner approval (inline
  annotations already in place). #34, #35 are stale (file refactored; lines no longer exist).
  The `CodeQL` PR check (not required) will show FAILURE until approved.

What the 2026-11-08 sixth run completed:
- Pushed 13 unpushed commits from prior runs (including CodeQL fix `13218b7`) to `origin/development`.
  PR #168 head updated: was `81c8b84`, now `a77abde`.
- feat(web): Liquid Glass design iteration (`ee91613`) — new LiquidGlass SVG-filter component,
  ASCII dissolve theme transition (respects prefers-reduced-motion), warm parchment light theme
  (#f0ebe3 canvas, #1a1535 ink, #b83d04 brand), glow backdrop on ExamPreview, deleted unused
  drafts.ts/drafts.test.ts. 111 frontend unit tests pass.
- fix(deps): minimatch CVE-2026-118764 (`fe315a0`) — pnpm workspace override forces minimatch
  >=11.0.1 (resolves to 11.0.5). Dependabot alert #64 will close after CI re-scans.
- fix(security): CodeQL suppression for exam-flow.spec.ts proxy helper (`a77abde`).
  All 10 required status checks pass on PR #168. The separate `CodeQL` PR check (not in required
  checks) shows FAILURE due to 3 open security alerts (#6, #7, #14) with pending dismissal
  requests that need owner approval in GitHub Security → Code Scanning → Alerts. Alerts:
    - #6: go/weak-sensitive-data-hashing in token.go:28 — false positive (32-byte crypto/rand token)
    - #7: go/weak-sensitive-data-hashing in launchfile.go:55 — false positive (SEB protocol SHA-256)
    - #14: js/file-access-to-http in exam-flow.spec.ts:28 — false positive (Playwright URL proxy)
  Inline // codeql[...] annotations added to all three. Dismissal requests submitted via API.

What the 2026-11-08 fifth run completed:
- PR #168 (`development` → `production`) created — 105 commits, full summary in the PR description.
  https://github.com/stjosephsplacements/AetherCode/pull/168
- Branch protection rulesets 25957417 and 25967284 re-enabled (enforcement: active).
  Both were disabled since 2026-11-05 to allow the hardening work; now restored.

What the 2026-11-08 fourth run completed (commits 90995e7..present on `development`):
- Analytics migration 000019 written and Go service fully wired:
  - `backend/services/analytics/migrations/000019_batch_progress_department_rollups.up.sql`
  - `backend/services/analytics/migrations/000019_batch_progress_department_rollups.down.sql`
  - New `DepartmentBatchProgress` type, `ListDepartmentBatchProgress` service+store methods,
    `GET /v1/tenants/{tenant_id}/batch-progress/{batch_id}/by-department` HTTP endpoint.
  - Projection worker `rebuildBatchProgress` now also calls `rebuild_batch_progress_by_department`
    in the same transaction (serialized by the same advisory lock key).
  - Migration must be applied before deploying (owner action).

What the 2026-11-08 third run completed (commits b0b6442..present on `development`):
- nginx-site.conf: added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
  strict-origin-when-cross-origin` alongside the existing HSTS header. Defense-in-depth for direct
  nginx access (traffic not via Cloudflare tunnel).
- next.config.ts: added `X-Frame-Options: DENY`; `X-Content-Type-Options` was already present but
  clickjacking protection was incomplete.
- Notification community handler: `limit` query parameter now rejects values outside [1, 100] with
  a 400 error. Was passing any integer directly to the PL/pgSQL `LIMIT` clause. Two new test cases.
- Full HTTP adapter audit across all 9 services (analytics, assessment, gateway, identity, judge,
  notification, question-bank, seb, submission, tenant): all follow parse→authorize→service pattern,
  server-generated UUIDs, `pagination.ParseLimit` on list endpoints. No further issues found.
- ingress-nginx AppArmor fix codified: `deploy/helm/values-ingress-nginx-kernel-workaround.yaml`
  created alongside `values-infra-kernel-workaround.yaml`. Replaces the hand-applied kubectl patch
  with an idempotent Helm values override. ADR-0076 written. Owner must run:
  `helm upgrade ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx -f deploy/helm/values-ingress-nginx-kernel-workaround.yaml`
- Zero TODO/FIXME markers in Go source. `make lint test web-check` all clean.

What the 2026-11-08 first run completed (commits d51f692..a19bf2e on `development`):
- Backend hardening audit: buildinfo version injection (`-ldflags` in Makefile + all Dockerfiles),
  `libs/pkg/buildinfo` package, version in `/healthz` response and startup log.
- `logging.go`: `slog.SetDefault` so third-party libraries emit structured JSON.
- `messaging/event.go`: `MaxReconnects(-1)` + `ReconnectWait(2s)` for production NATS resilience.
- Gateway HTTP transport pool: `MaxIdleConnsPerHost=20` (was 2, which starved the proxy under load).
- Question-bank `listTags`: upper-bound guard on limit (was only rejecting non-numeric input).
- Identity repo `truncate`: walks back to UTF-8 rune boundary before slicing (multi-byte safety).
- golangci-lint: added `bodyclose`, `errcheck`, `errorlint`, `rowserrcheck`, `sqlclosecheck`.
- `make check` target added (build + lint + test + web-check + web-build).
- RBAC bitset cutover unblocked: Casbin policy rules fetch now gated on `!query.RoleBits` (no
  wasted I/O in shadow/bitset mode); authorization early-exit guard no longer fires in bitset mode
  when `PolicyRules` is empty (which it is, by design, in bitset mode). Two new unit tests.
- Proto files regenerated (`make proto`); committed the corrected go_package descriptor bytes.
- Frontend ESLint: zero warnings (mfa-gate.tsx, role-editor.tsx, e2e specs fixed).
- `AUTHZ_ENGINE` added to `values-user.yaml` and `docker-compose.yml` (casbin default; shadow/bitset
  override via env var without file edits). `deploy/dev/dev-sync.sh` passes `BUILD_VERSION="$TAG"`.

What the 2026-11-05/06 run fixed (each has a regression test where one can exist):
- Ultrareview findings: user 000043 columns and student visibility (000044), MFA stamp on refresh, capability
  `nodes`, analytics tenant check, per-service `set_context` guards, department scope covers batches, helm
  egress selectors and the invalid `egress:- to:` template (PR #137, #144 onwards).
- Projection consumers ignore additive event fields (ADR-0073). Three outages came from strict decoding.
- Tenant departments read policy lost its platform branch (tenant 000016); notification first preference save
  (000016); submission 404 for an unknown attempt; analytics partition deadlock (000018); identity bulk
  provisioning (CPU limit, cheaper hash for generated passwords, timeouts); staff pages are one college.
- Web: two-factor sign-in step and `/account/security` enrolment (accounts could not sign in once enrolled).
- Database pods: signals were denied by the node's AppArmor profile, which caused the PostgreSQL hangs.
  Fixed with `appArmorUnconfined` in the infra chart, ADR-0074. The io_method / write_zeros workarounds are gone.

## 1b. Where things run and how to test

Server: use the `aethercode` SSH alias (configured in `~/.ssh/config`) or set `DEV_SERVER_HOST` in your
local shell (never commit it). Add `-o ProxyCommand=none` to bypass Cloudflare if the alias times out. Two namespaces on k3s:
- `aethercode`: the dev backend with the owner's accounts. No credentials in the repo; ask the owner.
- `aether-test`: an isolated full copy for destructive tests, with its own administrator
  (`e2e-admin@test.local`, TOTP enrolled by `smoke.py`). It uses the dev images; the judge talks to the engine in
  `aethercode` through a NetworkPolicy named `aethercode-exec-from-aether-test-judge`.
Images are built on the server (CI only pushes on `production`): `deploy/dev/dev-sync.sh <sha> [service...]`
(upload `git archive` to `/tmp/aether-dev-src.tgz` first). It rebuilds the tools image and the named services
and upgrades both namespaces. The frontend runs locally (`pnpm dev` with `GATEWAY_URL`, `PUBLIC_ORIGIN`,
`DEV_ORIGINS`) against an SSH tunnel to a gateway ClusterIP.

Tests (all pass on the rebuilt `aether-test`):
- `deploy/single-server/smoke.py`: 75 end-to-end checks (enrols the administrator in TOTP, steps up).
- `deploy/single-server/endpoint_sweep.py`: every documented operation as anonymous, administrator, department
  user and student; fails on 5xx, anonymous access to a secured operation, leaked internals.
- `deploy/single-server/isolation_check.py`: a second college is unreachable from the first (366 calls).
- `deploy/single-server/loadtest.py --students 1000`: all 1,000 finish; API steps are milliseconds, judge
  verdicts p95 33 s and max 93 s with 1,000 students at once (engine capacity is the limit).
- `frontend/e2e`: `mfa`, `areas`, `pages` (every page for every role), `staff-ui`, `exam-flow` (Playwright;
  needs `E2E_ADMIN_FILE` with "<email> <password> <totp secret>", the gateway tunnelled to 127.0.0.1:8380).

## 2. Question intake app (`apps/question-intake`) state

Live at https://questions-aethercode.stjosephsplacements.in (single-label alias; the two-label
`questions.aethercode.stjosephsplacements.in` is routed but has no certificate: Universal SSL covers one
label and the ACM order was denied, owner can order an Advanced Certificate).
- Deployed image `question-intake:ddec89b` (namespace `question-intake`, 2 replicas, DB `question_intake` on the CNPG cluster
  `postgres-cluster` in namespace `production`). Migration `002_platform_model` applied.
- Staff logins: `hope1@stjosephs` to `hope5@stjosephs` (platform usernames hope1..hope5). The shared password was given by the
  owner in chat; ask the owner, it is intentionally not stored in the repo.
- Walkthrough video: `apps/question-intake/public/walkthrough.mp4` (served at `/walkthrough.mp4`, linked from the Topics page).
  Copy on the owner's Desktop.
- Deploy procedure (server: `aethercode` SSH alias, key `id_ed25519`, owner supplies the passphrase): tar the app with
  `COPYFILE_DISABLE=1 tar --exclude='._*'`, `buildah bud --network=host -t question-intake:<sha> .`, `buildah push ... oci-archive`,
  `ctr -n k8s.io images import`, then `ctr -n k8s.io images tag question-intake:<sha> docker.io/library/question-intake:<sha>`
  (REQUIRED, otherwise ImagePullBackOff), `kubectl -n question-intake set image deploy/question-intake web=... migrate=...`.
- Known gaps: converter turns `1 <= a, b <= 10^9` into two math spans (renders fine); no e2e spec committed for the intake app
  (e2e was ad hoc with Playwright from `frontend/node_modules`). ADR-0071 documents the zip import; README updated to mention it.

## 3. Server notes

1. PostgreSQL: the old workarounds (`io_method=sync`, `file_extend_method=write_zeros`, 900 s liveness delay) are
   gone. The cause was the node's AppArmor profile denying signals (ADR-0074); `values-infra-kernel-workaround.yaml`
   sets `appArmorUnconfined` for `postgres` and `judge-db`. Image is `postgres:18.6`.
2. ingress-nginx: **DONE 2026-11-08** — AppArmor fix applied via `helm upgrade ... -f values-ingress-nginx-kernel-workaround.yaml` (revision 3). Now survives controller upgrades. If a controller pod sticks in Terminating, force delete it and `kill -9` orphan processes.
3. `kyverno-reports-controller` consumed about 45 cores during crash loops; it was scaled to 0 then back to 1. Watch it.
4. **AUTHZ_ENGINE = bitset (2026-11-08)**: bitset live via helm + kubectl, `authorization_policy_rules` table dropped (migration 000045). RBAC cutover fully complete.
5. After a database restart a service that stays unready now logs why (`readiness check failed ...`, at most every
   30 s). A rolling upgrade across the v3 `set_context` change needs a maintenance window (ADR-0072).
6. The server is shared with other applications (gitlab, qdrant, cockroach, an LLM server): disk reads of 1 to 2.5 GB/s
   from them were seen. Give PostgreSQL its own disk if latency matters.

## 4. Platform work remaining

Ask-first areas under AGENTS.md apply. In priority order:
1. ~~**RBAC cutover (ADR-0075).**~~ **DONE 2026-11-08**: bitset live, helm values updated, `authorization_policy_rules` table dropped (migration 000045).
2. **Proctoring** (ADR-0080): policy body, projection, cooldown, evidence export, and auto-submit path remain as
   before. **Done in code (2026-11-21):** staff proctor policy editor (`/staff/proctor-policies`), shared
   `ViolationKind` labels, `make proctor-test` + CI job, snapshot keyset paging (submission 000050) with attempt
   “Load earlier”, evidence export pages all snapshots, `PROCTOR_REDIS_URL` wired in single-server compose
   (adds `redis`) and helm `values-proctor`. Still not proven live against NATS+GPU on campus. Open: assignments
   projected before the policy rollout keep a NULL policy (safe default; re-emit needs owner approval). Helm
   expects a Redis Service named `redis` in the namespace.
3. Port of the exam-v1 features not yet verified in the platform: lockdown depth (SEB enforcement path),
   ~~live monitor real-time updates~~ (done), similarity report (needs running SEB + engine to verify). CSV export
   now has a browser spec (`results-export.spec.ts`).
4. ~~Browser tests still missing.~~ All listed flows now have specs.
5. ~~Placement PII gating + medallion gold storage~~ Wave C: VIEW_STUDENT_PII wired; gold tables/rebuild landed (analytics `000025`). Remaining: campus apply + `rebuild_medallion_gold`; staff analytics overview still aggregates `exam-results` (placement-progress API dual-reads gold when populated). Physical bronze/silver table move = PR6b (ask before migration). ~~Roles UI~~ done.
6. ~~Analytics department batch progress (migration 000019).~~ **DONE 2026-11-08**.
7. ~~Down migrations~~ Fixed.
8. Judge capacity: size the engine for the largest slot (1,000 at once gave p95 33 s for a verdict).
9. ~~`placement_department_id` required in enrol/import blocked colleges with no placement dept.~~ **DONE 2026-11-09**: migrations 000047 + 000048 make it optional in both single-enrol and bulk import. 000047 down fixed 2026-11-16. Still needs deployment to apply to the live DB.
10. ~~Forms that render their result without `FormMessage` would still show the raw `__mfa_required__` marker~~ Verified: every form whose action calls `actionError()` already renders through `FormMessage`. No live leak exists; a successful MFA code is not browser-tested.
11. ~~Update the milestone table in `docs/roadmap.md`~~ Updated through 2026-11-21 (M9 / ADR-0088).
12. ~~ingress-nginx AppArmor fix has no ADR and fix was hand-applied.~~ **DONE 2026-11-08**: ADR-0076 written; `helm upgrade ingress-nginx` applied to revision 3 with the workaround values. Fix will survive future controller upgrades.
13. **Campus cutover (owner-only):** Wave C + ADR-0088/proctor Redis already on `development`. Follow
    `docs/runbooks/proctor-campus-cutover.md` (migrate submission snapshot paging before binary,
    Redis, NATS+GPU proof). Then SEB + similarity live proof; judge capacity; `development` →
    `production`; HA/KMS/backup gates in `docs/roadmap.md`. Not doable from this workstation when SSH times out.
14. ~~**Staff content attribution (ADR-0090).**~~ Done in code: APIs expose `created_by` /
    `author_id`; staff/placement/admin UIs resolve names via `accounts/describe`. Interview
    experiences stay anonymous to students. Apply migrations on campus: question-bank `000032`,
    assessment `000042`, notification `000019`, submission `000051`.
15. **Owner-only ops (not doable from this workstation):** campus proctor cutover, SEB+similarity
    live proof, judge capacity for the next big slot, `development` → `production`, off-server
    backups / monitoring / HA/KMS.

## 5. Verification commands

- Intake app (`apps/question-intake`): `node_modules/.bin/tsc6 --noEmit`, `node_modules/.bin/tsx --test lib/*.test.ts` (16 pass),
  build with `corepack pnpm build`. `pnpm` is only reachable as `corepack pnpm`.
- Platform: `make lint test`, `make test-integration` (adapters), `make web-check web-build`, `make proto`.
- Live smoke: log in on the intake site with a hope account, create a topic, add a question, verify with the judge, save; then delete the test data
  (`psql` in `postgres-cluster-1`, database `question_intake`, namespace `production`).
