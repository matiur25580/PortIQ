# M24 — Organization administration & cargo operations UX

## Outcome

M24 completes the browser-facing organization administration and cargo handover/review workflows that remained after M23. It builds on the existing organization membership API and cargo delivery transaction model rather than introducing a parallel authorization system.

## Organization access workspace

- Owner/admin: inspect active and invited members, invite existing active PortIQ accounts, change non-owner roles, suspend active memberships and revoke pending invitations.
- Owner-only: assign the Admin role, including through invitations. Admins cannot invite or promote another account to Admin.
- Operations manager: read-only member directory access.
- Dispatcher/viewer: no member-directory access.
- Owner memberships are not editable in the UI. The API retains the final-active-owner safeguard and does not allow the owner role to be assigned through member updates.
- Suspended memberships are retained for audit continuity and may be re-invited through the existing membership record.
- Confirmation is required before suspending access or cancelling a pending invitation.

The API remains authoritative. Hiding controls in React is not treated as an authorization boundary.

## Cargo reconciliation browser workflow

The Playwright workflow prepares a manifest through the authenticated API, advances it to accepted, records a passing inspection and the required document metadata, and obtains a release authorization. The owner then uses the browser workspace to schedule a delivery and record a partial package handover. A different Admin signs in through a separate browser context, opens the delivery and submits an independent reasoned review.

The test verifies the final reconciled state and version 3 after scheduling, handover and review, plus the review event through the tenant-scoped API. Existing integration tests continue to cover self-review denial, role denial, optimistic concurrency and tenant isolation.

## API changes

- Existing organization member list, invitation, role update and suspension endpoints power the UI.
- DELETE now accepts active or invited memberships. Active memberships are suspended; pending invitations are revoked by transitioning to suspended.
- Only an organization owner may invite an Admin. This is enforced in the API, not only by the UI.
- Existing invitation acceptance, cargo delivery transactions, optimistic version checks and append-only event history are preserved.

## Validation

CI must pass the complete API/web typecheck, lint, test and build jobs, Docker runtime smoke test, Playwright Chromium browser workflows and CodeQL before merge. After merge, verify the main-branch CI and CodeQL runs against the merge commit.

## Boundaries and remaining operations

- Invitations are for existing PortIQ accounts; no email delivery or external identity provisioning is implemented.
- Evidence is an opaque reference only; no binary upload or download is provided.
- The workflow is internal operational reconciliation, not customs clearance, carrier integration, GPS tracking or legal proof of delivery.
- Production HTTPS, reverse-proxy trust, cookie behavior and multi-user session topology still require validation in the target hosting environment.
- No production deployment or hosting configuration change is part of M24.
