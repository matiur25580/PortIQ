# PortIQ

**Enterprise Port, Vessel & Container Operations Platform**

PortIQ is a MERN + TypeScript platform for port authorities, terminal operators, shipping agents, and logistics teams. It is designed to coordinate vessel calls, berth planning, container-yard operations, cargo movements, customs/document checkpoints, and operational visibility across port organizations.

## Product modules
- Organization workspaces, memberships, and role-based access
- Port terminals, berths, vessel registry, vessel calls, and berth schedules
- Container registry, yard locations, gate-in/gate-out, and movement history
- Cargo manifests, shipment milestones, and document/evidence metadata
- Customs and inspection checkpoints with accountable status changes
- Operational dashboards, exception queues, and audit history

## Engineering direction
- React, TypeScript, Vite; Node.js, Express, TypeScript; MongoDB/Mongoose
- Tenant context derived from authenticated membership, never request-supplied tenant IDs
- Zod request validation, explicit lifecycle transitions, pagination, and indexed tenant queries
- Append-only operational event history and auditable actor attribution

## Milestone plan
1. Enterprise monorepo foundation, CI, environment validation, API conventions
2. Identity, organizations, memberships, RBAC, and tenant isolation
3. Port/terminal/berth and vessel registry
4. Vessel calls, berth scheduling, container and yard operations
5. Cargo, documents, customs checkpoints, and operational exceptions
6. Dashboards, reporting, security hardening, and deployment readiness

## Boundaries
No live AIS/port authority integrations, customs clearance claims, or real-time IoT telemetry are represented until dedicated integrations and validation exist. This project is an operational software prototype, not a substitute for port regulatory systems.
