# PortIQ

**Enterprise Port, Vessel & Container Operations Platform**

PortIQ is a MERN + TypeScript platform for port authorities, terminal operators, shipping agents, and logistics teams coordinating vessel calls, berth planning, container-yard operations, cargo movements, document checkpoints and operational visibility.

## Technology
React 19, TypeScript, Vite; Node.js 22+, Express 5, TypeScript; MongoDB/Mongoose; Zod; Helmet; Docker Compose; GitHub Actions; Vitest/Supertest.

## Implemented milestones
- **M1 — Enterprise foundation:** monorepo, API conventions, validated configuration, health checks, security baseline, Docker and CI.
- **M2 — Identity & tenancy:** authentication, organizations, memberships, roles and server-derived tenant isolation.
- **M3 — Port & vessel registry:** tenant-scoped ports, terminals, berths and vessel directory with search, filters, pagination, validation and tenant-unique identifiers. 
- **M4 — Vessel calls & yard operations:** berth-window scheduling, vessel-call lifecycle, container registry, capacity-limited yard slots, container assignment and append-only gate movement events.
- **M5 — Cargo & checkpoints:** tenant-scoped manifests, container/vessel linkage, chronological custody checkpoints, inspections and evidence metadata, with MongoDB-backed cross-tenant regression coverage.
- **M6 — Port operations intelligence:** tenant-scoped cargo, inspection, container and vessel-call operational summaries.
- **M7 — Marine service coordination:** pilotage, tug, mooring and terminal service orders, provider conflict prevention, validated status lifecycle and actor-attributed event history.
- **M8 — Port performance intelligence:** deterministic vessel turnaround, berth-hour and marine-service completion scorecards.
- **M9 — Query guardrails & cargo release:** literal-text search, bounded reporting periods, evidence-gated release authorization and reasoned revocation.
- **M10 — Container dwell intelligence:** current-yard occupancy, dwell aging bands, terminal/zone breakdown and oldest-container review queue.
- **M11 — Cargo exception governance:** independently reviewed manifest discrepancies, corrective resubmission and append-only decisions.
- **M12 — Exception oversight intelligence:** stale-case aging, critical-case visibility and bounded review queues.
- **M13 — Cargo delivery reconciliation:** release-linked delivery scheduling, recipient/package reconciliation and independent review of discrepancies.
- **M14 — Transactional delivery audit integrity:** delivery state transitions and append-only events commit or roll back together using MongoDB transactions.
- **M15 — Concurrent review integrity:** simultaneous independent review attempts are protected by transactional compare-and-set updates; only one reviewer can commit a given delivery version.
- **M16 — Production readiness & security hardening:** fail-fast production configuration, safe cookie/error handling and graceful shutdown; deployment-specific operator validation remains.
- **M17 — Operational resilience & observability:** request correlation IDs, privacy-conscious structured request logs and process-local Prometheus HTTP/process metrics.
- **M18 — Metrics endpoint access control:** production metrics scraping requires a configured high-entropy bearer token; ingress/network restrictions remain recommended.
- **M19 — Production operations validation:** repeatable operator runbook for health probes, secure metrics scraping, alerting, backup/restore, failover and security sign-off; actual target-host validation remains pending.
- **M20 — Security threat model & control validation:** source-reviewed assets, trust boundaries, STRIDE-style threat register, residual risks and evidence-based sign-off gates; independent review remains pending.

## Local development
1. Use Node.js 22+ and npm 10+.
2. Copy `.env.example` to `.env`; set a unique access-token secret.
3. Start MongoDB with `docker compose up -d mongo`.
4. Run `npm ci`, then `npm run dev`.

Web: http://localhost:5173 · API: http://localhost:4000

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## M9 — Operational query guardrails & cargo release authorization
User-provided list search terms are treated as literal text rather than regular expressions. Custom performance reporting periods require both boundaries and are limited to 366 days. Cargo release authorization requires an accepted manifest, latest passing inspection, bill-of-lading and packing-list evidence metadata; authorization and reasoned revocation are append-only, tenant-scoped records.

## M7–M8 operations
Marine service orders are managed under `/api/v1/marine-services/:organizationId/orders`; port performance summaries are available at `/api/v1/performance/:organizationId/overview`. See [API documentation](./docs/API.md) and [delivery roadmap](./docs/ROADMAP.md) for route contracts and limitations.

## M4 API
All routes require authentication and active organization membership. Base path: `/api/v1/operations/:organizationId`.
- `GET/POST /vessel-calls`, `PATCH /vessel-calls/:callId/status`
- `GET/POST /containers`, `POST /containers/:containerId/yard-assignment`
- `GET/POST /yard-slots`, `GET/POST /containers/:containerId/gate-events`

Vessel calls validate berth windows and vessel dimensions. Container gate events are append-only through the API.

