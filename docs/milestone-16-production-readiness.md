# M16 — Production readiness & security hardening

## Goal
Close code-level production configuration and runtime-safety gaps without claiming that a deployment has been reviewed, certified or launched.

## Implemented in this milestone
- Reject the documented development/sample access-token secrets in production.
- Require an HTTPS browser origin and reject origin values containing a path, query or fragment.
- Require production MongoDB TLS and a replica set or sharded cluster; the latter is required by transactional delivery workflows. Atlas-style `mongodb+srv` URIs use SRV topology discovery and TLS defaults.
- Default local MongoDB configuration to the single-node `rs0` replica set used by the transaction workflows.
- Restrict refresh-cookie names to a safe token and handle malformed percent-encoding as a missing cookie.
- Keep unexpected production error details out of client responses while preserving intentional `AppError` messages and structured Zod validation responses.
- Drain HTTP connections on SIGINT/SIGTERM with a bounded shutdown timeout.
- Add configuration and cookie regression tests.

## Operator checklist — required before production
- [ ] Store a unique, high-entropy access-token secret in a managed secret store; define rotation and incident procedures.
- [ ] Configure the exact HTTPS frontend origin and verify TLS termination, secure cookies and trusted proxy behavior for the hosting topology.
- [ ] Provision a supported MongoDB replica set or sharded cluster with TLS, authentication, least-privilege credentials, network restrictions and tested connection limits.
- [ ] Configure distributed rate limiting for multi-instance deployments; the current in-process limiter is not a shared cross-instance quota.
- [ ] Define log retention, alerting, metrics, tracing and redaction checks; verify no credentials, refresh tokens or sensitive payloads enter logs.
- [ ] Exercise readiness/liveness behavior, process termination, deployment draining and restart recovery in the target runtime.
- [ ] Run and document backup/restore, point-in-time recovery and replica-set failover exercises.
- [ ] Complete independent threat modeling, dependency review, penetration testing and security sign-off.
- [ ] Run browser-level multi-user workflows against the deployed topology and verify session behavior across instances.
- [ ] Review CORS, reverse-proxy headers, TLS policy, cookie domain/path, CSP and deployment-specific network exposure.
- [ ] Confirm CI and CodeQL pass on the final merged main commit.
- [ ] Perform deployment only through the owner's separately authorized release process.

## Boundaries
This milestone changes application safeguards and documentation only. It does not configure hosting, provision infrastructure, rotate live secrets, enable a production database, deploy the API, certify regulatory compliance or claim a production security sign-off.
