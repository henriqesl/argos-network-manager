# ARGOS Backend

FastAPI backend responsible for router registration, monitoring and persistence.

## Main Features

- Router inventory with encrypted credentials and API-SSL validation
- Standalone scheduled polling with leases, backoff and worker heartbeat
- Current and historical resource and WireGuard telemetry
- Operational alerts with persistent signed webhook delivery
- Revocable sessions, CSRF protection and role-based access
- Append-only security and operational audit events
- Async SQLAlchemy persistence with Alembic migrations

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

Use [`.env.example`](./.env.example) as the configuration reference. At minimum,
set a generated `CREDENTIAL_ENCRYPTION_KEY`, the private
`MANAGEMENT_NETWORKS`, allowed API-SSL ports and `ROUTEROS_CA_FILE`.

Use `SESSION_COOKIE_SECURE=false` only for local HTTP development. Production
must use HTTPS, secure cookies and exact CORS origins.

## Operational References

| Area | Documentation |
| --- | --- |
| Authentication and roles | [English](../docs/eng/10_AUTHENTICATION.md) / [PT-BR](../docs/pt-br/10_AUTENTICACAO.md) |
| Alerts and webhooks | [English](../docs/eng/11_ALERTS.md) / [PT-BR](../docs/pt-br/11_ALERTAS.md) |
| Metrics and WireGuard | [English](../docs/eng/12_OBSERVABILITY.md) / [PT-BR](../docs/pt-br/12_OBSERVABILIDADE.md) |
| Audit history | [English](../docs/eng/13_AUDIT.md) / [PT-BR](../docs/pt-br/13_AUDITORIA.md) |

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
