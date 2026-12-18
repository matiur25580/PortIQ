# M20 — Security threat model & control validation

## Status and scope
This is an application-level threat-model draft based on source review of the current main branch. It is not a penetration test, independent security assessment, compliance attestation or proof of production configuration. Review date: 2026-12-18.

## System and trust boundaries
- **Browser/client → API:** untrusted network input; requests pass through Express middleware, schema validation and route handlers.
- **API → MongoDB:** trusted service connection carrying identity, membership, refresh-session and operational records. Production configuration requires TLS and replica-set/sharded topology.
- **User → organization data:** organization IDs in route paths are selectors, not authority. The API must derive access from the authenticated user's active membership and active organization record.
- **Metrics collector → metrics endpoint:** separate machine-to-machine boundary. Production metrics scraping requires a bearer token; ingress restriction remains a separate operator control.
- **API → logs/monitoring:** logs and metrics are outbound data channels. Authorization and cookie headers are configured for Pino redaction; metrics use route-template labels and process-local aggregates.
- **Hosting/secret manager → runtime:** deployment-controlled boundary for TLS termination, trusted proxy behavior, secret delivery, network policy, backups and alert routing.

## Assets requiring protection
1. User credentials, password hashes, access tokens and refresh-session material.
2. Organization membership, role assignments and tenant-owned operational records.
3. Cargo, vessel, container, delivery and append-only event history.
4. Metrics access token and operational telemetry.
5. MongoDB availability, integrity, backups and encryption keys.
6. Logs, request identifiers and security/operational audit evidence.

## Threat register

| ID | Threat / abuse case | Existing application control | Residual risk / required evidence |
|---|---|---|---|
| T01 | Credential guessing or automated registration/login abuse | Production auth routes use a shared MongoDB-backed 20-request / 15-minute quota; password minimum is 12 characters; bcrypt cost factor 12 | Shared counters now persist across API instances. Validate quota behavior under the target proxy topology, contention/load, account enumeration policy, alerting and abuse response. |
| T02 | Stolen or replayed refresh token | Refresh tokens are random, stored as SHA-256 hashes, rotated, and reuse revokes the token family; refresh requires trusted Origin | Verify concurrent refresh/replay behavior and cookie attributes in a browser against the target proxy/TLS topology. |
| T03 | Forged, expired or wrong-audience access token | JWT verification checks issuer and audience; inactive/missing users are rejected | Access tokens remain valid until expiry after logout-all; assess revocation requirements and token lifetime against risk appetite. |
| T04 | Cross-tenant object access by changing organization ID | Organization middleware checks active membership for the authenticated user and active organization; route organization ID is not accepted as proof of membership | Require tenant-isolation tests for every new route and child-resource lookup; independently review all controllers for missing middleware or unscoped queries. |
| T05 | Privilege escalation through client-supplied role or organization data | Role is taken from persisted membership; permission middleware checks server-derived organization role | Review each mutation route's required role/permission and test all role combinations. |
| T06 | CSRF against cookie-backed refresh/logout endpoints | Refresh and logout require exact configured Origin; CORS is restricted to configured WEB_ORIGIN; refresh cookie helpers apply cookie policy | Validate SameSite/Secure/HttpOnly and proxy behavior in real browsers and production ingress; Origin may be absent in non-browser clients, which should be handled intentionally. |
| T07 | Metrics disclosure or token theft | Production requires METRICS_ACCESS_TOKEN; comparison uses timingSafeEqual after length check; Authorization header is redacted | Add ingress allowlist, TLS-only scraping, secret-manager delivery, rotation test and monitoring of unauthorized scrape attempts. |
| T08 | Sensitive data leakage through logs/errors | Pino redacts authorization/cookie headers; production unexpected errors are generic; request metrics use route templates | Perform synthetic-secret log inspection; review body logging, exception telemetry, tracing exporters and retention access. |
| T09 | Denial of service through request floods or expensive queries | JSON/urlencoded body limits, API rate limit, bounded pagination/reporting windows, query validation | Production limits share MongoDB counters across instances; add edge/WAF policy, per-route cost controls, load tests, store-latency/error alerts and saturation alerts. |
| T10 | Database outage, data loss or transaction inconsistency | Production config requires TLS and replica-set/sharded MongoDB for transactions; delivery state/event writes use transactions; readiness checks DB connection | CI's single-node replica set does not prove multi-node failover. Obtain provider backup/PITR evidence and run isolated restore/failover exercises. |
| T11 | Secret exposure or weak runtime configuration | Production startup rejects known placeholder access-token secrets and requires metrics token; secrets are environment-injected | Verify secret-manager ACLs, rotation, audit, least privilege and absence from build artifacts/runtime dumps. |
| T12 | Malicious dependency or compromised build pipeline | CI, CodeQL and Docker runtime checks run on PRs | Review dependency alerts, lockfile integrity, action pinning, branch protection, artifact provenance and release permissions. |
| T13 | Untrusted proxy or TLS termination misconfiguration | Production WEB_ORIGIN requires HTTPS; MongoDB TLS is validated | Application-level checks do not prove external TLS, HSTS, trusted proxy configuration, secure cookies or ingress policy. Validate on target host. |

