# M21 — Distributed rate limiting

## Goal
Ensure API-wide and authentication request quotas are consistent across horizontally scaled PortIQ API instances. This milestone uses the existing MongoDB deployment as the shared counter backend; it does not introduce Redis infrastructure or provision any production service.

## Design
- Production uses a dedicated MongoDB collection named `rate_limit_counters`.
- Each counter key is namespaced (`api:` or `auth:`) and derived from the express-rate-limit client key (normally the request IP).
- Increments use a MongoDB atomic update pipeline. A counter whose expiry has passed is reset and receives a new window in the same atomic write; concurrent API instances therefore share one counter.
- A TTL index on `expiresAt` removes expired documents asynchronously. Request-time expiry is authoritative; TTL monitor scheduling does not extend a quota window.
- The global API quota remains 300 requests per client IP per 15 minutes. Authentication endpoints remain 20 requests per client IP per 15 minutes.
- Development and test environments retain express-rate-limit's in-memory store to keep local setup simple.
- Production store errors fail limited requests; the application does not silently fall back to independent per-process quotas.
- The store shares the application's Mongoose connection and never opens or closes a separate connection.

## Operational requirements
1. All production API instances must connect to the same MongoDB deployment.
2. Startup creates the TTL index; the runtime database identity needs permission to create indexes during deployment/startup, or operators must pre-create the index and adjust privileges deliberately.
3. Configure Express trusted-proxy behavior only for known proxy addresses/hops. Incorrect proxy trust can collapse all clients to a single proxy IP or allow spoofed client IP headers.
4. Monitor MongoDB write latency, rate-limit store errors, collection growth and TTL cleanup.
5. Load-test counter contention and confirm MongoDB capacity before increasing API replicas or quotas.
6. A MongoDB outage affects rate-limited routes by design; readiness and database alerts must be actionable.

## Validation
Unit tests cover shared state between store instances, independent namespaces, decrement/reset behavior and reset timestamps. CI additionally exercises typecheck, lint, application tests and Docker runtime. These tests do not replace a live multi-instance staging test through the target load balancer.

## Limitations
- Rate-limit identity is IP-based; it is not per-account or per-tenant fairness.
- The existing auth limiter remains a single shared auth namespace rather than separate login/register/refresh quotas.
- This implementation does not add a Redis dependency, edge/WAF controls, adaptive throttling or distributed concurrency protection for individual business operations.
- Production multi-instance load testing and proxy-topology validation remain pending.
