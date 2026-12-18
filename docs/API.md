# PortIQ API — Milestones 2–24

All routes use the `/api/v1` prefix. Success responses use a `data` envelope and errors use an `error` envelope.

## Organization invitations — M22

- `GET /api/v1/organizations/invitations` returns pending invitations for the authenticated user only. Each result includes membership ID, organization ID/name/slug and assigned role; inactive organizations are omitted.
- `POST /api/v1/organizations/:organizationId/invitations/accept` activates the authenticated user's pending membership. It does not accept a user ID or role from the client; role is retained from the invitation.
- `POST /api/v1/organizations/:organizationId/invitations` remains restricted to users with `members:manage` permission and can invite only an existing active PortIQ account. Organization membership middleware remains the authority for subsequent tenant-scoped requests.

## Organization administration — M24

All endpoints below require an authenticated user and an active membership in the path organization. The server derives the tenant from that membership; a client-supplied organization identifier never grants access.

- GET /api/v1/organizations/:organizationId/members returns active and invited memberships with user display name, email, assigned role and membership status. Owner, admin and operations_manager may read the directory.
- POST /api/v1/organizations/:organizationId/invitations invites an existing active PortIQ account. Owner and admin may invite; only an owner may invite the Admin role. Invitations are pending memberships until the invitee accepts them.
- PATCH /api/v1/organizations/:organizationId/members/:membershipId changes a non-owner membership role. Owner and admin may manage roles; only an owner may assign Admin. The API does not permit assigning the owner role through this endpoint.
- DELETE /api/v1/organizations/:organizationId/members/:membershipId suspends an active membership or revokes a pending invitation. The membership record is retained; suspended users lose active organization access and can be invited again. The final active owner cannot be removed or demoted.
- Invite acceptance remains POST /api/v1/organizations/:organizationId/invitations/accept; the invitee identity and assigned role are derived from the pending membership.

Role matrix: owner and admin can manage members; operations_manager can read the directory only; dispatcher and viewer cannot read or manage member records. Only the owner can grant Admin privileges. These UI controls are convenience affordances; all restrictions are enforced server-side.

## Cargo delivery browser workflow — M24

The Delivery reconciliation workspace supports scheduling against an accepted manifest with active release authorization, recording the final handover and reviewing a non-complete reconciliation. A partial, over-delivered, late or consignee-mismatch handover enters the review queue. A different authorized manager must submit a reasoned decision against the current version; the handover recorder cannot approve their own record. Delivery state transitions and append-only events remain transactionally persisted. Evidence is represented only by an opaque reference; the application does not upload or serve document bytes.

## Distributed rate limiting — M21

Production API-wide and authentication limits use a shared MongoDB counter collection (`rate_limit_counters`). Counter increments use atomic update pipelines and a TTL index removes expired documents; request-time expiry is checked in the update itself, so TTL monitor timing does not extend a rate-limit window. The API-wide namespace is `api` (300 requests per client IP per 15 minutes); authentication routes use the separate `auth` namespace (20 requests per client IP per 15 minutes). All production API instances must use the same MongoDB deployment. MongoDB availability is therefore required for production rate-limit enforcement; store errors fail requests rather than silently reverting to per-process quotas. Development/test environments use the express-rate-limit in-memory default. Ensure hosting proxy trust is configured deliberately so `req.ip` represents the actual client rather than a shared proxy address. See [M21 implementation and operations notes](./milestone-21-distributed-rate-limiting.md).

## Operational metrics — M17/M18

`GET /metrics` is mounted at `/api/v1/metrics` and returns Prometheus text. In production, requests must include `Authorization: Bearer <METRICS_ACCESS_TOKEN>`; missing or invalid credentials receive 401. Configure a unique high-entropy token (minimum 32 characters) through the hosting secret manager and configure the scraper to send it as a secret header. Rotate it through the deployment secret-management process. Keep the endpoint behind a trusted ingress/network policy as an additional layer; never place the token in a URL, query string, dashboard definition or source control. Non-production environments may omit the token for local development. Metrics remain process-local.


## Cargo manifests & checkpoints — M5

The MongoDB-backed integration suite verifies organization-scoped manifest lists and overview aggregates, plus 404 isolation for foreign manifest checkpoint/release reads and status/checkpoint/inspection/document writes. The same user is deliberately a member of both organizations in the regression scenario, ensuring the active route organization—not identity alone—controls data access.

Base path: `/cargo/:organizationId`. Every route requires an authenticated active organization membership. Mutations require owner, admin or operations_manager. The organization scope is derived from membership, never request-body tenant data.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | `/manifests` | Search/list and create cargo manifests |
| PATCH | `/manifests/:manifestId/status` | Advance draft → submitted → accepted → closed |
| GET/POST | `/manifests/:manifestId/checkpoints` | Read and append chronological custody/location events |
| POST | `/manifests/:manifestId/inspections` | Record pass/fail/conditional inspection outcome and findings |
| POST | `/manifests/:manifestId/documents` | Register evidence metadata and opaque storage reference |

