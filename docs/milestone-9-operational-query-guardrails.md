# Milestone 9 — Operational query guardrails

## Problem

Search endpoints previously passed user-supplied terms directly into MongoDB regular-expression filters. This made punctuation and regex operators behave as pattern syntax rather than literal search text. Performance reporting accepted arbitrarily long date ranges and incomplete custom boundaries, allowing unexpectedly expensive aggregate queries.

## Changes

- Added a shared `escapeRegexLiteral` utility and applied it to registry, vessel-call and cargo list search.
- Search terms remain case-insensitive, but regex metacharacters are escaped and treated literally.
- Performance reports retain the preceding-30-day default.
- If either custom date boundary is supplied, both `from` and `to` must be supplied.
- The end must be later than the start, and custom reporting windows are limited to 366 days.
- Invalid windows are rejected during request validation before MongoDB aggregation is invoked.
- Added unit coverage for regex escaping and route validation for missing, reversed, malformed and overlong date windows.

## Boundaries

This is query-cost and input-semantics hardening, not a complete production security certification. It does not add database rate quotas, query timeouts, external monitoring, live integrations or deployment. Operators must still review indexes and production workload characteristics before launch.
