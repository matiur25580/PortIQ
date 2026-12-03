# Milestone 11 — Cargo exception resolution governance

## Purpose
Give terminal and logistics teams a controlled internal workflow for manifest-linked cargo discrepancies such as damage, shortage, documentation mismatch and seal mismatch.

## Workflow
1. An operations manager creates an exception against a manifest in the active organization.
2. A separate manager reviews the submitted case and records a reasoned resolution or requests rework.
3. Only the original submitter can revise and resubmit a rework-required case.
4. Every submission, rework request, resubmission and resolution is recorded as an immutable actor-attributed event.

## Controls
- Tenant scope is derived from authenticated organization membership; request bodies cannot select a tenant.
- Manifest references are validated inside the active organization.
- Exception references are unique per organization.
- Managers own create/decision permissions; a submitter cannot decide their own case.
- Conditional updates prevent stale decisions and resubmissions.
- Lists are paginated and bounded to 100 records.
- Resubmission is capped at 20 attempts.
- Event records are append-only at the model layer.

## API
See [API documentation](./API.md), section “Cargo exception resolution governance — M11”.

## Boundaries
This workflow is an internal operational register. It does not issue customs or regulatory decisions, authorize physical cargo release, mutate container inventory, settle financial claims, communicate with insurers or certify cargo condition. No document binary upload or external storage integration is introduced.