Manifest creation validates linked vessel calls and every container against the same organization. Checkpoints are append-only through the API; event time must be later than the latest event for that manifest. Evidence metadata requires a SHA-256 digest, bounded file size and caller-provided storage reference. This API does not upload or serve document bytes.

List query parameters: `q`, `status`, `page` (1-based) and `limit` (1–100).

## Marine service coordination — M7

Base path: `/marine-services/:organizationId`. All routes require authentication and active organization membership; writes require owner, admin or operations_manager.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | `/orders` | List and create vessel-linked marine service orders |
| PATCH | `/orders/:orderId/status` | Advance requested → confirmed → in_progress → completed, or cancel before execution |
| GET | `/orders/:orderId/events` | Read actor-attributed append-only status events |

Supported services: pilotage, tug, mooring, unmooring, bunkering, waste collection, cargo handling and other. Service windows must fit the vessel-call ETA/ETD window. Active orders for the same provider cannot overlap. Every status transition records its actor, timestamp and optional note.

## Port performance intelligence — M8

`GET /performance/:organizationId/overview?from=ISO_DATE&to=ISO_DATE` returns a tenant-scoped reporting period, vessel-call totals, departed/active calls, average turnaround hours, estimated berth hours, marine service totals, completion rate, average completion hours and service-type breakdown. The default reporting period is the preceding 30 days. When either custom boundary is supplied, both `from` and `to` are required; `to` must be later than `from`, and the requested period cannot exceed 366 days. Metrics are deterministic summaries of persisted records, not forecasts, rankings or regulatory determinations.

## Operational query guardrails — M9

Registry, vessel-call and cargo list search terms are escaped and treated as literal text; regular-expression metacharacters do not expand the search pattern. Performance reporting requires paired custom date boundaries and rejects periods longer than 366 days before running database aggregations.

## Operations overview — M6

`GET /cargo/:organizationId/overview` returns a generated-at timestamp and organization-scoped aggregates for cargo manifest counts/weight by status, checkpoint counts by type, inspection outcomes, container counts by status, active vessel calls and evidence metadata count. It is a deterministic operational summary, not a forecast or autonomous recommendation.

## Container dwell intelligence — M10

`GET /performance/:organizationId/container-dwell?terminalId=<id>&limit=25` returns current in-terminal container count, average/maximum dwell, aging bands (under 24 hours, 24 to under 72 hours, and 72 hours or more), terminal/zone breakdown, and the oldest-container review queue. The latest append-only gate event determines whether a container is currently inside. The optional terminal filter must be a valid ObjectId and `limit` is bounded to 1–100. All container, yard-slot and terminal lookups are organization-scoped.

The report is based on recorded gate events; it is not a demurrage invoice, customs hold, live location feed or automated terminal instruction.

## Cargo exception resolution governance — M11

Base path: `/cargo/:organizationId` (same authenticated membership and tenant context as the cargo register). Manager roles create exceptions and make review decisions; the original submitter cannot review their own case.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | `/exceptions` | List bounded tenant-scoped cases and submit a manifest-linked exception |
| POST | `/exceptions/:exceptionId/decision` | Independently resolve or request rework with a reasoned note |
| POST | `/exceptions/:exceptionId/resubmit` | Let the original submitter resubmit a rework-required case |
| GET | `/exceptions/:exceptionId/events` | Read actor-attributed append-only lifecycle history |

Cases use organization-unique references, validated category/severity, conditional state transitions and a maximum of 20 resubmissions. This is internal exception governance only; it does not issue customs decisions, authorize cargo release, mutate inventory, settle claims or certify cargo condition.

## Boundaries

No live carrier/customs/TOS integration, live cargo tracking, binary document upload/storage, electronic bills of lading, customs clearance, automated inspection decisions, predictive analytics or regulatory certification.

---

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

## Cargo exception oversight intelligence — M12

`GET /cargo/:organizationId/exceptions/oversight` returns tenant-scoped lifecycle counts, critical active cases, and a bounded list of the oldest unresolved cases. An exception is flagged stale when it remains `submitted` or `rework_required` more than seven days after creation. The report includes an `asOf` timestamp and whole-day age for each listed case. Results are limited to the 50 oldest stale cases. This is an internal workflow-age signal, not a customs hold, cargo condition assessment, safety determination or regulatory deadline.


## Cargo delivery reconciliation — M13

Base path: `/cargo/:organizationId`. Every route requires an authenticated active organization membership; mutations require owner, admin or operations_manager. Tenant scope is derived from membership, never from request-body organization data.

