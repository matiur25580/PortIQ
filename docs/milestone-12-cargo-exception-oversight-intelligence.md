# Milestone 12 — Cargo exception oversight intelligence

## Purpose
Provide operations managers with a concise view of unresolved cargo-exception workload and ageing. The report helps prioritize internal review; it does not determine cargo condition or regulatory status.

## API
`GET /api/v1/cargo/:organizationId/exceptions/oversight`

- Requires authenticated organization membership.
- Organization scope is derived from the active membership context.
- Returns an `asOf` timestamp, a fixed seven-day stale threshold, lifecycle counts, critical active count and up to 50 oldest stale cases.
- A case is stale only while `submitted` or `rework_required` and more than seven days old based on its creation timestamp.
- Results are ordered oldest first with a stable ID tie-breaker.

## Workspace
The M11 exception workspace now displays total, submitted, rework-required, stale and critical-active counts, plus the oldest stale cases. It preserves the existing case submission and independent decision workflow.

## Controls and limitations
- Read-only report; it does not mutate case status or append events.
- No client-supplied organization identifier is used for data scoping.
- Uses case creation timestamps, not a contractual SLA or customs deadline.
- Does not authorize cargo release, issue customs decisions, assess cargo safety, or contact external parties.
- Oldest-case detail is bounded to 50 records.

## Validation
Pure calculation tests cover the seven-day threshold, whole-day age and eligible unresolved statuses. Exact-head CI must pass before merge.
