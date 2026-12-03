# Milestone 10 — Container dwell-time & yard aging intelligence

## Purpose
Provide a read-only, tenant-scoped view of containers currently inside a terminal based on their latest recorded gate event. Operations teams can see average and maximum current dwell, aging bands, terminal/zone exposure and the oldest containers requiring human review.

## Current-yard derivation
- Gate events are append-only records with container, direction, event time and recording actor.
- For each container, the report sorts recorded gate events newest-first and selects the latest event.
- A container is considered inside only when its latest recorded gate direction is `in`.
- Dwell duration is calculated from the latest gate-in timestamp to the report's `asOf` timestamp.
- Containers with a latest gate-out are excluded from current-yard dwell.
- Negative durations (future-dated gate events) are excluded from the report rather than presented as valid dwell.

## Reporting
- Summary: current in-terminal count, average/maximum dwell and three aging bands.
- Aging bands: under 24 hours, 24 to under 72 hours, and 72 hours or more.
- Terminal/zone breakdown: container count, average dwell and count at or above 72 hours.
- Oldest-container review queue: bounded top-N list (1–100) with container identifier/type/status, terminal, zone, slot, last gate-in and dwell duration.
- Optional terminal filter is validated as a MongoDB ObjectId.

## API
`GET /api/v1/performance/:organizationId/container-dwell?terminalId=<id>&limit=25`

The endpoint requires an authenticated active organization membership. It derives tenant scope from the server-resolved membership and constrains every container, yard-slot and terminal lookup to that same organization. The result contains `asOf`, threshold definitions, `summary`, `byZone`, `oldest`, `limit` and the applied terminal filter.

## UI
The operations workspace includes a Container Dwell report with aging distribution, terminal/zone breakdown and a refreshable oldest-container review queue.

## Validation and boundaries
- API tests cover response shape, empty state, invalid terminal filters and bounded result limits.
- Query processing starts from organization-filtered gate events and uses compound container/time indexes.
- This report is not an invoice or contractual demurrage calculation. It does not determine free-time allowances, tariffs, customs holds, physical availability, or container location between recorded gate events.
- No live TOS, gate OCR, GPS, AIS, customs, carrier or terminal integration is included. It does not issue automated movement or release instructions.
