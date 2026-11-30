# Architecture

## Initial system boundaries

- `apps/web`: browser-based React application; communicates with the versioned API.
- `apps/api`: Express HTTP application and domain API; MongoDB access is server-side only.
- MongoDB: persistent operational data. Future collections must include tenant ownership where applicable.
- External integrations: none in Milestone 1. Integration adapters must be explicit and independently configured.

## API conventions

- API routes are versioned under `/api/v1`.
- Successful payloads use `{ "data": ... }`; errors use `{ "error": { "code", "message" } }`.
- Environment values are parsed at process startup; invalid configuration prevents startup.
- Liveness checks process availability. Readiness checks MongoDB connectivity.
- Request bodies are size-limited; security headers, CORS, rate limiting, and authorization-header log redaction are enabled.

## Security invariants for upcoming milestones

1. Never accept an organization/tenant ID as proof of access.
2. Resolve tenant context from the authenticated user and active membership.
3. Apply tenant predicates to every tenant-owned database query.
4. Check permission at the API boundary and enforce resource-level authorization.
5. Validate request payloads and lifecycle transitions on the server.
6. Keep audit history attributable to the authenticated actor.
7. Do not log passwords, tokens, cookies, or sensitive operational data.

## Data and deployment notes

The local Compose MongoDB service is a standalone development database. Do not introduce multi-document transaction assumptions without explicitly provisioning a replica set in development and CI. Production deployment, secret management, backups, and observability require a separate reviewed configuration.
