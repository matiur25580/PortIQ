# Milestone 3 — Port, Terminal, Berth & Vessel Registry

## Delivered scope
- Tenant-scoped port records with tenant-unique port codes and optional UN/LOCODE.
- Terminal records linked to an active port in the same organization.
- Berths linked to an active terminal and its parent port in the same organization.
- Vessel directory with IMO identity, optional MMSI/call sign, vessel type, flag and dimensions.
- Search, status filtering, deterministic sorting and bounded pagination.
- Active organization members can read; owner, admin and operations_manager can write.
- Tenant IDs are derived from authenticated membership, never from client body/query data.
- Compound unique indexes enforce tenant-level codes and vessel identifiers.

## API
All endpoints require a bearer access token and active membership. Prefix: `/api/v1/registry/:organizationId`.

| Method | Route | Access |
|---|---|---|
| GET/POST | `/ports` | Member / manager |
| PATCH | `/ports/:portId` | Manager |
| GET/POST | `/terminals` | Member / manager |
| GET/POST | `/berths` | Member / manager |
| GET/POST | `/vessels` | Member / manager |
| PATCH | `/vessels/:vesselId` | Manager |

List query: `q`, `status`, `page` (default 1), `limit` (default 25, maximum 100). Terminals also accept `portId`; berths accept `terminalId`.

## Data boundaries
This is an operational directory, not a live port-authority feed. No AIS integration, vessel-call scheduling, berth occupancy reservation, customs clearance, container inventory or regulatory certification is claimed. Official UN/LOCODE verification and navigational constraints require validated sources. Use synthetic records until operational data governance is reviewed.