| Method | Route | Purpose |
|---|---|---|
| GET | `/deliveries?page=&limit=&status=&classification=` | Bounded tenant-scoped delivery register (maximum 50) |
| POST | `/deliveries` | Schedule against an accepted manifest and active release authorization |
| GET | `/deliveries/:deliveryId` | Read delivery details and ordered event history |
| POST | `/deliveries/:deliveryId/handover` | Record package count, recipient identity, handover time and optional opaque evidence reference |
| PATCH | `/deliveries/:deliveryId/review` | Independently accept, dispute or request correction with rationale and expected version |

Expected package count and consignee are copied from the server-side manifest. Complete handovers are recorded directly; partial, late, over-delivered or recipient-mismatch handovers require an independent reasoned review. Evidence references accept approved opaque storage schemes only; this API does not upload file bytes or provide legal proof-of-delivery guarantees.

**Integrity follow-up:** delivery state updates and event appends are currently separate database writes. A process failure between them can leave state without its corresponding event. MongoDB-backed tenant-isolation, concurrent-review and transaction/outbox failure-path tests remain required before production use. See [M13 workflow and integrity notes](./m13-cargo-delivery-reconciliation.md).


## M14 transactional integrity

Cargo delivery scheduling, handover and independent review persist the delivery document and its corresponding immutable event in a single MongoDB transaction. The scheduling transaction rechecks manifest acceptance and active release authorization. Transactions use snapshot read concern and majority write concern; the API requires MongoDB replica-set or sharded-cluster topology for these endpoints. The local Compose stack and CI use a single-node replica set. A standalone MongoDB server is not supported for M14 delivery writes. See [M14 acceptance criteria](./ROADMAP.md#m14-acceptance-criteria).


## Enterprise RBAC — M23

All organization-scoped routes require an active membership; the API derives organization scope and role from the authenticated membership, not client input.

| Capability | Owner | Admin | Operations manager | Dispatcher | Viewer |
|---|---:|---:|---:|---:|---:|
| Read organization | Yes | Yes | Yes | Yes | Yes |
| Read member directory | Yes | Yes | Yes | No | No |
| Invite/manage members | Yes | Yes | No | No | No |
| Read cargo manifests, exceptions and deliveries | Yes | Yes | Yes | Yes | Yes |
| Create/update cargo, exceptions and deliveries | Yes | Yes | Yes | No | No |
| Review own cargo exception/handover | No | No | No | No | No |
| Assign the admin role | Owner only | No | No | No | No |

The cargo:read and cargo:manage policy is centralized in organization access middleware and reused by manifest, cargo exception and cargo delivery mutation routes. Independent-review checks are additional controls: a manager role alone does not permit a submitter or handover recorder to approve their own work. Delivery reviews also require a reasoned decision and the current optimistic-lock version.

M23 validation includes a MongoDB-backed Supertest matrix for organization membership, invitations, cargo reads/writes and exception separation-of-duties; a delivery integration scenario for self-review/dispatcher/viewer denial plus concurrent independent review; and Playwright invitation acceptance for all four non-owner roles. See the M23 runbook at ./milestone-23-rbac-separation-of-duties.md.


## M25 — Organization audit events

GET /api/v1/organizations/:organizationId/audit-events

Owner and Admin roles can query the tenant-scoped audit feed. Supported query parameters: action, actorId, from, to, page (default 1) and limit (default 25, maximum 100). Results are newest-first and include the actor identity, target reference, allowlisted metadata, request ID when available and occurrence timestamp.

Recorded governance actions: organization creation; member invitation, invitation resend, invitation acceptance and invitation revocation; member role changes; and membership suspension. Metadata is limited to operational role/status values and organization slug; credentials, session tokens, invitation secrets and request bodies are never copied into the audit record.

Only Owner and Admin have audit:read. Operations managers, dispatchers, viewers and non-members are denied (403/404 according to membership-disclosure policy). Audit records are append-only at the Mongoose model layer; application update/delete operations are rejected. This does not provide cryptographic tamper evidence, immutable/WORM storage or privileged database-operator protection. Retention, export, external SIEM delivery and independent storage controls remain operational follow-ups.


## M26 — Unified cargo audit events

The M25 audit endpoint now includes cargo lifecycle actions in the same tenant-scoped feed. Cargo actions cover manifest creation and status changes, checkpoints, inspections, document metadata, release authorization/revocation, exception submission/decision/resubmission, and delivery scheduling/handover/review. Filter by the action values exposed by the API's audit action schema; records retain actor, target type/ID, timestamp, request ID and safe metadata. Cargo domain event endpoints remain the detailed operational timelines. The unified feed is an index for governance review, not a replacement for those domain records.
