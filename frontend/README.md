# ARGOS Frontend

React dashboard for the ARGOS MikroTik Fleet Manager.

## Features

- Fleet dashboard and router management
- Historical monitoring charts and WireGuard peer state
- Operational alerts, settings and administrator audit history
- PT-BR and English responsive workspace

## Setup

Install dependencies:

```powershell
npm install
```

Create the local environment:

```powershell
Copy-Item .env.example .env.local
```

Configure the backend:

```env
VITE_API_URL=/api
```

Keep `/api` as a same-origin path. Vite proxies it to the local backend so
session cookies and CSRF protection follow the same model used in production.

Start the development server:

```powershell
npm run dev
```

## Validation

```powershell
npm test
npm run lint
npm run build
```

The production files will be generated inside:

```text
dist/
```

Never place credentials or private keys in frontend environment variables.
See the [daily local execution guide](../docs/eng/!_01_LOCAL_EXECUTION.md)
for the complete API, poller and frontend startup sequence.
