# PortIQ API — Milestone 2

All routes are prefixed with `/api/v1`. JSON errors use `{ "error": { "code", "message" } }`; successful responses use a `data` envelope.

## Authentication

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create an account |
| POST | `/auth/login` | Public | Authenticate with email/password |
| POST | `/auth/refresh` | Refresh cookie | Rotate refresh session and issue access token |
| POST | `/auth/logout` | Refresh cookie | Revoke the refresh-token family |
| POST | `/auth/logout-all` | Bearer | Revoke all sessions for the current user |
| GET | `/auth/me` | Bearer | Return the authenticated profile |

Registration requires a valid email, display name (2–100 characters), and password (12–128 characters). Login errors do not reveal whether an email exists.

Access tokens are short-lived signed JWTs (15 minutes by default) sent in the Authorization bearer header. Refresh tokens are random opaque values stored only as SHA-256 hashes and delivered in an HttpOnly, SameSite=Strict cookie scoped to `/api/v1/auth`; production cookies are Secure. Refresh rotation is single-use; replay revokes the token family. The browser client keeps the access token in memory and uses credentials-included requests for refresh.

## Organizations

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/organizations` | Bearer | Create an organization; caller becomes owner |
| GET | `/organizations` | Bearer | List active memberships for current user |
| GET | `/organizations/:organizationId` | Active member | Read organization |
| GET | `/organizations/:organizationId/members` | `members:read` | List members |
| POST | `/organizations/:organizationId/invitations` | `members:manage` | Invite an existing active PortIQ account |
| POST | `/organizations/:organizationId/invitations/accept` | Bearer | Accept the current user's invitation |
| PATCH | `/organizations/:organizationId/members/:membershipId` | `members:manage` | Change member role |
| DELETE | `/organizations/:organizationId/members/:membershipId` | `members:manage` | Suspend a membership |

Roles: owner, admin, operations_manager, dispatcher, viewer. An organization must retain at least one active owner. Only an owner can assign the admin role. Invitations currently target an already registered PortIQ account; email delivery is not included.

## Tenant security rules

- User identity comes only from a verified access token.
- Organization access is resolved from an active membership for the authenticated user on every organization-scoped request.
- Client-supplied user IDs, roles, and permissions are never accepted as authorization context.
- Organization IDs in route parameters are treated only as resource selectors; membership is still checked in the database.
- Cross-tenant resources return a non-disclosing not-found response.
- Request logs redact Authorization and Cookie headers.

## Current limitations

This milestone does not include password reset/email delivery, MFA, SSO, organization suspension administration, audit-event persistence, or domain-specific port resource authorization. Those require later milestones and review.
