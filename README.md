# ARGOS

**MikroTik Fleet Manager**

[![Quality checks](https://github.com/henriqesl/argos-network-manager/actions/workflows/quality-checks.yml/badge.svg?branch=develop)](https://github.com/henriqesl/argos-network-manager/actions/workflows/quality-checks.yml)

ARGOS is a web application for registering and monitoring MikroTik routers through a private WireGuard management network.

The project combines a FastAPI backend, an automatic polling worker and a React dashboard.

## Features

* Router inventory
* RouterOS API-SSL connection validation
* Encrypted RouterOS credentials
* Automatic router polling
* Persisted polling worker heartbeat
* Browser authentication with revocable sessions and CSRF protection
* Role-based access for viewers, operators and administrators
* Administrator account management
* Immutable security and operational audit history
* Operational alerts with acknowledgement and automatic resolution
* Certificate-expiration and RouterOS-version compliance monitoring
* Historical CPU, memory, availability and WireGuard charts
* Safe WireGuard peer telemetry without keys or endpoints
* Persistent HMAC-signed alert webhooks with bounded retries
* Operational workspace with dashboard, router inventory, monitoring and settings
* Online, offline and error status
* CPU, memory and uptime monitoring
* Router registration and editing
* Manual polling
* Logical router deactivation
* Responsive dashboard

## Architecture

```text
React Dashboard
       |
       v
FastAPI Backend
       |
       ├── SQLite
       └── Polling Worker
                |
                | WireGuard
                v
         MikroTik CHR
                |
                └── Managed MikroTik Routers
```

Router management services are reached through private WireGuard addresses and should not be exposed directly to the public internet.

## Stack

### Backend

* Python
* FastAPI
* SQLAlchemy
* Alembic
* SQLite
* Pydantic
* Pytest
* RouterOS API

### Frontend

* React
* Vite
* Tailwind CSS
* Lucide React
* Recharts

### Network

* MikroTik RouterOS
* MikroTik CHR
* WireGuard
* RouterOS API-SSL

## Project Structure

```text
argos-network-manager/
├── backend/
├── frontend/
└── README.md
```

## Running the Project

### Docker Compose

Docker Compose is the recommended reproducible runtime. It starts four
containers with explicit responsibilities:

```text
migrate   -> applies database migrations and exits
api       -> serves the FastAPI application
poller    -> runs the independent polling worker
frontend  -> serves the production React build and proxies /api
```

Prepare the environment from the repository root:

```powershell
Copy-Item .env.docker.example .env
cd backend
.\.venv\Scripts\python.exe -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
cd ..
```

Replace `ARGOS_CREDENTIAL_ENCRYPTION_KEY` in `.env` with the generated value.
Place only the trusted public RouterOS CA certificate at:

```text
backend/certs/routeros-ca.pem
```

Start the stack:

```powershell
docker compose up --build -d
docker compose ps
```

Create the first administrator from the trusted API container shell. The
command prompts for the password and does not accept it as a command-line
argument:

```powershell
docker compose exec api python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

Production dashboard:

```text
http://localhost:8080
```

API health endpoint:

```text
http://localhost:8000/health
```

Inspect logs and stop the stack without deleting data:

```powershell
docker compose logs -f api poller
docker compose down
```

The named `argos-data` volume persists SQLite data across container
recreation. Do not use `docker compose down -v` unless the database is
intentionally being deleted.

Verify the complete runtime after startup:

```powershell
.\scripts\check-runtime.ps1 -Username admin
```

The runtime check prompts for the account password as a secure string, opens
an authenticated session, validates the API and poller, and then logs out.

Create a consistent SQLite backup while the stack remains online:

```powershell
.\scripts\backup-database.ps1
```

Backups are written to the ignored `backups/` directory. The command uses
SQLite's online backup operation and verifies the generated database before
copying it out of the container. Copy backups to storage outside the host as
part of the deployment's retention policy.

The poller container must be able to route to the WireGuard management
network. Validate the RouterOS API-SSL path from inside the container:

```powershell
docker compose exec poller python -c "import socket; socket.create_connection(('10.3.3.240', 8729), 5).close(); print('RouterOS API-SSL reachable')"
```

Docker Desktop uses a Linux VM, so a WireGuard route available to the
Windows host is not automatically guaranteed inside containers. If the
check fails while the host succeeds, configure forwarding/routing for
the Docker network rather than exposing RouterOS through a public IP.

### Backend

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

In a second backend terminal, run the poller:

```powershell
python -m app.workers.poller_main
```

Create the first local administrator once migrations have been applied:

```powershell
python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

Backend:

```text
http://127.0.0.1:8000
```

Swagger:

```text
http://127.0.0.1:8000/docs
```

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Frontend:

```text
http://localhost:5173
```

The workspace uses URL fragments to preserve the active area and
supports direct access to `#dashboard`, `#routers`, `#monitoring`, `#alerts`
and `#settings`. Administrators also receive the protected `#audit` area.

Authentication uses same-origin browser cookies. Vite proxies `/api` to the
local backend, so the frontend and API must both be running for login and CSRF
protection to work during development. See
[Authentication and Access Control](docs/AUTHENTICATION.md) for the role matrix
and production security requirements.

Alert detection runs transactionally with polling persistence. See
[Operational Alerts](docs/ALERTS.md) for lifecycle, thresholds and access.

Historical metrics and safe peer data are documented in
[Observability](docs/OBSERVABILITY.md). External alert delivery is documented in
[Alert Webhooks](docs/WEBHOOKS.md).

## Tests

Backend:

```powershell
cd backend
python -m pytest
```

Frontend:

```powershell
cd frontend
npm test
npm run lint
npm run build
```

Browser journeys run against an isolated FastAPI database on desktop and
mobile Chromium viewports:

```powershell
cd frontend
npx playwright install chromium
npm run test:e2e
```

The E2E environment does not use the developer database, account password or a
real router. Real RouterOS connectivity remains covered by the documented
runtime validation process.

GitHub Actions runs the backend and frontend validations for
pull requests and pushes targeting `develop` or `main`. It also validates
the Compose model and builds the production images.

## Current Status

* MVP scope completed
* Backend MVP completed
* Frontend MVP completed
* Standalone polling and production container runtime completed
* Authentication and role-based authorization completed
* Operational audit logging completed
* Operational alerting completed
* Certificate and RouterOS compliance alerts completed
* Historical metrics and WireGuard peer telemetry completed
* Signed alert webhook delivery completed
* Desktop and mobile browser journeys included in CI

ARGOS is currently intended for private management networks. Public deployment
requires HTTPS and the production controls documented in the authentication
guide.

See [MVP Completion](docs/MVP.md) for the acceptance boundary and explicitly
deferred product improvements.
