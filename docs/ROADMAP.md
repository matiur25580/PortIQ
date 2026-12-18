# Delivery roadmap

| Milestone | Scope | Status |
|---|---|---|
| M1 — Enterprise foundation | Monorepo, API/web shells, config validation, health endpoints, security baseline, Docker Compose, CI | Complete |
| M2 — Identity & tenancy | Authentication, organizations, memberships, RBAC, tenant isolation | Complete |
| M3 — Port & vessel registry | Port, terminal, berth and vessel records | Complete |
| M4 — Vessel calls & yard | Vessel calls, berth scheduling, container/yard/gate operations | Complete |
| M5 — Cargo & checkpoints | Tenant-scoped cargo manifests, container linkage, chronological shipment checkpoints, inspection outcomes and evidence metadata | Complete on main; database-backed tenant-isolation coverage added |
| M6 — Intelligence & hardening | Organization-level operational aggregates, cargo/inspection/container breakdowns, traceable evidence counts and security boundaries | Implemented; production security review remains a follow-up |
| M7 — Marine service coordination | Tenant-scoped pilotage, tug, mooring and terminal service orders, provider schedule conflict prevention, validated lifecycle and append-only status events | Complete |
| M8 — Port performance intelligence | Deterministic vessel turnaround, berth-hour and marine-service completion scorecards with bounded reporting periods | Complete |
| M9 — Operational query guardrails & cargo release authorization | Literal-text search, bounded reporting windows, evidence-gated manifest release and reasoned revocation | Complete |
| M10 — Container dwell intelligence | Current yard occupancy, dwell aging bands, terminal/zone exposure and oldest-container review queue | Complete |
| M11 — Cargo exception resolution governance | Manifest-linked discrepancy cases, independent review, corrective resubmission and append-only decision history | Complete |