## M3 API
All routes require authentication and active organization membership. Base path: `/api/v1/registry/:organizationId`.
- `GET/POST /ports`, `PATCH /ports/:portId`
- `GET/POST /terminals`
- `GET/POST /berths`
- `GET/POST /vessels`, `PATCH /vessels/:vesselId`

Registry writes are limited to owners, admins and operations managers. Terminal and berth parent references are validated within the same organization.

## Boundaries
No live AIS/port-authority integration, carrier/TOS integration, customs clearance, real-time IoT telemetry or automated regulatory decision is represented. This is operational software, not a substitute for official port systems or regulatory processes.

## M10 — Container dwell-time & yard aging intelligence
- Read-only current-yard occupancy derived from each container's latest recorded gate event.
- Average/maximum dwell and under-24h, 24–72h and 72h+ aging bands.
- Terminal/zone breakdown and bounded oldest-container review queue.
- Tenant-scoped aggregation across gate events, containers, yard slots and terminals.
- No demurrage invoice, customs decision, live terminal feed or automated movement instruction.

See [Milestone 10 container dwell intelligence](docs/milestone-10-container-dwell-intelligence.md).

## M11–M12 — Cargo exception governance and oversight
Tenant-scoped manifest discrepancy cases cover damage, shortage, documentation and seal-mismatch categories. Managers review submitted cases independently; cases can be resolved or returned for rework, with submitter-only resubmission and append-only actor-attributed history. The oversight report surfaces stale and critical active cases using a fixed age threshold. These are internal workflow signals, not customs clearance, cargo release, inventory mutation, claim settlement or safety determinations.

## M16–M17 — Production operations
M16 adds production configuration guards, safe cookie/error handling and bounded graceful shutdown. M17 adds request IDs and a Prometheus-compatible metrics endpoint at `GET /api/v1/metrics`, with route-template labels and process uptime/memory gauges. M18 protects production scrapes with a bearer token supplied in the `Authorization` header. Metrics are process-local; secure ingress, external collection, alerting, backups, failover and independent security validation remain deployment/operator responsibilities. See [M16 production readiness](docs/milestone-16-production-readiness.md), [M17 operational resilience](docs/milestone-17-operational-resilience-observability.md), [M18 metrics access control](docs/milestone-18-metrics-access-control.md) and [delivery roadmap](docs/ROADMAP.md).

## M13–M15 — Cargo delivery integrity
M13 schedules delivery only against an accepted manifest and active release, derives consignee/package expectations server-side, captures handover metadata and requires independent reasoned review for discrepancies. M14 wraps scheduling, handover and review state/event writes in MongoDB transactions. M15 exercises two concurrent reviewers submitting the same expected version and verifies one successful state transition, one conflict response, one committed review event and tenant-isolated reads. See [M13 workflow and API details](docs/m13-cargo-delivery-reconciliation.md) and [delivery roadmap](docs/ROADMAP.md).

## Product brief and intended users
PortIQ serves port authorities, terminal operators, harbor masters, vessel agents, yard planners, marine-service coordinators and logistics analysts. Its value is a shared, tenant-scoped operating picture across vessel calls, berth/yard coordination, cargo checkpoints and marine services.

## Enterprise capability map
- **Marine operations:** vessel-call lifecycle, berth-window and dimension validation, marine service coordination.
- **Terminal execution:** container registry, yard-slot assignment, gate-event chronology and custody references.
- **Cargo governance:** manifest and checkpoint records, inspection workflows and operational summaries.
- **Performance intelligence:** deterministic turnaround, berth-hour and service scorecards with explicit data boundaries.
- **Platform governance:** organization membership, permissions, tenant isolation and append-only events.

