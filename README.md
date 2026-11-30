# PortIQ

**Enterprise Port, Vessel & Container Operations Platform**

PortIQ is a MERN + TypeScript platform for port authorities, terminal operators, shipping agents, and logistics teams. It is designed to coordinate vessel calls, berth planning, container-yard operations, cargo movements, customs/document checkpoints, and operational visibility across port organizations.

## Current release: Milestone 1 foundation

The repository now contains an initial npm-workspaces monorepo:

- **Web:** React 19, TypeScript, Vite
- **API:** Node.js 22+, Express 5, TypeScript
- **Data:** MongoDB with Mongoose
- **Validation:** Zod-based environment validation and a consistent API error envelope
- **Security baseline:** Helmet, explicit CORS origin, JSON body limits, rate limiting, and request-log redaction
- **Operations:** liveness/readiness endpoints, graceful shutdown, Docker Compose, and GitHub Actions CI
- **Quality:** TypeScript checks, ESLint, Vitest/Supertest API tests, and production builds

### Repository structure

```text
apps/
  api/
    src/
      config/       # environment and database configuration
      middleware/   # centralized error handling
      routes/       # versioned API routes
      app.ts
      server.ts
    tests/
  web/
    src/            # React application
.github/workflows/  # CI
Dockerfile
docker-compose.yml
package.json
```

## Local development

Requirements: Node.js 22+, npm 10+, and Docker (or a local MongoDB instance).

1. Copy `.env.example` to `.env` and adjust values if required.
2. Start MongoDB with `docker compose up -d mongo`.
3. Install dependencies reproducibly: `npm ci`.
4. Start both apps: `npm run dev`.

The web app runs at `http://localhost:5173`; the API runs at `http://localhost:4000`.

- Liveness: `GET /api/v1/health/live`
- Readiness: `GET /api/v1/health/ready`
- API root: `GET /`

Run checks with `npm run check` (or individual `typecheck`, `lint`, `test`, and `build` scripts).

## Product modules

- Organization workspaces, memberships, and role-based access
- Port terminals, berths, vessel registry, vessel calls, and berth schedules
- Container registry, yard locations, gate-in/gate-out, and movement history
- Cargo manifests, shipment milestones, and document/evidence metadata
- Customs and inspection checkpoints with accountable status changes
- Operational dashboards, exception queues, and audit history

## Milestone roadmap

1. **Enterprise foundation** — monorepo, CI, environment validation, API conventions, health checks, local infrastructure
2. **Identity & tenancy** — authentication, organizations, memberships, RBAC, tenant isolation
3. **Port & vessel registry** — ports, terminals, berths, facilities, vessel registry
4. **Vessel calls & yard operations** — berth scheduling, vessel calls, containers, yard slots, gate events
5. **Cargo & checkpoints** — manifests, shipment milestones, inspections, document references, exceptions
6. **Operational intelligence** — dashboards, reporting, audit exports, security and deployment hardening

## Security and domain boundaries

Tenant context must be derived from authenticated membership, never trusted from a client-supplied organization ID. Cross-tenant references must be rejected. Lifecycle transitions and permissions will be enforced server-side as domain modules are introduced.

No live AIS/port-authority integrations, customs-clearance claims, real-time IoT telemetry, or automated regulatory decisions are represented until dedicated integrations and validation exist. This platform is operational software, not a substitute for port regulatory systems.
