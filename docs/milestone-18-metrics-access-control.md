# M18 — Metrics endpoint access control

## Goal
Prevent unauthenticated production access to process and request telemetry while keeping Prometheus scraping straightforward for an explicitly configured collector.

## Application controls
- Require `METRICS_ACCESS_TOKEN` in production and reject startup configuration without a token of at least 32 characters.
- Require the scraper to send `Authorization: Bearer <token>`.
- Return a generic 401 response for missing or invalid credentials.
- Validate equal token lengths before using Node.js constant-time `timingSafeEqual` comparison.
- Do not accept credentials in query parameters or URLs.
- Continue redacting the Authorization header from Pino request logs.
- Preserve `Cache-Control: no-store` and the Prometheus text response for authorized scrapers.
- Non-production environments may omit the token for local development; if configured, it is enforced there too.

## Operator checklist
- [ ] Generate a unique high-entropy token (at least 32 characters) in the hosting secret manager.
- [ ] Configure `METRICS_ACCESS_TOKEN` only in the API runtime and configure the collector's Authorization header through its secret facility.
- [ ] Restrict the metrics route at ingress/network level to the collector where supported.
- [ ] Verify unauthenticated and invalid-token requests receive 401 and valid scrapes return metrics.
- [ ] Define token rotation and incident-revocation procedures; update API and collector secrets together.
- [ ] Confirm Authorization values are absent from application logs and monitoring configuration exports.

## Boundaries
This milestone adds application-level bearer-token protection only. It does not provision a metrics collector, configure ingress, create dashboards/alerts, distribute metrics across API instances or deploy the service. Use TLS for all scrape traffic and retain network-level restrictions as defense in depth.
