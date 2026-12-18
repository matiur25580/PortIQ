# M23 — Enterprise RBAC & separation of duties

## Permission contract

All organization-scoped requests require an active membership. Tenant ID and role are derived from the authenticated membership.

| Capability | Owner | Admin | Operations manager | Dispatcher | Viewer |
|---|---:|---:|---:|---:|---:|
| Organization read | Yes | Yes | Yes | Yes | Yes |
| Member directory read | Yes | Yes | Yes | No | No |
| Member invitations and management | Yes | Yes | No | No | No |
| Cargo read | Yes | Yes | Yes | Yes | Yes |
| Cargo mutations | Yes | Yes | Yes | No | No |

Only an owner can assign the admin role. Cargo route mutation handlers use the shared cargo:manage permission rather than maintaining separate role allowlists.

## Separation of duties

- A cargo exception submitter cannot decide their own exception.
- A cargo delivery handover recorder cannot review their own handover.
- A delivery reviewer must be an active organization member with cargo-management permission, provide a reasoned decision and submit the current delivery version.
- Concurrent review remains protected by compare-and-set; exactly one reviewer can commit a given version.
- Dispatcher and viewer roles can inspect tenant-scoped cargo records but cannot create or mutate cargo records or review exceptions/deliveries.

## Automated evidence

- apps/api/tests/organization-access.test.ts: explicit role-to-permission matrix.
- apps/api/tests/role-permissions.integration.test.ts: database-backed member directory, invitations, cargo read/write and exception decision tests for all five roles.
- apps/api/tests/cargo-deliveries.integration.test.ts: handover recorder self-review denial, dispatcher/viewer denial, and concurrent independent operations-manager review.
- apps/web/e2e/multi-user-tenant-access.spec.ts: Playwright browser acceptance and assigned-role display for admin, operations_manager, dispatcher and viewer.
- CI runs typecheck, lint, full test suite, build, Docker runtime and Chromium browser workflows; CodeQL analyzes the changed TypeScript.

## Explicit follow-ups

- Build member-management UI for role changes, suspension and invitations; enforce owner-only admin assignment in a browser workflow.
- Exercise the complete cargo handover and independent-review workflow through the browser UI.
- Independently review threat model and verify actual production ingress, HTTPS, cookie, CORS and trusted-proxy settings.
- No deployment, production secret, external identity provider or production database was changed by M23.
