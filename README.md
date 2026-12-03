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
- **M5 — Cargo & checkpoints:** tenant-scoped manifests, container/vessel linkage, chronological custody checkpoints, inspections and evidence metadata.
- **M6 — Port operations intelligence:** tenant-scoped cargo, inspection, container and vessel-call operational summaries.
- **M7 — Marine service coordination:** pilotage, tug, mooring and terminal service orders, provider conflict prevention, validated status lifecycle and actor-attributed event history.
- **M8 — Port performance intelligence:** deterministic vessel turnaround, berth-hour and marine-service completion scorecards.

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


## M11 — Cargo exception resolution governance
Tenant-scoped manifest discrepancy cases cover damage, shortage, documentation and seal-mismatch categories. Managers review submitted cases independently; cases can be resolved or returned for rework, with submitter-only resubmission and append-only actor-attributed history. This is internal workflow governance, not customs clearance, cargo release, inventory mutation or claim settlement.
