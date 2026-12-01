# PortIQ API — Milestones 2–4

All routes use the `/api/v1` prefix. Success responses use a `data` envelope and errors use an `error` envelope.

## Identity and organizations
See [Milestone 2 identity and tenancy](./milestone-2-identity-tenancy.md). Organization-scoped routes require a bearer token and active membership. Tenant context is resolved server-side.

## Vessel calls and yard operations — M4

Base path: `/operations/:organizationId`. Every endpoint requires an authenticated active organization membership; writes require owner, admin or operations_manager. Tenant identity is derived from the membership, never from the request body.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | `/vessel-calls` | List and schedule vessel calls |
| PATCH | `/vessel-calls/:callId/status` | Advance a validated call lifecycle |
| GET/POST | `/containers` | List and register ISO-style container identifiers |
| POST | `/containers/:containerId/yard-assignment` | Assign a container to a capacity-limited yard slot |
| GET/POST | `/yard-slots` | List and configure terminal yard slots |
| GET/POST | `/containers/:containerId/gate-events` | Read and append gate-in/gate-out events |

Vessel-call scheduling verifies active vessel/port/terminal/berth references in the same tenant, checks vessel length/draft against berth limits and rejects overlapping active calls. Allowed lifecycle transitions are scheduled → arrived → berthed → departed, with cancellation before berthing. Container numbers and yard-slot codes are tenant-unique. Gate events are append-only through the API and require alternating gate-in/gate-out direction.


## Port and vessel registry — M3

Base path: `/registry/:organizationId`. The organization ID selects a workspace; membership middleware verifies access before any registry operation.

| Method | Route | Access |
|---|---|---|
| GET/POST | `/ports` | Member / owner, admin, operations_manager |
| PATCH | `/ports/:portId` | Owner, admin, operations_manager |
| GET/POST | `/terminals` | Member / manager |
| GET/POST | `/berths` | Member / manager |
| GET/POST | `/vessels` | Member / manager |
| PATCH | `/vessels/:vesselId` | Owner, admin, operations_manager |

List query parameters: `q`, `status`, `page` (1-based), and `limit` (1–100). The response includes `items` and pagination metadata. Terminal listing supports optional `portId`; berth listing supports optional `terminalId`.

Port fields: code, name, country, optional UN/LOCODE, timezone and status. Terminal fields: parent port, code, name, type and status. Berth fields: parent port and terminal, code, name, length and maximum draft in metres, status. Vessel fields: name, IMO, optional MMSI/call sign, type, flag and dimensions in metres.

Writes validate referenced parent resources inside the same organization. Compound unique indexes enforce tenant-level port/terminal/berth codes and vessel IMO/MMSI identifiers. No live AIS, vessel-call, berth-reservation, customs or regulatory integration is included.
