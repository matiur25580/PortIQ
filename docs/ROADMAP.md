# Delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 — Enterprise foundation | Monorepo, API/web shells, config validation, health endpoints, security baseline, Docker Compose, CI | Complete |
| M2 — Identity & tenancy | Authentication, organizations, memberships, RBAC, tenant isolation | Complete |
| M3 — Port & vessel registry | Port, terminal, berth and vessel records | Complete |
| M4 — Vessel calls & yard | Vessel calls, berth scheduling, container/yard/gate operations | Implemented; CI/review pending |
| M5 — Cargo & checkpoints | Cargo manifests, shipment events, inspections, document metadata | Planned |
| M6 — Intelligence & hardening | Dashboards, reports, audit exports, security review, deployment readiness | Planned |

## M3 acceptance criteria
- [x] Tenant-scoped ports and tenant-unique codes
- [x] Terminals reference active ports in the same organization
- [x] Berths reference active terminals and parent ports in the same organization
- [x] Vessel registry with IMO identity and validated dimensions
- [x] Search, status filtering and bounded pagination
- [x] Server-derived organization scope and role-gated writes
- [ ] Database-backed tenant-boundary and registry integration tests
- [ ] CI review before merge
