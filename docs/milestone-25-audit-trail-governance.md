# M25 — Enterprise audit trail & organization governance

## Goal
Provide a tenant-scoped, actor-attributed history for organization creation and membership governance so operators can answer who changed access, what changed, and when.

## Delivered
- Append-only OrganizationAuditEvent model with immutable event fields and model hooks rejecting update/delete operations.
- Governance events for organization creation, member invitation/resend/acceptance/revocation, role changes and suspension.
- Actor ID, target type/ID, timestamp, request correlation ID and allowlisted metadata.
- Owner/Admin-only paginated audit feed with action, actor and time-range filters.
- Tenant scoping derived from the authenticated active membership; no client-supplied organization scope is trusted.
- MongoDB-backed integration test covering actor attribution, event content, role policy, non-member denial and append-only enforcement.

## API
GET /api/v1/organizations/:organizationId/audit-events

Query: action, actorId, from, to, page, limit.

## Integrity and security boundaries
The application rejects updates/deletes through the Mongoose model. This is not cryptographic tamper evidence, database-level immutability, WORM retention or protection against privileged database operators. Production-grade guarantees require restricted DB roles, backups, retention policy, export/SIEM integration and independent security review.

M25 records organization and membership governance actions. Cargo workflows retain their existing domain event streams; unifying them into the organization audit feed remains follow-up work. No deployment, external SIEM, retention policy or production infrastructure was changed.
