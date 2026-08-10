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
├── docs/
├── scripts/
├── compose.yaml
└── README.md
```

## Running the Project

For an already prepared Windows environment, use the
[PT-BR daily guide](docs/pt-br/!_01_EXECUCAO_LOCAL.md) or the
[English daily guide](docs/eng/!_01_LOCAL_EXECUTION.md). Each contains
the three processes, access URLs, device validation and shutdown steps.

### Docker Compose

Docker Compose is the recommended reproducible runtime:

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
Place the trusted public RouterOS CA at `backend/certs/routeros-ca.pem`.

Start the stack:

```powershell
docker compose up --build -d
docker compose ps
```

Create the first administrator. The command requests the password securely:

```powershell
docker compose exec api python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

Open <http://localhost:8080>. API health is available at
<http://localhost:8000/health>.

Inspect logs and stop the stack without deleting data:

```powershell
docker compose logs -f api poller
docker compose down
```

The `argos-data` volume persists SQLite data. Do not run
`docker compose down -v` unless the database should be deleted. Verify the
complete runtime after startup:

```powershell
.\scripts\check-runtime.ps1 -Username admin
```

Create a consistent SQLite backup while the stack remains online:

```powershell
.\scripts\backup-database.ps1
```

The poller container must be able to route to the private WireGuard management
network. Docker Desktop may require explicit forwarding from its Linux VM; do
not expose RouterOS management ports publicly as a workaround.

See the [documentation index](docs/README.md) for initial setup, MikroTik
registration, security, alerts, metrics and troubleshooting in PT-BR and
English.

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

The MVP and its observability suite are complete, including authenticated fleet
management, standalone polling, audit history, operational alerts, historical
metrics, safe WireGuard telemetry and signed webhook delivery. Desktop and
mobile browser journeys run in CI.

ARGOS is currently intended for private management networks. Public deployment
requires HTTPS and the controls in the
[authentication guide](docs/eng/10_AUTHENTICATION.md).

See [Project Scope](docs/eng/90_PROJECT_SCOPE.md) for the acceptance
boundary and explicitly deferred improvements.
