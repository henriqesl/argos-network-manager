# ARGOS Backend

FastAPI backend responsible for router registration, monitoring and persistence.

## Main Features

* Router CRUD
* RouterOS API-SSL validation
* Encrypted credentials
* Management network restrictions
* Automatic and manual polling
* Persisted polling worker heartbeat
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

MANAGEMENT_NETWORKS=10.200.0.0/24
ALLOWED_ROUTER_API_PORTS=8729

ROUTEROS_CA_FILE=certs/routeros-ca.pem

POLLING_ENABLED=true
POLL_INTERVAL_SECONDS=60
MAX_CONCURRENT_ROUTER_CHECKS=10
POLLER_HEARTBEAT_INTERVAL_SECONDS=10
POLLER_HEARTBEAT_STALE_SECONDS=30
```

Adjust the network values according to the WireGuard deployment.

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

Authentication, RBAC, audit logs and production hardening are not included yet.
