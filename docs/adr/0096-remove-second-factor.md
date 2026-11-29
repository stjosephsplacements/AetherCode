# ADR-0096: Remove authenticator codes (TOTP) and the step-up check

**Status:** accepted
**Date:** 2026-11-28

Supersedes the "MFA step-up for elevated operations" part of [ADR-0072](0072-security-hardening-node-scoping-mfa-egress.md),
and the MFA recency requirement of the elevated flags in [ADR-0066](0066-discord-style-rbac.md).

## Context

ADR-0072 made elevated operations (permission grants, roles, role overwrites, account writes, question exports,
webcam snapshots, proctor evidence and talent cards) require an authenticator code entered in the last few minutes.
The deployment does not use authenticator apps, so the check blocked ordinary administration such as creating
students for any administrator who had not set one up. The owner decided to remove it, having been told what it
protects.

## Decision

Remove authenticator codes entirely: the step-up check in the User service, the enrolment, sign-in challenge,
step-up and recovery-code endpoints in Identity, the `mfa_vat` assertion claim, the `mfa_required` error, and the
web screens for them. Sign-in is a password (or campus single sign-on) alone.

The Identity tables for factors, recovery codes and login challenges stay in the schema, unused. Applied migrations
are not edited and no data is deleted.

## Consequences

- Anyone holding a signed-in staff or administrator session can perform every operation their role allows,
  including the ones above, with no second check. Role permissions, scope, tenant isolation and the audit log are
  unchanged.
- Accounts that had an authenticator now sign in with the password alone.
- `IDENTITY_MFA_KEY_REFERENCE`, `IDENTITY_MFA_MASTER_KEYS_JSON` and `IDENTITY_MFA_CHALLENGE_LIFETIME` are no longer
  read.
- **Upgrade:** roll Identity, User, Gateway and the web app together. An older Identity still requires the two MFA
  variables, so remove them from a deployment only after the new image is running. An older web app calls endpoints
  that no longer exist.
- Rolling back to a build with the check requires those variables again; stored factors become active again.
