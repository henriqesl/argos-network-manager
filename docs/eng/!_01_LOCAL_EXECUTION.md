# Daily Local Execution

This guide assumes that `.venv`, frontend dependencies, `backend/.env` and an
administrator account already exist. For initial preparation, see
[One-time setup](./!_02_ONE_TIME_SETUP.md).

## Start ARGOS

Open three PowerShell terminals in the repository root.

### Terminal 1: API

```powershell
cd backend
$Host.UI.RawUI.WindowTitle = "ARGOS - Backend API"
$env:DEBUG = "false"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Terminal 2: poller

```powershell
cd backend
$Host.UI.RawUI.WindowTitle = "ARGOS - Backend Poller"
$env:DEBUG = "false"
.\.venv\Scripts\python.exe -m app.workers.poller_main
```

### Terminal 3: frontend

```powershell
cd frontend
$Host.UI.RawUI.WindowTitle = "ARGOS - Frontend"
npm run dev -- --host 127.0.0.1 --port 5173
```

## Access

| Resource | Address |
| --- | --- |
| Application | <http://127.0.0.1:5173> |
| API documentation | <http://127.0.0.1:8000/docs> |
| API health | <http://127.0.0.1:8000/health> |

Use the `admin` username and the password chosen when the account was created.
ARGOS has no default password and cannot display an existing password because
only its hash is stored.

## Display on a TV

Click **Enter TV mode** in the dashboard header. ARGOS requests browser
fullscreen, removes navigation, enlarges operational indicators and preserves
the layout after a page reload. Press `Esc` or **Exit TV mode** to return to the
workspace.

## Validate a MikroTik

1. Confirm that the dashboard, API and poller are available.
2. Prepare the device using [MikroTik registration](./!_03_MIKROTIK_REGISTRATION.md).
3. Register its private WireGuard address and API-SSL port `8729`.
4. Request a manual poll and wait for completion.
5. Check status, CPU, memory, uptime, identity and RouterOS version.
6. Check charts and WireGuard peers in **Monitoring**.
7. Check open, acknowledged and resolved incidents in **Alerts**.
8. Use [Troubleshooting](./20_TROUBLESHOOTING.md) if anything fails.

Historical metrics begin with the first poll after the migration; there is no
backfill. Webhook testing requires an HTTPS receiver configured as described in
[Operational Alerts](./11_ALERTS.md#webhook-delivery).

## Stop

Press `Ctrl+C` in all three terminals. Wait for the poller to report that it has
stopped before closing its window.