## Security invariants
- Authenticate the caller before accessing protected organization resources.
- Resolve active organization membership server-side on every tenant-scoped request.
- Never trust a client-provided role, tenant ID in a body, or UI visibility as authorization.
- Scope parent and child resource reads/writes to the same active organization.
- Keep evidence/document storage references opaque; do not introduce public arbitrary file URLs or unsafe upload handlers.
- Keep refresh tokens out of persistent browser storage; only hashed refresh token material is persisted server-side.
- Never put bearer tokens in URLs, query strings, logs, screenshots or committed files.
- Keep audit/event history append-only through application APIs; state changes and corresponding events must remain transactionally consistent where promised.
- Treat operational metrics as sensitive metadata and restrict both application access and network reachability.

## Required validation plan
1. **Authentication:** invalid/expired JWT, inactive account, password-guessing rate limit, refresh rotation, replay, logout and logout-all tests.
2. **Authorization:** test each role against every read/write operation; verify missing membership, inactive membership and inactive organization rejection.
3. **Tenant isolation:** same user in multiple organizations; attempt cross-tenant parent and child reads, writes, aggregates, exports and identifier substitution.
4. **Web security:** browser tests for CSRF, CORS, cookie flags, HTTPS and trusted proxy configuration.
5. **Observability:** synthetic token and cookie values must not appear in application logs, metrics labels, traces or error responses.
6. **Abuse resilience:** multi-instance rate-limit tests, oversized payloads, pagination bounds, slow-client behavior and expensive aggregation limits.
7. **Data resilience:** production-like replica-set failover, backup restore, transaction rollback and measured RPO/RTO.
8. **Supply chain:** dependency review, CodeQL, action permissions/pinning, secret scanning and release artifact provenance.

## Release/sign-off gates
- No unresolved critical/high security findings unless formally accepted by the accountable service owner with compensating controls and expiry.
- Independent reviewer has challenged trust boundaries, tenant isolation and session lifecycle assumptions.
- Target environment evidence exists for TLS, cookie/proxy settings, secret manager, ingress, metrics collector, alert routing and least-privilege database credentials.
- Backup restore and failover exercises have recorded measured results against approved RPO/RTO.
- Security regression tests and exact-head CI/CodeQL are green.
- Named service owner accepts residual risks and records approval date.

## Known limitations
- This draft is derived from source inspection, not runtime probing.
- Production rate limits use shared MongoDB counters; development/test environments intentionally use process-local memory. Target-host multi-instance and load validation remain outstanding.
- Metrics are process-local and require external aggregation across instances.
- CI's single-node replica set does not validate production multi-node elections or failover.
- M19 operator evidence and independent security review remain outstanding.
