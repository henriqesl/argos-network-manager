# ARGOS MVP Completion

The ARGOS MVP is complete when a trusted operator can deploy the application,
authenticate, register RouterOS devices through the private management network,
monitor the fleet and act on persisted operational state.

## Included Scope

* Reproducible API, poller, frontend and migration services
* Router registration validated through RouterOS API-SSL
* Required CA and hostname verification without plaintext API fallback
* Encrypted RouterOS credentials and restricted management addressing
* Scheduled and requested polling with leases, backoff and worker heartbeat
* CPU, memory, uptime, identity, model and RouterOS version inventory
* Certificate expiration collection from the verified API-SSL connection
* Router, resource, polling and compliance alert lifecycles
* Viewer, operator and administrator access control
* Revocable sessions, CSRF protection and login lockout
* Immutable security and operational audit history
* PT-BR and English desktop and mobile workspace
* Online SQLite backup and production health validation scripts

## Automated Acceptance

Pull requests and protected branch updates validate:

1. Backend tests and Alembic upgrade/downgrade compatibility.
2. Frontend component tests, dependency audit, lint and production build.
3. Authenticated browser journeys in desktop and mobile Chromium.
4. Docker Compose configuration and production image builds.

Browser journeys use an isolated SQLite database and test-only administrator.
They cover invalid and valid authentication, protected navigation, audit and
alert views, language switching, logout and horizontal overflow detection.

## Real Device Acceptance

A real device test additionally requires the WireGuard management route, API-SSL
on TCP 8729, a certificate signed by the configured CA with the management IP in
its SAN, a restricted RouterOS API user and the corresponding firewall rule.

The automated suite cannot replace this network-specific acceptance test. Use
the [MikroTik registration checklist](./!_03_MIKROTIK_REGISTRATION.md)
and `scripts/check-runtime.ps1` in the target environment.

## Deferred Improvements

The following items are product evolution rather than missing MVP behavior:

Post-MVP evolution now includes historical metric charts, signed alert webhooks
and safe WireGuard peer telemetry. The remaining product improvements are:

* Email and messaging-specific alert delivery
* Exportable historical reports
* PostgreSQL and multiple pollers when measured load requires them
* High availability and multi-node deployment
* SSO, external identity providers and multi-factor authentication
* Automated retention policies for audit and alert history
* External secrets management
* Controlled RouterOS upgrade orchestration
* Multi-tenant organizations and support for other network vendors
