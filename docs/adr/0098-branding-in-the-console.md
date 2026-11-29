# ADR-0098: Branding is managed in the console and shown before sign-in

- Status: accepted
- Date: 2026-11-28
- Supersedes: ADR-0045's "branding is a file" and "the sign-in page keeps the AetherCode mark"

## Context

ADR-0059 added tenant branding tables, routes and a staff page, but the
feature did not work: the public read refused every college ID, the User
service refused every college's request because it treated branding as a
platform-only resource, the single-server and Helm deployments gave the Tenant
service no object storage, and reordering or deleting logos failed.

## Decision

- **AetherCode is permanent.** Its mark and name stay at the top left of every
  shell and the sign-in page. Branding adds an institution beside it, centred in
  the top bar, and never replaces it. The landing page and the other public pages
  show AetherCode only.
- **One brand for the platform, one per college.** An empty field falls back to
  the platform's value; with neither, the centre stays empty. The operator's `BRANDING_FILE`
  (ADR-0045) still applies when the platform and college have saved nothing.
- **Who may change it.** Branding is an optional-tenant resource: without a
  tenant it is the platform's and needs a platform assignment. With a tenant,
  college administrators and custom roles holding `tenant.branding.write` may
  change their own college. Department users, who receive that permission on
  newly created colleges through the staff role template, may only read.
- **Two screens, one editor.** `/admin/branding` edits the platform default and
  any college; `/staff/branding` edits the current college. Both show a live
  preview on the dark and light themes.
- **Where it shows.** The top bar of the student, college, placement and admin
  shells, and of the sign-in page, which shows the platform's brand. The exam
  screen is unchanged. The student navigation moves to a second row on wide
  screens so the centre stays free. The accent is set on the
  document so dialogs and menus use it too. The current-page highlight in the
  console sidebar stays lime.
- **Logos are public.** The browser loads them from the web app's
  `/branding/logo?id=`, which fetches the public gateway route without a
  session and serves only image types, sandboxed. The `/api` proxy still
  requires a session.
- **Reordering takes the rows out and puts them back** inside one transaction,
  because the `(tenant_id, position)` index is checked row by row. This avoids a
  migration.

## Consequences

- No migration. Identity of colleges, role bits and tables are unchanged.
- The Tenant service needs `TENANT_STORAGE_*` and network access to object
  storage. Without them every logo upload answers "logo storage is not
  configured".
- The institution logo, name and colour are readable without signing in.
- Logos always sit before the name; placing the name between logos would need a
  stored position, which this does not add.
