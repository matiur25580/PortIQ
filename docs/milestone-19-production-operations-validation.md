# M19 — Production operations validation

## Goal
Provide a repeatable, evidence-driven checklist for validating PortIQ in its actual hosting environment. This milestone documents how an operator proves deployment readiness; it does not claim that a production environment has been inspected or that any deployment has occurred.

## Preconditions
- A staging or production URL and an operator account with access to hosting, database, secret manager and monitoring configuration.
- HTTPS enabled end-to-end. Do not run credential-bearing checks over plain HTTP.
- A managed, unique `METRICS_ACCESS_TOKEN` (at least 32 characters) configured in the API runtime and the collector's secret store. Never paste the token into tickets, shell history, chat or CI output.
- MongoDB deployed as a replica set or sharded cluster for transactional workflows.
- A documented maintenance window and rollback owner for production changes.

## 1. Health probes
Configure the hosting platform's liveness probe to call `GET /api/v1/health/live` and readiness probe to call `GET /api/v1/health/ready`.

From an operator workstation:
```sh
export PORTIQ_BASE_URL="https://your-api.example.com"
curl --fail --silent --show-error "$PORTIQ_BASE_URL/api/v1/health/live"
curl --fail --silent --show-error "$PORTIQ_BASE_URL/api/v1/health/ready"
```

Expected: both return HTTP 200 while the API is healthy and MongoDB is connected. During a controlled database-disconnect test, liveness should remain 200 while readiness returns 503. Do not intentionally disconnect a production database to test this; use staging or a controlled fault-injection window.

## 2. Metrics access control
The metrics endpoint is `GET /api/v1/metrics`. Use a secret manager or a protected local environment variable; never place the bearer token directly in a command literal.

```sh
# Missing credential must be rejected.
curl --silent --output /dev/null --write-out '%{http_code}\n' \
  "$PORTIQ_BASE_URL/api/v1/metrics"

# Invalid credential must be rejected.
curl --silent --output /dev/null --write-out '%{http_code}\n' \
  --header 'Authorization: Bearer deliberately-invalid' \
  "$PORTIQ_BASE_URL/api/v1/metrics"

# Authorized scrape should return Prometheus text.
: "${METRICS_ACCESS_TOKEN:?Load the token from your approved secret manager first}"
curl --fail --silent --show-error \
  --header "Authorization: Bearer ${METRICS_ACCESS_TOKEN}" \
  "$PORTIQ_BASE_URL/api/v1/metrics" | head
```

Expected: missing and invalid credentials return 401; a valid token returns 200 and Prometheus text. Confirm ingress/network policy additionally restricts the endpoint to the collector. Confirm logs and monitoring exports do not contain the token. Rotate the API and collector secrets together and verify the old token stops working.

## 3. External monitoring and alerting
- Scrape each API instance through the approved private route; account for M17 metrics being process-local and aggregate per-instance series in the monitoring system.
- Alert on sustained readiness failures, elevated 5xx rate, request-latency SLO breaches, process restarts, memory pressure, database connectivity and scrape failures.
- Route alerts to a staffed on-call destination; document severity, owner, escalation and runbook link.
- Trigger a staging test alert and retain evidence that delivery and acknowledgement work.
- Do not expose the metrics route publicly as a substitute for collector authentication.

## 4. MongoDB backup, restore and failover
- Record MongoDB topology, replica-set members, region/zone placement, encryption and backup/PITR configuration.
- Define and approve RPO/RTO targets with the service owner.
- Verify backup completion and retention from provider evidence.
- Restore a recent backup into an isolated environment; verify application connectivity, indexes, representative tenant-scoped reads and transaction workflows.
- Exercise a controlled failover in staging; verify reconnection, readiness recovery, transaction behavior and alert delivery.
- Record timestamps, operator, source backup, measured recovery time, data-loss estimate and unresolved issues.
- Never run destructive restore/failover exercises against production without an approved change window and recovery plan.

## 5. Runtime and security review
- Confirm HTTPS, trusted-proxy configuration, secure cookie behavior and allowed CORS origins against the actual hosting topology.
- Confirm graceful shutdown and connection draining during a staging restart or rolling deployment.
- Verify authorization/cookie redaction using synthetic credentials and inspect logs for accidental secret or personal-data exposure.
- Verify API-wide and authentication quotas remain consistent across multiple API instances sharing the production MongoDB `rate_limit_counters` collection. Confirm client IP extraction against the actual trusted-proxy topology; do not enable blanket proxy trust.
- Monitor MongoDB rate-limit counter write latency, errors and TTL cleanup. A shared-store error intentionally fails the limited request rather than reverting to process-local enforcement.
- Complete a threat model, dependency/vulnerability review and independent penetration test; track findings to closure.
- Confirm secret rotation, least-privilege service identities, audit retention and incident-revocation ownership.

## 6. Evidence and release gate
Attach or link the following to the release record:
- Health probe results and hosting probe configuration.
- Authenticated and unauthenticated metrics test results (do not attach secrets).
- Ingress/network restrictions and collector configuration evidence with secret values redacted.
- Alert test and acknowledgement.
- Backup/PITR evidence, isolated restore report and failover exercise report.
- TLS/cookie/proxy review, log-redaction evidence, threat model and independent security findings.
- Named operational owner, RPO/RTO, rollback plan and approval.

Do not mark M19 production-validated until all applicable evidence is reviewed and signed off by the service owner. CI success and a local Docker runtime test are not substitutes for target-hosting validation.

## Known limitations carried forward
- Metrics are process-local; an external collector must aggregate across instances.
- Production rate limits use shared MongoDB counters; development/test use in-memory defaults. Multi-instance validation under the target proxy topology and load testing remain outstanding.
- CI's single-node MongoDB replica set does not prove production multi-node failover or quorum behavior.
- This runbook does not provision hosting, secrets, monitoring, backups or alerts and does not perform deployment.