## Architecture and quality
React/TypeScript/Vite frontend, Node.js/Express/TypeScript API and MongoDB/Mongoose persistence. Zod validates configuration and request boundaries; Docker Compose supports local services. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` where defined. Review CI on the active branch before treating a change as validated.

## Security and operational boundaries
Tenant access must be derived from authenticated membership. Do not treat browser state or client-provided organization IDs as authorization. Use least privilege, audit important state transitions, keep secrets outside source control, and require HTTPS, managed secrets, backups, monitoring and independent security review before shared deployment. No live AIS, customs, port-authority, carrier/TOS or IoT integration is implied by these screens.

## Illustrative dashboard gallery
The 12 vertically arranged panels below are **illustrative dashboard mockups**, not production captures or live operational screens. All sample values are fictional and intended to communicate information architecture only.

![PortIQ twelve illustrative dashboard screens](docs/assets/dashboard-gallery.svg)

1. **Port operations overview** — Vessel calls, terminal capacity and operational alerts.
2. **Vessel call schedule** — Arrival windows, berth assignments and call status.
3. **Port and terminal registry** — Port, terminal, berth and vessel master data.
4. **Berth planning board** — Berth occupancy, vessel dimensions and conflicts.
5. **Container yard operations** — Container positions, yard slots and gate flow.
6. **Cargo manifest workspace** — Cargo, container linkage and shipment checkpoints.
7. **Gate and custody events** — Chronological gate events and custody provenance.
8. **Marine service coordination** — Pilotage, tug, mooring and terminal service orders.
9. **Inspection and checkpoint review** — Inspection queues, evidence references and review states.
10. **Vessel turnaround intelligence** — Arrival-to-departure duration and berth-hour analysis.
11. **Port performance scorecards** — Service completion, turnaround and trend indicators.
12. **Audit and access governance** — Tenant membership, permissions and actor-attributed events.

## Roadmap and readiness
Future candidates include external port-call/AIS adapters, event-driven telemetry ingestion, stronger concurrent berth reservation guarantees, observability and disaster-recovery exercises. These are not represented as delivered. PortIQ is an operational planning aid, not a source of official port authority, customs or navigation decisions.

## Production readiness and security configuration

The API now fails fast in production unless the browser origin uses HTTPS, the access-token secret is not a documented placeholder, and MongoDB uses TLS plus a replica set or sharded cluster (required by the transactional delivery workflows). Use a unique cookie name containing only letters, digits, underscores or hyphens. `WEB_ORIGIN` must be an origin only, without a path or query string. The local `.env.example` values are for development and must not be copied unchanged into production.

The API drains HTTP connections during SIGINT/SIGTERM shutdown and applies generic production error messages to unexpected errors while retaining explicit, intentional `AppError` responses. Refresh-cookie parsing treats malformed percent-encoding as an absent cookie. In production, global API and authentication rate limits use atomic MongoDB-backed shared counters, so limits are consistent across API instances; local/test runs retain the in-memory default. This requires the shared production MongoDB cluster and its TTL index. Configure trusted proxy handling correctly at the hosting boundary so client IP keys are accurate. These safeguards do not replace managed secret storage, HTTPS termination, external monitoring, backup/restore and failover exercises, external security review or deployment-specific validation. See [M16 production readiness](docs/milestone-16-production-readiness.md) and [M21 distributed rate limiting](docs/milestone-21-distributed-rate-limiting.md).


### M22 — Multi-user browser workflows

PortIQ now surfaces pending organization invitations in the signed-in workspace and lets invitees accept access without sharing credentials. The Playwright browser suite exercises owner registration, organization creation, a second user's invitation acceptance, workspace entry, and denial of an unrelated account's organization read. CI runs the workflow against an isolated MongoDB replica set and Chromium. This is regression coverage, not a substitute for production proxy/HTTPS/cookie validation.


### M23 — Enterprise RBAC & separation of duties

PortIQ centralizes cargo read/manage permissions across five organization roles. Owners and admins manage membership; operations managers can manage operational cargo but cannot administer members; dispatchers and viewers have read-only cargo access. Independent review rules prevent a submitter or handover recorder from approving their own work. CI verifies the API permission matrix, delivery review concurrency, and browser invitation acceptance/role display for admin, operations manager, dispatcher and viewer. See docs/milestone-23-rbac-separation-of-duties.md.


### M24 — Organization administration & cargo operations UX

The organization workspace now includes a role-aware member directory, controlled invitations, owner-only Admin assignment, role changes, invitation revocation and membership suspension. Operations managers receive read-only member oversight; dispatchers and viewers do not receive member administration access. The browser suite also exercises the complete cargo reconciliation path: schedule a release-authorized delivery, record a partial handover and have a different Admin independently review it. The workflow retains version checks and append-only audit events. Invitations target existing PortIQ accounts and do not send email; evidence remains an opaque reference, not a file upload. See docs/milestone-24-organization-admin-cargo-workflows.md.


### M25 — Enterprise audit trail & organization governance

Organization creation and membership governance actions now emit actor-attributed audit events, including invitations, invitation acceptance/revocation, role changes and membership suspension. Owner and Admin roles can read a tenant-scoped, filterable audit feed; other organization roles cannot. Audit records are append-only through the application model and include request correlation IDs. This is an application-level integrity control, not WORM storage or a substitute for independent backup/retention controls. See [M25 implementation notes](docs/milestone-25-audit-trail-governance.md).


### M26 — Unified cargo audit & compliance intelligence

The organization audit feed now also captures cargo manifest creation/status transitions, checkpoints, inspections, document-metadata registration, release authorization/revocation, exception submission/review/resubmission, and delivery scheduling/handover/review. Cargo-specific domain event timelines remain available; the unified feed provides cross-workflow governance visibility with tenant scoping and actor attribution. See [M26 implementation notes](docs/milestone-26-unified-cargo-audit.md).
