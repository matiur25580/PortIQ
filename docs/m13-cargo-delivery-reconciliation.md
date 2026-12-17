# M13 — Cargo delivery reconciliation & proof-of-handover

## Purpose
Provide an internal, tenant-scoped operational record connecting an accepted cargo manifest and its active release authorization to one final delivery handover and an independent reconciliation decision.

## Workflow
1. An organization owner, admin or operations manager schedules a delivery against an accepted manifest with an active cargo release. Expected package count and consignee are copied from the server-side manifest; the client cannot override them.
2. A delivery reference is unique within its organization and a manifest can have only one delivery case.
3. An authorized operations manager records one handover: actual timestamp, delivered package count, recipient name/role/reference and optional opaque evidence reference.
4. Deterministic classification:
   - `completed`: expected package count delivered to the named consignee on or before the appointment.
   - `partial`: fewer packages delivered.
   - `exception`: over-delivery or late handover.
   - `disputed`: consignee identity mismatch or explicit discrepancy.
5. Non-completed handovers require a reasoned decision by a different authorized user. Decisions accept, reject into disputed state, or request correction. Expected version protects against stale writes.
6. Delivery events retain actor, action, rationale, version and occurrence time.

## API
All routes require a valid bearer token and active organization membership. Organization scope is resolved from the membership middleware and never accepted from the request body.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/cargo/:organizationId/deliveries?page=&limit=&status=&classification=` | Bounded delivery register (maximum 50) |
| POST | `/api/v1/cargo/:organizationId/deliveries` | Schedule against accepted manifest and active release |
| GET | `/api/v1/cargo/:organizationId/deliveries/:deliveryId` | Delivery detail and ordered event history |
| POST | `/api/v1/cargo/:organizationId/deliveries/:deliveryId/handover` | Record the final handover |
| PATCH | `/api/v1/cargo/:organizationId/deliveries/:deliveryId/review` | Independent review with expected version |

### Handover body
```json
{
  "deliveredPackages": 120,
  "actualHandoverAt": "2026-12-03T10:00:00.000Z",
  "recipientName": "Consignee Ltd",
  "recipientRole": "warehouse_manager",
  "recipientReference": "REC-1001",
  "evidenceReference": "vault://evidence/opaque-reference"
}
```

Evidence references are metadata only and accept approved `vault://`, `s3://`, or `gs://` schemes. The API does not accept public HTTP links or upload file bytes.

### Review body
```json
{
  "decision": "accept",
  "rationale": "Recipient and package reconciliation independently checked against the manifest.",
  "expectedVersion": 2
}
```

## Security and integrity
- Every read/write is tenant-scoped using the active organization membership.
- Mutations require owner, admin or operations_manager role.
- Expected packages and consignee are derived from the accepted manifest, and release authorization is rechecked at scheduling.
- Unique organization/manifest and organization/reference indexes prevent duplicate delivery cases.
- Conditional state/version updates reject stale concurrent writes with HTTP 409.
- The handover recorder cannot review their own handover.
- Event records are append-only at the schema layer and carry organization, actor, action, rationale, version and timestamp.
- List results are bounded and deterministically sorted.

## Operational boundaries and known follow-up
This is an internal workflow record, not a carrier integration, GPS tracking system, electronic signature, customs release, proof admissible in court, cargo insurance decision, inventory ledger or guaranteed chain-of-custody certification. Evidence storage remains an external integration boundary; only references and metadata are stored.

M14 moves delivery scheduling, handover and independent review state changes plus their append-only event writes into one MongoDB transaction. The scheduling transaction rechecks accepted manifest state and active release authorization before creating the delivery record. Transaction options use snapshot read concern and majority write concern. Local Docker Compose and CI run a single-node replica set. Production must use a replica set or sharded cluster; standalone MongoDB is not supported for these write paths. CI verifies rollback when event validation fails and verifies a successful state/event commit. M15 adds a database-backed concurrent-review race test: two independent reviewers submit the same expected version in parallel; one transition and one version-matched event must commit, while the losing request receives HTTP 409. The test also verifies the winning reviewer attribution and cross-tenant detail isolation. Production multi-node replica-set failover/backup validation and browser-level multi-user workflow coverage remain follow-up work.
