# Milestone 2 — Identity & Multi-Tenant Access

## Status and dependency

- Depends on: Milestone 1 foundation, merged to `main` in PR #1.
- Base architecture: npm workspaces, Express 5 + TypeScript API, Mongoose, Zod, React 19 + TypeScript + Vite.
- This document is an implementation plan only. It does not claim that authentication, tenant isolation, or RBAC is implemented.

## Outcome

Deliver the first secure identity and organization boundary for PortIQ. A person can register, sign in, create or join an organization, switch between organizations they belong to, and access organization-scoped APIs only when their active membership grants the required permission.

## Repository-grounded starting point

The current API has environment validation, MongoDB connectivity, versioned routes, centralized errors, Helmet/CORS/rate limiting, and health checks. It does not yet contain user, organization, membership, session, auth, or authorization modules. The web app is currently a public platform landing shell; it has no router, auth state, login flow, or protected workspace. The current environment schema only defines runtime, port, web origin, and MongoDB URI.

## Domain model

### User

- `emailNormalized`: required, lowercase/trimmed, globally unique.
- `passwordHash`: generated server-side only; never returned by API serializers.
- `displayName`, `status` (active/disabled), timestamps.
- Password hashing: bcrypt with a configurable work factor; reject weak passwords using a documented policy. Never store or log plaintext passwords.

### Organization

- `name`, `slug` (normalized and globally unique), `status` (active/suspended), timestamps.
- The creator is added as an owner membership in the same transaction where supported. If transaction support is not available in the deployment MongoDB topology, use a compensating rollback strategy and document it.

### Membership

- References `userId` and `organizationId`.
- `role`: owner, admin, operations_manager, dispatcher, viewer.
- `status`: invited, active, suspended.
- Unique compound index on `organizationId + userId`; supporting indexes for user membership lookup and organization member listing.
- A user's permissions are derived from an active membership, never from role or organization data supplied by the client.

### RefreshSession

- Stores a cryptographically random opaque refresh token only as a one-way hash, plus user, session-family, expiry, rotation/revocation metadata and timestamps.
- Rotation invalidates the previous token and issues a new one. Reuse of a rotated/revoked token revokes the associated session family.
- Do not persist raw refresh tokens or put them in URLs/logs.

## Authentication and session design

- Use short-lived signed access JWTs (target 10–15 minutes) with validated issuer, audience, subject, issued-at and expiry claims. Keep signing secrets in validated environment variables; never commit real secrets.
- Deliver refresh credentials only in an HttpOnly cookie with Secure in production, explicit SameSite policy, narrow path, and expiry. Apply Origin/CSRF protections to cookie-authenticated state-changing endpoints.
- Implement registration, login, refresh rotation, logout-current-session, logout-all-sessions, and authenticated `/auth/me`.
- Normalize email consistently before uniqueness checks. Return generic login errors to avoid account enumeration.
- Rate-limit registration/login/refresh separately from the general API limit. Redact authorization, cookie, password, and token fields from request logs.
- Do not add OAuth/social login, MFA, password reset email delivery, or external identity-provider integration in this milestone unless a separately reviewed requirement is added.

## Tenant resolution and authorization

- Organization-scoped routes use an explicit organization identifier in the route, e.g. `/api/v1/organizations/:organizationId/...`.
- Authentication middleware verifies the access token and loads the active user identity.
- Membership middleware resolves the user's active membership for that organization and attaches a trusted tenant context to the request.
- Permission middleware checks a centralized role-to-permission map. Route handlers must not re-implement role checks ad hoc.
- Never trust `organizationId`, `userId`, `role`, or permissions from request bodies as authorization context.
- Every organization read/write endpoint must be tenant-scoped. Cross-tenant identifiers must return a non-disclosing 404 (or a consistently documented authorization response).
- Owner/admin membership-management actions must enforce role hierarchy and prevent removal/demotion of the last active owner.
- Add a tenant-scope helper for Mongoose queries so future domain modules consistently constrain reads and writes.

## API surface

### Public authentication

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`

### Authenticated identity and organizations

- `GET /api/v1/auth/me`
- `POST /api/v1/organizations` — create organization and owner membership.
- `GET /api/v1/organizations` — list only the caller's active memberships.
- `GET /api/v1/organizations/:organizationId` — membership required.
- `GET /api/v1/organizations/:organizationId/members` — permission-gated member listing.
- `PATCH /api/v1/organizations/:organizationId/members/:membershipId` — role/status changes with owner safeguards.
- Invitation acceptance should use single-use, hashed, expiring invitation tokens; only add invite creation/email delivery if the repository has an approved delivery integration. Do not invent an email service.

All request bodies, params, and query strings must be Zod-validated. Use consistent response envelopes and never serialize password hashes, refresh hashes, or invitation secrets.

## Frontend scope

- Add routing and an auth/session provider with a safe session bootstrap.
- Build registration and login pages with accessible validation/error states.
- Add an organization chooser and authenticated workspace shell.
- Protect workspace routes and handle expired sessions without infinite refresh loops.
- Add member/role management screens only for authorized roles.
- Keep tokens out of localStorage; rely on the short-lived access-token strategy and HttpOnly refresh cookie. Avoid exposing credentials to browser logs or analytics.

## Suggested implementation sequence

1. Add validated auth configuration and dependencies; define User, Organization, Membership, and RefreshSession schemas with indexes.
2. Implement password hashing, access-token signing/verification, opaque refresh-token generation/hash storage, rotation and revocation services.
3. Implement public auth endpoints, serializers, validation, rate limits, and security-focused tests.
4. Implement organization creation/list/detail, membership resolution, centralized permissions, and tenant-scope utilities.
5. Implement member administration with owner safeguards and cross-tenant tests.
6. Add frontend router, session provider, login/register, organization selection, protected shell, and role-aware navigation.
7. Add API documentation, environment examples, threat-model notes, and CI checks.

## Acceptance criteria

- Duplicate normalized emails and organization slugs are rejected under concurrent requests through database indexes, not only application checks.
- Passwords are hashed with bcrypt; raw passwords and tokens never appear in API responses, logs, or database session records.
- Access tokens are signature/issuer/audience/expiry validated; refresh tokens rotate, revoke, and detect reuse.
- Login/refresh/logout behavior is covered by integration tests.
- A user cannot read or mutate another organization's data by changing path, query, or body identifiers.
- Every protected organization route requires active membership and the required permission.
- Role changes cannot create an organization without an active owner.
- Tests cover unauthenticated access, inactive users/memberships, role denial, cross-tenant access, refresh replay, and last-owner safeguards.
- `npm ci`, typecheck, lint, tests, production build, and Docker runtime smoke checks pass.

## Security review checklist

- [ ] Secrets are validated at startup and documented only as placeholders.
- [ ] Password and token fields are redacted from logs.
- [ ] Refresh cookie flags, CSRF/Origin validation, CORS credentials, and logout clearing are tested.
- [ ] Database unique indexes exist and are exercised in tests.
- [ ] Tenant context is derived from verified membership only.
- [ ] All organization-scoped queries use tenant context.
- [ ] Error responses do not disclose whether another tenant's resource exists.
- [ ] No production-readiness or external email/identity integration is claimed without verification.
