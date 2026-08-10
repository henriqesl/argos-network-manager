# ARGOS Backend

FastAPI backend responsible for router registration, monitoring and persistence.

## Main Features

* Router CRUD
* RouterOS API-SSL validation
* Encrypted credentials
* Management network restrictions
* Automatic and manual polling
* Persisted polling worker heartbeat
* Argon2id password hashing
* Revocable browser sessions and CSRF protection
* Viewer, operator and administrator authorization
* Administrator account management
* Append-only security and operational audit events
* Polling-based operational alert lifecycle
* CPU, memory and uptime collection
* SQLite database
* Alembic migrations
* Unit tests

## Setup

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

Generate the credential encryption key:

```powershell
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Add it to `.env`:

```env
CREDENTIAL_ENCRYPTION_KEY=your-generated-key
```

Apply migrations:

```powershell
python -m alembic upgrade head
```

Create the first administrator from a trusted shell. The password is requested
interactively and is never passed in the process arguments:

```powershell
python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

Start the API:

```powershell
python -m uvicorn app.main:app --reload
```

Start the standalone poller in another terminal:

```powershell
python -m app.workers.poller_main
```

## Main Environment Variables

```env
DATABASE_URL=sqlite+aiosqlite:///./argos.db

CREDENTIAL_ENCRYPTION_KEY=your-generated-key

SESSION_COOKIE_NAME=argos_session
CSRF_COOKIE_NAME=argos_csrf
SESSION_COOKIE_SECURE=false
SESSION_ABSOLUTE_TIMEOUT_HOURS=12
SESSION_IDLE_TIMEOUT_MINUTES=30
SESSION_TOUCH_INTERVAL_SECONDS=60
LOGIN_MAX_FAILED_ATTEMPTS=5
LOGIN_LOCKOUT_MINUTES=15

MANAGEMENT_NETWORKS=10.200.0.0/24
ALLOWED_ROUTER_API_PORTS=8729

ROUTEROS_CA_FILE=certs/routeros-ca.pem

POLLING_ENABLED=true
POLL_INTERVAL_SECONDS=60
MAX_CONCURRENT_ROUTER_CHECKS=10
POLLER_HEARTBEAT_INTERVAL_SECONDS=10
POLLER_HEARTBEAT_STALE_SECONDS=30
ALERT_CPU_THRESHOLD_PERCENT=85
ALERT_MEMORY_THRESHOLD_PERCENT=90
ALERT_CONSECUTIVE_FAILURES_THRESHOLD=3
ALERT_CERTIFICATE_EXPIRY_DAYS=30
ROUTEROS_MINIMUM_VERSION=7.20
METRICS_RETENTION_DAYS=30
WIREGUARD_ACTIVE_HANDSHAKE_SECONDS=180
ALERT_WEBHOOK_URL=
ALERT_WEBHOOK_SECRET=
```

Adjust the network values according to the WireGuard deployment.

Use `SESSION_COOKIE_SECURE=false` only for local HTTP development. Set it to
`true` when ARGOS is served through HTTPS.

## Authentication and Roles

All operational endpoints require an authenticated browser session:

| Role | Access |
| --- | --- |
| `viewer` | Read dashboards, routers, metrics and monitoring status |
| `operator` | Viewer access plus polling requests and alert acknowledgement |
| `administrator` | Operator access plus router and account management |

Administrators create additional accounts in the Settings area. Password
changes and account deactivation revoke the affected user's active sessions.
The API prevents an administrator from removing their own administrator access
and always preserves at least one active administrator.

Session tokens and CSRF tokens are stored as hashes. The browser receives an
opaque `HttpOnly` session cookie and a separate double-submit CSRF cookie.
See [Authentication and Access Control](../docs/AUTHENTICATION.md) for the
complete operational guidance.

## Audit History

Security and operational actions are recorded in `audit_events` in the same
database transaction as the affected change. Only administrators can query
`GET /api/audit`; there are no API operations for changing or deleting audit
records.

Recorded events include successful and failed logins, logout, account changes,
router registration and updates, deactivation, and polling requests. Metadata
is allowlisted at each call site, and repository validation rejects keys that
could contain passwords, credentials, secrets or tokens.

See [Audit History](../docs/AUDIT.md) for event fields, filtering and retention
considerations.

## Operational Alerts

The polling worker opens and resolves alerts for router connectivity, high CPU,
high memory, consecutive collection failures, certificate expiration,
RouterOS minimum-version compliance and inactive WireGuard peers. All authenticated users can read alert
history. Operators and administrators can acknowledge active alerts; the action
is protected by CSRF and recorded in the audit history.

See [Operational Alerts](../docs/ALERTS.md) for thresholds, lifecycle and API
filters.

The poller also stores bounded metric history and safe WireGuard peer state.
Optional alert opening and resolution webhooks use a persistent outbox and
HMAC-SHA256 signatures. See [Observability](../docs/OBSERVABILITY.md) and
[Alert Webhooks](../docs/WEBHOOKS.md).

## RouterOS Certificate

Place the trusted public CA certificate at:

```text
certs/routeros-ca.pem
```

Do not commit private keys, passwords or `.env` files.

When connecting through an IP address, the router certificate should include that management IP in its Subject Alternative Name.

## Tests

```powershell
python -m pytest
```

## Development Notes

The FastAPI API and polling worker run as independent processes.
The monitoring status endpoint derives worker health from the
persisted heartbeat rather than API process memory.

For the container runtime, migrations, API and poller use the same
backend image but remain separate services. SQLite is stored at
`/var/lib/argos/argos.db` in a named volume, and the public RouterOS CA
directory is mounted read-only at `/app/certs`.

Authentication, RBAC and audit logging are included. External identity
providers, automated audit retention and distributed login rate limiting are
not included yet.
