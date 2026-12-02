# Delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 — Enterprise foundation | Monorepo, API/web shells, config validation, health endpoints, security baseline, Docker Compose, CI | Complete |
| M2 — Identity & tenancy | Authentication, organizations, memberships, RBAC, tenant isolation | Complete |
| M3 — Port & vessel registry | Port, terminal, berth and vessel records | Complete |
| M4 — Vessel calls & yard | Vessel calls, berth scheduling, container/yard/gate operations | Complete |
| M5 — Cargo & checkpoints | Tenant-scoped cargo manifests, container linkage, chronological shipment checkpoints, inspection outcomes and evidence metadata | Complete |
| M6 — Intelligence & hardening | Organization-level operational aggregates, cargo/inspection/container breakdowns, traceable evidence counts and security boundaries | Complete |
| M7 — Marine service coordination | Tenant-scoped pilotage, tug, mooring and terminal service orders, provider schedule conflict prevention, validated lifecycle and append-only status events | Complete |
| M8 — Port performance intelligence | Deterministic vessel turnaround, berth-hour and marine-service completion scorecards with bounded reporting periods | Complete |

## M5 acceptance criteria
- [x] Tenant-scoped cargo manifests with organization-unique references
- [x] Validate vessel-call and container references within the active organization
- [x] Validated draft → submitted → accepted → closed manifest lifecycle
- [x] Append-only chronological cargo checkpoint events with actor and location
- [x] Inspection outcomes and findings linked to a manifest
- [x] Document/evidence metadata with digest and opaque storage reference; no upload endpoint
- [x] Bounded pagination, filtering, validation and tenant-scoped indexes
- [x] Database-backed tenant-boundary integration tests for manifest, vessel-call, container, checkpoint, inspection and overview scopes

## M6 acceptance criteria
- [x] Organization-scoped overview aggregates for manifest status/weight, checkpoints, inspection outcomes, container status and active vessel calls
- [x] Evidence metadata counts and generation timestamp
- [x] No cross-tenant aggregation or client-supplied tenant authority
- [x] Operational aggregates are tenant-scoped and derived from persisted records
- [ ] Operational review and production security validation

## Boundaries
No carrier/customs/terminal operating system integration, live cargo tracking, document binary upload/storage, electronic bills of lading, customs clearance, automated inspection decisions, predictive analytics, regulatory certification or deployment is included.

## M7 acceptance criteria
- [x] Tenant-scoped marine service orders linked to active vessel calls
- [x] Support pilotage, tug, mooring, unmooring, bunkering, waste collection and cargo handling service types
- [x] Require service windows to fit the vessel-call window and reject overlapping provider assignments
- [x] Validate requested → confirmed → in-progress → completed lifecycle with cancellation before execution
- [x] Record actor-attributed, chronological service status events
- [x] Enforce manager-only writes, tenant-scoped reads and bounded list pagination
- [x] Add model validation and tenant/index tests

## M8 acceptance criteria
- [x] Provide tenant-scoped vessel call and marine service performance aggregates
- [x] Calculate completed-call turnaround and estimated berth hours from recorded timestamps
- [x] Calculate service completion rate, average completion time and service-type breakdown
- [x] Bound reporting period with validated start/end parameters
- [x] Expose performance workspace in the operations UI
- [x] Keep outputs deterministic and explicitly non-predictive
- [x] Database-backed tenant-boundary and aggregate integration tests for marine services and performance reporting
