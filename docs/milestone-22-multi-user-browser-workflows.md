# M22 — Multi-user browser workflows & tenant access

## Goal
Prove that real browser sessions can establish identities, create an organization, grant membership through an invitation, accept that invitation, and keep unrelated accounts outside the tenant boundary.

## Application changes
- Authenticated users can retrieve their own pending invitations through `GET /api/v1/organizations/invitations`.
- Invitation responses include only organization metadata and the role already assigned by an authorized inviter; they do not expose other members or tenant records.
- The workspace displays pending invitations and accepts them using the authenticated user's session. The server derives the accepting user from the access token and preserves the invited role.
- Existing organization membership middleware continues to guard organization reads and operations APIs.

## Browser regression workflow
1. Register an owner through the browser and create a new organization.
2. Register a second user in a separate browser context.
3. Create an invitation for the second user's existing account using the owner's authorized API session.
4. Reload the invitee browser, view the pending invitation and accept it in the UI.
5. Open the organization workspace as the invited member.
6. Register an unrelated account and verify its organization read returns 404 and its workspace has no memberships.

## CI environment
The dedicated `browser-e2e` job installs Chromium, starts an isolated MongoDB replica set, starts API and Vite development servers with test-only configuration, and runs `npm run test:e2e`. No production database, secrets or hosting resources are used.

## Boundaries and follow-up
- This workflow validates registration, organization membership and tenant boundary behavior; it is not a complete role-by-role permissions matrix.
- Expand browser coverage for manager/dispatcher/viewer operations and the cargo handover / independent-review workflow.
- Validate HTTPS, refresh-cookie flags, CORS and trusted proxy settings against the actual production ingress.
- No production deployment or external invitation email delivery is included.
