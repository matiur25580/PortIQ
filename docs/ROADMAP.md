# Delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 — Enterprise foundation | Monorepo, API/web shells, config validation, health endpoints, security baseline, Docker Compose, CI | Complete |
| M2 — Identity & tenancy | Authentication, organizations, memberships, RBAC, tenant isolation | Complete |
| M3 — Port & vessel registry | Port, terminal, berth and vessel records | Complete |
| M4 — Vessel calls & yard | Vessel calls, berth scheduling, container/yard/gate operations | Complete |
| M5 — Cargo & checkpoints | Tenant-scoped cargo manifests, container linkage, chronological shipment checkpoints, inspection outcomes and evidence metadata | Implemented; CI/review pending |
| M6 — Intelligence & hardening | Organization-level operational aggregates, cargo/inspection/container breakdowns, traceable evidence counts and security boundaries | Implemented; CI/review pending |

## M5 acceptance criteria
- [x] Tenant-scoped cargo manifests with organization-unique references
- [x] Validate vessel-call and container references within the active organization
- [x] Validated draft → submitted → accepted → closed manifest lifecycle
- [x] Append-only chronological cargo checkpoint events with actor and location
- [x] Inspection outcomes and findings linked to a manifest
- [x] Document/evidence metadata with digest and opaque storage reference; no upload endpoint
- [x] Bounded pagination, filtering, validation and tenant-scoped indexes
- [ ] Database-backed tenant-boundary integration tests

## M6 acceptance criteria
- [x] Organization-scoped overview aggregates for manifest status/weight, checkpoints, inspection outcomes, container status and active vessel calls
- [x] Evidence metadata counts and generation timestamp
- [x] No cross-tenant aggregation or client-supplied tenant authority
- [ ] Operational review and production security validation

## Boundaries
No carrier/customs/terminal operating system integration, live cargo tracking, document binary upload/storage, electronic bills of lading, customs clearance, automated inspection decisions, predictive analytics, regulatory certification or deployment is included.