| M12 — Cargo exception oversight intelligence | Tenant-scoped stale-case aging, critical-case visibility and bounded oldest-unresolved review queue | Complete |
| M13 — Cargo delivery reconciliation | Release-linked delivery scheduling, handover classification, independent discrepancy review and actor-attributed history | Implemented; M14 adds transactional persistence and database-backed rollback verification |
| M14 — Transactional delivery audit integrity | Atomic delivery state/event writes, transaction-safe authorization rechecks, replica-set integration and failure-path tests | Complete on main; exact-head CI passed |
| M15 — Concurrent review integrity | Concurrent independent reviewer compare-and-set and tenant-isolated event history tests | Complete on main; exact-head CI passed |
| M16 — Production readiness & security hardening | Fail-fast production configuration, safe cookie/error handling, graceful shutdown and operational readiness documentation | Complete on main; deployment-specific operator validation remains |
| M17 — Operational resilience & observability | Request correlation IDs, privacy-conscious structured request logs, bounded-cardinality Prometheus HTTP/process metrics and operational validation guidance | Complete on main; target-host operator validation remains |
| M18 — Metrics endpoint access control | Require a high-entropy bearer token for metrics scraping in production, constant-time token comparison, configuration validation and access-control regression tests | Complete on main (PR #28; exact-head CI and CodeQL passed) |
| M19 — Production operations validation | Deployment verification runbook for health probes, authenticated metrics scraping, alerting, backup/restore, failover, secret rotation and security sign-off | Runbook complete; target-host evidence and operator sign-off pending |
| M20 — Security threat model & control validation | Document assets, trust boundaries, STRIDE threats, existing controls, residual risks and evidence-backed security acceptance gates | Threat model drafted; independent review and remediation pending |
| M21 — Distributed rate limiting | Atomic shared counters for API and authentication limits, TTL cleanup, namespace isolation and multi-instance regression coverage | Implemented; production multi-instance validation pending |
| M22 — Multi-user browser workflows & tenant access | Playwright browser coverage for registration, organization creation, invitation acceptance, workspace access and cross-tenant denial | Complete on main; exact-head browser CI passed |
| M23 — Enterprise RBAC & separation of duties | Centralized cargo permissions, five-role API/browser matrix, manager-only mutations and independent cargo exception/delivery review | Complete on main |

## M5 acceptance criteria
- [x] Tenant-scoped cargo manifests with organization-unique references
- [x] Validate vessel-call and container references within the active organization
- [x] Validated draft → submitted → accepted → closed manifest lifecycle
- [x] Append-only chronological cargo checkpoint events with actor and location
- [x] Inspection outcomes and findings linked to a manifest
- [x] Document/evidence metadata with digest and opaque storage reference; no upload endpoint
- [x] Bounded pagination, filtering, validation and tenant-scoped indexes
- [x] Database-backed tenant-boundary integration tests for manifest lists, cross-tenant child-record reads/writes, status changes and overview aggregates

## M6 acceptance criteria
- [x] Organization-scoped overview aggregates for manifest status/weight, checkpoints, inspection outcomes, container status and active vessel calls
- [x] Evidence metadata counts and generation timestamp
- [x] No cross-tenant aggregation or client-supplied tenant authority
- [x] Operational aggregates are tenant-scoped and derived from persisted records
- [ ] Operational review and production security validation

## Boundaries
No carrier/customs/terminal operating system integration, live cargo tracking, document binary upload/storage, electronic bills of lading, customs clearance, automated inspection decisions, predictive analytics, regulatory certification or deployment is included.

## M7 acceptance criteria
- [x] Tenant-scoped marine service orders linked to active vessel calls
- [x] Support pilotage, tug, mooring, unmooring, bunkering, waste collection and cargo handling service types
- [x] Require service windows to fit the vessel-call window and reject overlapping provider assignments
- [x] Validate requested → confirmed → in-progress → completed lifecycle with cancellation before execution
- [x] Record actor-attributed, chronological service status events
- [x] Enforce manager-only writes, tenant-scoped reads and bounded list pagination
- [x] Add model validation and tenant/index tests

## M8 acceptance criteria
- [x] Provide tenant-scoped vessel call and marine service performance aggregates
- [x] Calculate completed-call turnaround and estimated berth hours from recorded timestamps
- [x] Calculate service completion rate, average completion time and service-type breakdown
- [x] Bound reporting period with validated start/end parameters
- [x] Expose performance workspace in the operations UI
- [x] Keep outputs deterministic and explicitly non-predictive
- [x] Database-backed tenant-boundary and aggregate integration tests for marine services and performance reporting


## M9 acceptance criteria
- [x] Escape regular-expression metacharacters in user-provided search terms so list search behaves as literal text
- [x] Require both reporting-period boundaries when either custom boundary is supplied
- [x] Reject reversed and greater-than-366-day performance reporting windows before database aggregation
- [x] Add unit and route-validation regression tests for the new guardrails
- [x] Cumulative main-branch CI passes at the current repository head
- [ ] Complete operational review and production security validation


## M10 acceptance criteria
- [x] Derive current terminal occupancy from the latest append-only gate event per container
- [x] Scope gate events, containers, yard slots and terminals to the active organization
- [x] Calculate average/maximum dwell and under-24h, 24–72h and 72h+ aging bands
- [x] Provide terminal/zone breakdown and bounded oldest-container review list
- [x] Validate terminal filters and result limits before aggregation
- [x] Add read-only operations workspace and API documentation
- [x] Add route tests for summary, empty state, tenant pipeline, and query bounds
- [x] Cumulative main-branch CI passes at the current repository head
- [ ] Complete operational review and production hardening

### M9 cargo release acceptance criteria
- [x] Authorize only accepted manifests with a latest passing inspection
- [x] Require bill-of-lading and packing-list evidence metadata before release
- [x] Enforce one release per manifest and organization-unique release references
- [x] Record actor-attributed authorization and reasoned revocation events
- [x] Preserve tenant-scoped APIs, UI status and integration coverage


## M11 acceptance criteria
- [x] Create tenant-scoped exception cases linked to a manifest with organization-unique references
- [x] Validate category, severity, description and requested corrective action
- [x] Enforce manager-only case creation and decisions, with server-derived tenant identity
- [x] Prevent submitters from reviewing their own exceptions
- [x] Support submitted, rework-required and resolved decisions with conditional state updates
- [x] Allow only the original submitter to resubmit a rework-required case, with a bounded resubmission count
- [x] Record actor-attributed append-only lifecycle events
- [x] Provide bounded list API, React exception workspace, schema tests and API documentation
- [x] Cumulative main-branch CI passes at the current repository head
- [ ] Complete operational review and production hardening

M11 is internal exception governance only. It does not issue customs decisions, authorize cargo release, change inventory, settle claims, or certify cargo condition.


## M12 acceptance criteria
- [x] Provide tenant-scoped lifecycle counts for cargo exception cases
- [x] Flag submitted/rework-required cases older than a fixed seven-day age threshold
- [x] Surface critical active cases and a bounded oldest-stale review queue
- [x] Keep the report read-only and derive tenant scope from authenticated membership
- [x] Add deterministic age/status calculation tests and responsive workspace metrics
- [x] Document the reporting boundary and avoid implying customs/safety decisions
- [x] Cumulative main-branch CI passes at the current repository head
- [ ] Complete operational review and production hardening


## M13 acceptance criteria — Cargo delivery reconciliation
- [x] Schedule tenant-scoped delivery cases only against accepted manifests with active release authorization
- [x] Derive expected package count and consignee from the server-side manifest
- [x] Enforce one delivery per manifest and organization-scoped unique delivery references
- [x] Capture final handover timestamp, package count, recipient identity and safe evidence metadata
- [x] Deterministically classify complete, partial, late/over-delivered and consignee-mismatch handovers
- [x] Require independent reasoned review for non-complete handovers
- [x] Use conditional state/version updates to reject stale writes
- [x] Record actor-attributed delivery and review events
- [x] Add bounded API, operations workspace, policy tests and API/workflow documentation
- [x] Add MongoDB-backed tenant-isolation and event-consistency integration tests (M5/M14 coverage)
- [ ] Add multi-user browser workflow tests
- [x] Make delivery state changes and audit-event persistence atomic with MongoDB replica-set transactions (M14)
- [x] Run concurrent-review and transaction rollback integration tests against the persistence guarantees (M14/M15)

M13 is internal delivery reconciliation only. It does not integrate with carriers, track live locations, issue customs decisions, initiate payments, upload binary evidence or guarantee legal proof of delivery.


## M14 acceptance criteria — Transactional delivery audit integrity
- [x] Introduce a shared MongoDB transaction boundary using snapshot read concern and majority write concern
- [x] Persist delivery scheduling and its initial event in the same transaction
- [x] Re-check accepted manifest state and active release authorization inside the scheduling transaction
- [x] Persist handover state/version changes and the handover event in the same transaction
- [x] Persist independent review state/version changes and the review event in the same transaction
- [x] Add a database integration test proving event validation failure rolls back the delivery state change
- [x] Add a successful transaction integration assertion proving the state and event commit together
- [x] Configure local Docker Compose and CI MongoDB instances as replica sets
- [x] Verify exact-head typecheck, lint, complete test suite, build and Docker runtime in GitHub Actions (main commit `996e361c564a693d0e281c6bf41b635358f2cd98`; CI and CodeQL passed)

M14 guarantees atomicity only for the delivery document and its event writes when MongoDB transactions are available. Production MongoDB must run as a replica set or sharded cluster; standalone MongoDB deployments are unsupported for these write paths. CI uses a single-node replica set and does not simulate production failover or multi-node quorum behavior.


## M15 acceptance criteria — Concurrent delivery review integrity
- [x] Exercise two authorized reviewers concurrently submitting the same delivery version against a MongoDB replica set
- [x] Assert exactly one review succeeds and the stale competing review receives HTTP 409
- [x] Assert the committed delivery version advances once and exactly one review event is appended
- [x] Verify the final reviewer attribution belongs to the winning reviewer
- [x] Verify another tenant cannot read the delivery or its event history
- [ ] Validate production replica-set topology, backup/restore and failover behavior in the target hosting environment
- [ ] Add browser-level multi-user workflow coverage when a browser test harness is available

The concurrency test proves optimistic compare-and-set behavior under the single-node replica-set CI topology. It does not simulate multi-node elections, network partitions, production backup recovery or browser-session coordination.

## M17 acceptance criteria — Operational resilience & observability
- [x] Generate per-request UUID correlation IDs and return them in the `X-Request-Id` response header
- [x] Preserve structured HTTP request logging and redact authorization/cookie headers
- [x] Expose Prometheus-compatible request counters and latency histograms using route templates, not raw URLs
- [x] Expose process uptime and memory gauges without caching metric responses
- [x] Keep metrics process-local and document multi-instance aggregation and ingress restrictions
- [x] Add automated coverage for request IDs and metrics output
- [ ] Verify readiness/liveness, log redaction, scrape access policy and external alerting in target hosting
- [ ] Complete backup/restore, failover, threat-model and independent security validation


## M17 acceptance criteria — Operational resilience & observability
- [x] Generate per-request UUID correlation IDs and return them in the `X-Request-Id` response header
- [x] Preserve structured HTTP request logging and redact authorization/cookie headers
- [x] Expose Prometheus-compatible request counters and latency histograms using route templates, not raw URLs
- [x] Expose process uptime and memory gauges without caching metric responses
- [x] Keep metrics process-local and document multi-instance aggregation and ingress restrictions
- [x] Add automated coverage for request IDs and metrics output
- [ ] Verify readiness/liveness, log redaction, scrape access policy and external alerting in target hosting
- [ ] Complete backup/restore, failover, threat-model and independent security validation

## M18 acceptance criteria — Metrics endpoint access control
- [x] Require a high-entropy bearer token for metrics access in production
- [x] Reject missing and invalid credentials with a generic 401 response
- [x] Compare supplied and configured token values using a constant-time comparison after length validation
- [x] Validate production startup fails when the metrics token is missing or shorter than 32 characters
- [x] Keep metrics tokens out of logs and responses
- [x] Document secret provisioning, scraper authorization and rotation responsibilities
- [x] Verify exact-head CI, Docker runtime and CodeQL before merge (PR #28; CI and CodeQL passed)


## M20 acceptance criteria — Security threat model & control validation
- [x] Identify sensitive assets, trust boundaries and security-relevant data flows from the current implementation
- [x] Map authentication, refresh-session, tenant authorization, metrics access, logging and infrastructure threats to existing controls
- [x] Distinguish implemented controls from assumptions and deployment-dependent controls
- [x] Record residual risks, recommended tests and evidence required for sign-off
- [ ] Obtain independent security review and threat-model challenge
- [ ] Resolve or formally accept high/critical findings with an accountable owner
- [ ] Verify deployment-specific TLS, ingress, secrets, monitoring, backup and recovery controls


## M21 acceptance criteria — Distributed rate limiting
- [x] Replace production process-local API-wide quota storage with shared MongoDB-backed counters
- [x] Use atomic update pipelines so concurrent API instances increment the same client counter
- [x] Keep API-wide and authentication quotas in independent namespaces
- [x] Use request-time expiry checks and a TTL index for eventual storage cleanup
- [x] Fail closed on shared-store errors rather than silently downgrade production to local memory
- [x] Preserve in-memory defaults for development and test environments
- [x] Add regression tests for shared instances, namespace isolation, decrement, reset and reset timestamps
- [x] Document shared database, proxy trust and operational limitations
- [ ] Validate quotas across multiple deployed API instances using the target hosting proxy topology
- [ ] Load-test rate-limit contention and confirm MongoDB capacity/latency under expected traffic


## M22 acceptance criteria — Multi-user browser workflows & tenant access
- [x] Expose only the signed-in user's pending organization invitations
- [x] Allow an authenticated invitee to accept an invitation from the workspace UI
- [x] Add a browser test for owner registration and organization creation
- [x] Add a second-user invitation and browser-based acceptance flow
- [x] Verify the invited member can open the organization workspace
- [x] Verify an unrelated account cannot read the organization (404) and sees no membership in its workspace
- [x] Run the browser workflow in a dedicated CI job with an isolated MongoDB replica set and Chromium
- [ ] Expand browser coverage to manager/dispatcher/viewer permissions and cargo handover independent-review workflows
- [ ] Validate against the production-like reverse proxy, cookie and HTTPS topology


## M23 acceptance criteria — Enterprise RBAC & separation of duties
- [x] Define one explicit cargo permission policy: all active organization roles may read cargo; only owner, admin and operations_manager may manage cargo.
- [x] Reuse the centralized cargo permission policy across manifest, cargo exception and cargo delivery write routes.
- [x] Verify owner/admin/operations_manager member-list access and dispatcher/viewer denial.
- [x] Verify only owner/admin can invite organization members; operations_manager, dispatcher and viewer receive 403.
- [x] Verify all five roles can read tenant-scoped cargo manifests.
- [x] Verify dispatcher and viewer cannot create cargo manifests or decide cargo exceptions.
- [x] Verify an exception submitter cannot review their own exception and an independent manager can resolve it.
- [x] Verify dispatcher/viewer cannot review cargo delivery handovers and the handover recorder cannot self-review.
- [x] Preserve optimistic concurrency: two independent manager reviews produce one success and one stale-version conflict.
- [x] Add browser workflows for admin, operations_manager, dispatcher and viewer invitation acceptance and assigned-role display.
- [x] Add API permission matrix and browser regression coverage to CI.
- [x] Extend UI workflows to member role administration and complete end-to-end cargo handover/review interactions.
- [ ] Obtain independent security review and production-host ingress/session validation.


## M24 — Organization administration & cargo operations UX

| Milestone | Scope | Status |
|---|---|---|
| M24 — Organization administration & cargo operations UX | Member directory, owner/admin invitations and role management, invitation revocation, membership suspension, owner-only admin assignment, and browser-level cargo handover with independent review | Complete on main; production HTTPS/proxy/cookie validation remains |

## M24 acceptance criteria
- [x] Add an organization access workspace for owner/admin member administration and operations-manager read-only member oversight.
- [x] Display active and invited memberships with assigned roles and status.
- [x] Invite existing active PortIQ accounts with explicit role assignment.
- [x] Restrict Admin invitations and Admin role assignment to organization owners; admin UI never offers Admin assignment.
- [x] Allow owner/admin role changes for non-owner memberships while preserving the owner role and final-owner safeguards.
- [x] Allow owners/admins to suspend active memberships and revoke pending invitations; suspended memberships are excluded from the active directory and can be re-invited.
- [x] Add responsive member controls, accessible labels, confirmation for access revocation and actionable status feedback.
- [x] Add browser coverage for owner invitation, Admin assignment, pending invitation cancellation, role change and membership suspension.
- [x] Add browser coverage that schedules a released cargo delivery, records a partial handover and completes an independent Admin review.
- [x] Verify final delivery state/version and append-only review event through the API after the browser workflow.
- [ ] Verify the organization and cargo workflows against the production-like HTTPS/proxy/cookie topology.

M24 remains an internal organization administration and cargo reconciliation experience. It does not send email invitations, provision external identities, upload evidence files, or provide legal proof-of-delivery or customs clearance.


## M25 — Enterprise audit trail & organization governance

| Milestone | Scope | Status |
|---|---|---|
| M25 — Enterprise audit trail & organization governance | Actor-attributed, tenant-scoped append-only governance events and owner/admin audit feed | Implemented; exact-head CI, browser/API integration and CodeQL validation pending |

## M25 acceptance criteria
- [x] Record organization creation with actor, target, timestamp and request correlation ID.
- [x] Record member invitation, resend, acceptance, revocation, role changes and suspension with safe before/after metadata.
- [x] Expose a paginated, newest-first audit feed with action, actor and time-range filters.
- [x] Restrict audit reads to organization owners and admins; preserve tenant isolation and non-member 404 behavior.
- [x] Reject model-level update/delete operations so audit events are append-only through application models.
- [x] Add MongoDB-backed integration tests for event creation, actor attribution, role metadata, role-based access and append-only enforcement.
- [ ] Extend audit coverage to cargo exception/release/manifest and delivery workflows.
- [ ] Validate retention, backup, export/SIEM integration and privileged-database tamper controls in target hosting.
- [ ] Obtain independent security review and production-host HTTPS/proxy/session validation.

M25 currently covers organization lifecycle and membership governance events. Existing cargo-specific event streams remain the operational record for cargo workflows; unifying those into the enterprise audit feed is a follow-up, not a claimed completed capability.


## M26 — Unified cargo audit & compliance intelligence

| Milestone | Scope | Status |
|---|---|---|
| M26 — Unified cargo audit & compliance intelligence | Add actor-attributed cargo manifest, checkpoint, inspection, document metadata, release, exception and delivery events to the organization audit feed | Implemented; CI, integration and CodeQL validation pending |

## M26 acceptance criteria
- [x] Extend audit event schema for cargo manifest, exception and delivery targets and explicit action types.
- [x] Capture manifest creation/status changes, checkpoints, inspections, document metadata, release authorization and revocation.
- [x] Capture exception submission, independent review decisions and resubmission.
- [x] Capture delivery scheduling, handover recording and independent review decisions.
- [x] Preserve tenant-derived organization scope, actor attribution, request correlation and allowlisted metadata.
- [ ] Add integration coverage for each cargo action and verify cross-tenant audit feed isolation.
- [ ] Confirm cargo event writes and domain state changes are transactionally consistent where multi-document atomicity is required.
- [ ] Validate retention, export/SIEM, immutable storage and independent security controls in target hosting.
