# M17 — Operational resilience & observability

## Goal
Provide low-overhead, privacy-conscious runtime signals and a repeatable operator validation path. Metrics are process-local and are not a replacement for a managed monitoring backend.

## Application capabilities
- Generate a fresh UUID request ID for each HTTP request and return it in the `X-Request-Id` response header; include it in structured request logs.
- Preserve Pino HTTP logging and redact authorization and cookie headers. Do not log request bodies, credentials, refresh tokens or evidence payloads.
- Expose Prometheus text metrics at `GET /api/v1/metrics`: completed request counts by method/route-template/status, request-duration histogram buckets, process uptime and Node.js memory gauges.
- Use Express route templates for metric labels; never use raw URLs, query strings, user IDs, organization IDs or other unbounded values as labels.
- Keep metrics responses uncached. Restrict network access to the metrics endpoint at the ingress/network layer in shared environments.
- Retain separate liveness and database-readiness endpoints. Liveness must not depend on MongoDB; readiness returns unavailable when MongoDB is disconnected.

## Metric limitations
The in-memory registry resets on process restart and is local to one API instance. Multi-instance aggregation, durable retention, alert evaluation, distributed tracing and dashboards require an external metrics/logging backend and deployment-specific configuration. Do not treat the endpoint as an authenticated admin API or expose it publicly without an ingress policy.

## Operator validation checklist
- [ ] Scrape `/api/v1/metrics` from a trusted network and confirm counters/histograms increase after requests.
- [ ] Confirm request IDs appear in response headers and corresponding structured logs.
- [ ] Verify authorization/cookie headers and sensitive request content are absent from logs.
- [ ] Verify liveness remains 200 during a database outage and readiness returns 503.
- [ ] Verify metrics access is restricted by the deployment ingress/network policy.
- [ ] Configure an external collector, retention, dashboards and actionable alerts for the target hosting environment.
- [ ] Exercise SIGTERM drain, restart recovery, MongoDB outage/recovery, backup/restore and replica-set failover in the target environment.
- [ ] Complete independent threat modeling, penetration testing and production security sign-off.

## Boundaries
This milestone adds application-level metrics and correlation IDs only. It does not provision monitoring infrastructure, create distributed metrics, configure production alerts, alter hosting ingress, or deploy the application.
