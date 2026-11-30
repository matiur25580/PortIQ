# Delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 — Enterprise foundation | Monorepo, API/web shells, config validation, health endpoints, security baseline, Docker Compose, CI | In progress |
| M2 — Identity & tenancy | Authentication, organizations, memberships, RBAC, tenant isolation | Planned |
| M3 — Port & vessel registry | Port/terminal/berth/facility and vessel records | Planned |
| M4 — Vessel calls & yard | Vessel calls, berth scheduling, container/yard/gate operations | Planned |
| M5 — Cargo & checkpoints | Cargo manifests, shipment events, inspections, document metadata | Planned |
| M6 — Intelligence & hardening | Dashboards, reports, audit exports, security review, deployment readiness | Planned |

## M1 acceptance criteria

- [x] npm workspace monorepo with React/TypeScript/Vite and Express/TypeScript
- [x] Zod environment validation
- [x] Versioned API and consistent error handling
- [x] Liveness and database readiness endpoints
- [x] Helmet, CORS, body-size limits, rate limiting, and log redaction
- [x] Docker Compose development MongoDB service
- [x] GitHub Actions verification workflow
- [x] Initial API integration tests
- [ ] Generate and commit npm lockfile using Node 22/npm 10
- [ ] Run typecheck, lint, tests, and production builds successfully in CI
- [ ] Review CI output and resolve any issues before marking M1 complete
