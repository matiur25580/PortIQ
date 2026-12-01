# PortIQ

**Enterprise Port, Vessel & Container Operations Platform**

PortIQ is a MERN + TypeScript platform for port authorities, terminal operators, shipping agents, and logistics teams coordinating vessel calls, berth planning, container-yard operations, cargo movements, document checkpoints and operational visibility.

## Technology
React 19, TypeScript, Vite; Node.js 22+, Express 5, TypeScript; MongoDB/Mongoose; Zod; Helmet; Docker Compose; GitHub Actions; Vitest/Supertest.

## Implemented milestones
- **M1 — Enterprise foundation:** monorepo, API conventions, validated configuration, health checks, security baseline, Docker and CI.
- **M2 — Identity & tenancy:** authentication, organizations, memberships, roles and server-derived tenant isolation.
- **M3 — Port & vessel registry:** tenant-scoped ports, terminals, berths and vessel directory with search, filters, pagination, validation and tenant-unique identifiers.\n- **M4 — Vessel calls & yard operations:** berth-window scheduling, vessel-call lifecycle, container registry, capacity-limited yard slots, container assignment and append-only gate movement events.

## Local development
1. Use Node.js 22+ and npm 10+.
2. Copy `.env.example` to `.env`; set a unique access-token secret.
3. Start MongoDB with `docker compose up -d mongo`.
4. Run `npm ci`, then `npm run dev`.

Web: http://localhost:5173 · API: http://localhost:4000

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## M3 API
All routes require authentication and active organization membership. Base path: `/api/v1/registry/:organizationId`.
- `GET/POST /ports`, `PATCH /ports/:portId`
- `GET/POST /terminals`
- `GET/POST /berths`
- `GET/POST /vessels`, `PATCH /vessels/:vesselId`

Registry writes are limited to owners, admins and operations managers. Terminal and berth parent references are validated within the same organization.

## Boundaries
No live AIS/port-authority integration, vessel-call schedule, berth reservation, customs clearance, container inventory, real-time IoT telemetry or automated regulatory decision is represented. This is operational software, not a substitute for official port systems or regulatory processes.
