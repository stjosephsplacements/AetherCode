# Architecture decision records

Each decision is a numbered file; new ones start from [the template](0000-template.md). Superseded decisions stay, with their status updated.

| ADR | Decision |
|---|---|
| [0001](0001-monorepo-hexagonal.md) | Go workspace monorepo with hexagonal services |
| [0002](0002-database-per-service-rls.md) | Database per service with local row-level security |
| [0003](0003-nats-outbox.md) | NATS JetStream with transactional outbox and inbox deduplication |
| [0004](0004-central-casbin-authz.md) | Central typed Casbin authorization decisions |
| [0005](0005-platform-postgres-ha.md) | Three-node India-hosted PostgreSQL HA topology |
| [0006](0006-signed-authz-context.md) | Signed authorization context for local RLS |
| [0007](0007-india-residency-retention.md) | India-only residency and tenant-configurable retention |
| [0008](0008-judge-persistence-boundary.md) | Isolate Judge wrapper persistence from the execution engine |
| [0009](0009-judge0-gvisor-compatibility-gate.md) | Block Judge0 promotion until gVisor isolation is proven (superseded by 0060) |
| [0010](0010-judge-control-plane-ha.md) | Use independent HA control-plane and queue clusters for Judge |
| [0011](0011-assignment-revocation-cancellation.md) | Assignment revocation cancels nonterminal candidate work |
| [0012](0012-gateway-seb-enforcement-boundary.md) | Fail-closed Gateway and SEB enforcement boundary |
| [0013](0013-soft-delete-architecture.md) | Soft Delete Architecture |
| [0014](0014-evaluation-bundle-format.md) | Evaluation bundle JSON format and per-test-case object encryption |
| [0015](0015-judge-per-unit-result-visibility.md) | Carry per-unit Judge results on the completion ingress, not the platform event |
| [0016](0016-lean-exam-app-for-first-launch.md) | Lean exam app for the first graded launch |
| [0017](0017-go-platform-as-the-only-backend.md) | The Go platform is the only backend |
| [0018](0018-piston-engine-for-cgroup-v2-hosts.md) | Piston engine for cgroup v2 hosts |
| [0019](0019-administrator-provisioned-accounts.md) | Administrator-provisioned accounts |
| [0020](0020-staff-author-the-global-question-bank.md) | College staff author the global question bank |
| [0021](0021-candidate-runs-return-sample-output.md) | Candidate runs return sample-test output |
| [0022](0022-exam-lockdown-with-safe-exam-browser.md) | Exam lockdown with Safe Exam Browser |
| [0023](0023-candidate-paper-and-self-endpoints.md) | Candidate paper and self endpoints |
| [0024](0024-web-frontend-sessions-and-proxy.md) | Web frontend sessions and gateway proxy |
| [0025](0025-per-question-submit-and-custom-input.md) | Per-question submit, best score and custom input |
| [0026](0026-placement-department-assignments.md) | Exams assigned to a placement department |
| [0027](0027-exam-day-operations.md) | Exam-day operations: release, extra time, announcements, live monitor |
| [0028](0028-aethercode-execution-engine.md) | The AetherCode Execution Engine runs all platform code |
| [0029](0029-staff-attempt-review.md) | Staff review of an attempt |
| [0030](0030-lab-networks.md) | Lab networks on the exam lockdown policy |
| [0031](0031-similarity-report.md) | Code similarity report |
| [0032](0032-question-export-import.md) | Question export and import |
| [0033](0033-model-solution-checks.md) | Model-solution checks and per-client Judge completions |
| [0034](0034-question-pools.md) | Question pools |
| [0035](0035-multiple-choice-questions.md) | Multiple-choice questions |
| [0036](0036-replace-issued-passwords.md) | Users replace passwords staff issue |
| [0037](0037-exam-integrity.md) | Exam integrity: fullscreen, paste guard and flags |
| [0038](0038-released-test-verdicts.md) | Released results show test verdicts |
| [0039](0039-regrade.md) | Regrade with a corrected question version |
| [0040](0040-move-assignment-window.md) | Moving an assignment's window after publication |
| [0041](0041-practice-problems.md) | Practice problems and the question audience |
| [0042](0042-single-sign-on.md) | Single sign-on through the college's ZITADEL |
| [0043](0043-staff-operations-views.md) | Staff operations views: analytics, grading queue, audit log, roles |
| [0044](0044-question-review.md) | Question review before use |
| [0045](0045-college-branding.md) | College branding as deployment configuration |
| [0046](0046-staff-try-an-exam.md) | Staff try an exam as a student |
| [0047](0047-publish-needs-a-passing-model-solution.md) | A coding question is published only after a model solution passes |
| [0048](0048-community-content.md) | Community content in the notification service |
| [0049](0049-kubernetes-deployment.md) | Kubernetes deployment |
| [0050](0050-realtime-gateway-websocket.md) | Realtime updates over a gateway WebSocket |
| [0051](0051-question-authoring-flow.md) | Question authoring is a guided flow; languages come from the service |
| [0052](0052-question-categories-and-tags.md) | Questions are filed by category, told apart by difficulty, and described by tags |
| [0053](0053-deleting-what-staff-create.md) | Staff can delete what they create, only while nothing depends on it, and every delete is logged |
| [0054](0054-editing-what-staff-create.md) | Staff can edit what they create, until it is published |
| [0055](0055-per-person-permissions-and-platform-scope.md) | Per-person permissions, and one platform-wide view for the root admin (accepted) |
| [0056](0056-platform-analytics-from-prometheus.md) | Platform analytics reads Prometheus through the web UI, for platform administrators only |
| [0057](0057-student-directory.md) | A student directory for the staff console, with account summaries and bulk account actions (accepted) |
| [0058](0058-sub-categories-and-choice-explanations.md) | Sub-categories, and an explanation for each multiple-choice option (accepted) |
| [0059](0059-codepro-parity.md) | Closing the remaining gaps with the reference product: branding, failed work, profile sync (proposed) |
| [0060](0060-remove-judge0.md) | Remove Judge0; the AetherCode Execution Engine is the only engine (accepted) |
| [0061](0061-root-and-delegated-super-admin.md) | Root and delegated super admins (accepted) |
| [0062](0062-public-student-profile.md) | Opt-in public student profile (accepted) |
| [0063](0063-function-only-questions.md) | Function-only questions: stubs and hidden wrappers (accepted) |
| [0064](0064-generated-seb-config-key.md) | Generated SEB Config Key (accepted) |
| [0065](0065-admin-console-route.md) | Admin console on its own route (accepted) |
| [0066](0066-discord-style-rbac.md) | Discord-style roles with Gold, Silver and Bronze tiers (accepted; implementation in progress; supersedes 0055 and 0061 once the contract migration ships) |
| [0067](0067-medallion-analytics-layers.md) | Bronze, silver and gold analytics layers (accepted; implementation in progress) |
| [0068](0068-admin-staff-placement-areas.md) | Admin, staff and placement are separate areas (accepted) |
| [0069](0069-question-intake-app.md) | Question intake web app for rapid problem authoring (accepted) |
| [0070](0070-question-statement-format.md) | Question statement formatting with LaTeX mathematics (accepted) |
| [0071](0071-zip-bulk-test-upload.md) | Zip bulk test upload in question intake (accepted) |
| [0072](0072-security-hardening-node-scoping-mfa-egress.md) | Security hardening: node scoping, MFA step-up, egress (accepted) |
| [0073](0073-projection-consumers-tolerate-additive-fields.md) | Projection consumers tolerate additive fields (accepted) |
| [0074](0074-database-pods-and-apparmor-signals.md) | Database pods run without the default AppArmor profile on hosts that deny signals (accepted) |
| [0075](0075-rbac-overwrite-wiring.md) | Wire rbac.Compute into the authorize path (accepted) |
| [0076](0076-ingress-nginx-apparmor-signals.md) | ingress-nginx controller runs without the default AppArmor profile on hosts that deny signals (superseded by 0083) |
| [0077](0077-batch-progress-department-rollup.md) | Department-sliced batch progress rollup as a separate table (accepted) |
| [0078](0078-proctoring-foundation.md) | Exam proctoring foundation (accepted) |
| [0079](0079-remove-casbin-engine.md) | Remove the Casbin engine; role bit sets are the decision model (accepted) |
| [0080](0080-proctor-violation-policy-and-auto-submit.md) | Proctor violation policy, auto-submit and evidence export (accepted) |
| [0081](0081-placement-and-integrity-milestone-a.md) | Placement and integrity, Milestone A (accepted) |
| [0081-B](0081-placement-and-integrity-milestone-b.md) | Practice arena, SQLite runner, Socratic explainer (accepted) |
| [0081-C](0081-placement-and-integrity-milestone-c.md) | AST visualiser, consortium drives (accepted) |
| [0082](0082-single-node-capacity-and-autoscaling.md) | Capacity budget, autoscaling and pools for the single campus server (accepted) |
| [0083](0083-traefik-replaces-ingress-nginx.md) | Traefik replaces ingress-nginx (accepted) |
| [0084](0084-launch-ticket-redownload.md) | The SEB launch ticket opens the launch file again after its first download (accepted) |
| [0086](0086-session-check-cache-and-lighter-hashing.md) | A short session-check cache and OWASP-minimum password hashing (accepted) |
| [0087](0087-proprietary-licence.md) | Proprietary licence (accepted) |
| [0088](0088-proctor-staff-editor-snapshot-paging-redis.md) | Staff proctor policy editor, snapshot keyset paging, Redis cooldown (accepted) |
| [0089](0089-placement-admin-setup-staff-console.md) | Placement org is admin setup; placement staff use the staff console (accepted) |
| [0090](0090-staff-content-attribution.md) | Staff content attribution (accepted) |
| [0091](0091-password-reset-email.md) | Password-reset email through Microsoft Graph, sent by the Identity service (accepted) |
| [0092](0092-college-contests.md) | College-scoped practice contests and live leaderboards (accepted) |
| [0093](0093-mcq-practice.md) | Multiple-choice practice with explanations after submit (accepted) |
| [0094](0094-seb-quit-self-service.md) | SEB quit-token self-service after hand-in (accepted) |
| [0095](0095-public-service-status.md) | Public service status, off by default (accepted) |
| [0096](0096-remove-second-factor.md) | Remove authenticator codes and the step-up check (accepted) |
| [0097](0097-judge-dispatches-in-parallel.md) | A Judge replica dispatches several jobs at once (accepted) |
| [0098](0098-branding-in-the-console.md) | Branding is edited in the console (accepted) |
| [0099](0099-intake-authoring-in-the-console.md) | Question intake's authoring tools in the console (accepted) |
| [0100](0100-web-waits-out-the-request-budget.md) | The web server waits out the request budget (accepted) |
| [0101](0101-analytics-joins-students-by-principal.md) | Analytics joins by principal; department staff read their batches (accepted) |
| [0102](0102-placement-officers-read-the-college-directory.md) | Placement officers read the college directory (accepted) |
| [0103](0103-exams-are-set-up-in-four-steps.md) | Exams are set up in four steps (accepted) |
| [0104](0104-platform-statistics-worker-access.md) | What the platform statistics worker may read (accepted) |
| [0105](0105-grading-pipeline-and-gateway-run-without-fixed-waits.md) | Grading runs without fixed waits or serial steps (proposed) |
