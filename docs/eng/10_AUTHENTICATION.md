# Authentication and Access Control

ARGOS uses persistent, revocable browser sessions. There are no default
credentials and session tokens are not stored in `localStorage`.

## Bootstrap the First Administrator

Apply the migrations, then run the bootstrap command from a trusted shell:

```powershell
cd backend
python -m alembic upgrade head
python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

For Docker Compose:

```powershell
docker compose up --build -d
docker compose exec api python -m app.commands.create_admin --username admin --display-name "ARGOS Administrator"
```

The command prompts twice for a password of 12 to 128 characters. It does not
accept a password argument, print the password or create a default account.
Run it only on a trusted host or inside the API container.

After login, administrators manage accounts from **Settings > Accounts and
permissions**.

## Role Matrix

| Capability | Viewer | Operator | Administrator |
| --- | :---: | :---: | :---: |
| View dashboard and router metrics | Yes | Yes | Yes |
| View monitoring and settings | Yes | Yes | Yes |
| Request fleet or individual polling | No | Yes | Yes |
| Register, edit or deactivate routers | No | No | Yes |
| Create and manage accounts | No | No | Yes |

The backend enforces every permission. Hiding a control in the frontend is only
an interface concern and is not the authorization boundary.

## Session Security

- Passwords are hashed with Argon2id through `pwdlib`.
- Login responses set a cryptographically random opaque session cookie.
- Only the SHA-256 hash of each session token is persisted.
- The session cookie is `HttpOnly` and `SameSite=Strict`.
- State-changing requests require a CSRF cookie and matching
  `X-CSRF-Token` header.
- Sessions have configurable idle and absolute expiration windows.
- Logout, password resets and account deactivation revoke persisted sessions.
- Repeated failed logins temporarily lock the affected account.
- Login errors do not reveal whether a username exists or an account is
  inactive.

The frontend and API should share the same origin. The Vite development server
and production Nginx configuration both proxy `/api` for this reason.

## Production Checklist

1. Terminate TLS before requests reach the ARGOS frontend.
2. Set `ARGOS_SESSION_COOKIE_SECURE=true` in the Docker environment.
3. Restrict `ARGOS_CORS_ORIGINS` to the exact HTTPS origin.
4. Restrict direct access to the API port with host or network firewall rules.
5. Keep ARGOS and RouterOS management traffic on the private WireGuard network.
6. Store `.env`, the SQLite database and backups outside version control.
7. Keep only the public RouterOS CA certificate in `backend/certs`.
8. Create named accounts instead of sharing administrator credentials.
9. Use an administrator account only for administrative work.
10. Back up the database and test restoration regularly.

`SESSION_COOKIE_SECURE=false` exists only to support local HTTP development.
Cookies configured as secure are intentionally not sent over plain HTTP.

## Runtime Verification

With the Compose stack running, execute:

```powershell
.\scripts\check-runtime.ps1 -Username admin
```

The script prompts for the password as a secure string. It verifies frontend
health, authenticated API access and poller status, then revokes the temporary
session through logout.

## Account Recovery

An administrator can reset another account's password from Settings. If all
administrator credentials are lost, use trusted host access to run the
bootstrap command with a new username, sign in with that recovery account and
reset or deactivate the inaccessible accounts. The bootstrap command refuses
to overwrite an existing username.

Security and operational events are available to administrators in the Audit
area. See [Audit History](./13_AUDIT.md). Integration with an external identity
provider remains future work.
