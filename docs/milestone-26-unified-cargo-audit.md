# M26 — Unified cargo audit & compliance intelligence

## Delivered
- Extend the append-only organization audit event schema with explicit cargo action names and cargo target types.
- Emit actor-attributed events for manifest creation/status changes, checkpoints, inspections, document metadata, release authorization/revocation, exception submission/review/resubmission, and delivery scheduling/handover/review.
- Preserve the M25 organization audit endpoint, tenant-scoped query, Owner/Admin access, request correlation, and safe allowlisted metadata.
- Keep cargo domain event timelines intact for detailed workflow history.

## Integrity boundaries
The unified audit event is written after the corresponding cargo domain operation. These writes are not universally in one transaction; a failure between the domain write and audit write can leave the domain operation successful without a unified event. Critical workflows should be moved into a shared transaction/outbox pattern before claiming atomic audit completeness. M26 does not add WORM storage, cryptographic tamper evidence, external SIEM delivery, retention enforcement, or production infrastructure changes.

## Follow-up validation
- Add integration tests for every cargo action and cross-tenant audit isolation.
- Use transactional outbox or same-session writes for operations requiring atomic domain/audit consistency.
- Configure retention, export/SIEM and restricted database roles in the target environment.
