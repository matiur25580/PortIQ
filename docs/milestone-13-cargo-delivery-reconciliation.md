# M13 — Cargo Delivery Reconciliation & Proof-of-Handover

## Outcome
Reconcile cargo release and delivery milestones against recorded bookings and terminal handover evidence.

## Acceptance criteria
- Create tenant-scoped delivery cases linked to a cargo booking, container/consignment, and approved release record.
- Capture delivery appointment, actual handover time, recipient role/reference, quantity/package variance, and secure evidence-reference metadata.
- Classify delivery as completed, partial, exception, or disputed using deterministic rules.
- Require authorized review for material quantity, seal, timing, or recipient discrepancies with reasoned outcomes.
- Preserve append-only handover and review events; prevent duplicate final handover and stale concurrent updates.
- Provide bounded APIs, exception queue, delivery reconciliation detail view, and tests for tenant isolation, quantity boundaries, and lifecycle transitions.

## Boundaries
No carrier GPS tracking, customs clearance, legal proof-of-delivery guarantee, payment, or external port/terminal integration. Evidence references are metadata only.