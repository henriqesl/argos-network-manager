# Audit History

ARGOS records security events and operator actions in an append-only
`audit_events` table. The audit record is committed in the same transaction as
the affected database change, so a rolled-back action does not produce a false
success event.

## Recorded Events

| Event | Description |
| --- | --- |
| `login_succeeded` | A user started an authenticated session |
| `login_failed` | Login failed because of an unknown, inactive or locked account, or invalid credentials |
| `logout` | A persisted session was revoked by logout |
| `user_created` | An administrator created an account |
| `user_updated` | An administrator changed account properties or reset a password |
| `router_created` | An administrator registered a validated RouterOS device |
| `router_updated` | An administrator changed router properties |
| `router_deactivated` | An administrator disabled a router |
| `poll_requested` | An operator or administrator queued fleet or individual polling |

Automated metric collection is not logged on every cycle. Audit events cover
human security and control-plane actions; continuous poller telemetry remains
in the router and worker runtime state.

## Event Fields

Each event includes:

- a stable event type and success or failure outcome;
- the actor's user ID, username and role when available;
- the immediate network peer observed by the API;
- an optional target type, ID and display label;
- minimal action-specific metadata;
- the database creation timestamp.

The username and role are copied into the event so the historical record stays
readable if an account is later renamed or removed. The optional user foreign
key uses `ON DELETE SET NULL`.

Passwords, password hashes, encrypted RouterOS credentials, authorization
headers, CSRF values and session tokens must never be included. The repository
rejects metadata keys associated with credentials, secrets, passwords or
tokens as a second line of defense.

## Access and Filtering

Only administrators can open the **Audit** workspace area or call:

```text
GET /api/audit
```

The endpoint is read-only and accepts:

```text
offset
limit
event_type
outcome
actor_user_id
target_type
```

Results are ordered from newest to oldest. The maximum page size is 200, while
the frontend uses pages of 25 events. ARGOS does not expose audit update or
delete endpoints.

## Source Address

`source_ip` records the immediate peer seen by FastAPI and deliberately does
not trust client-supplied forwarding headers. Behind the bundled Nginx proxy,
this may be the proxy container address. Preserve original client addresses in
the trusted TLS proxy access logs until an explicit trusted-proxy policy is
configured for the API.

## Retention and Backup

Automatic retention is not implemented yet. Audit history therefore grows with
administrative activity and failed login attempts. Monitor the SQLite database
size and include `audit_events` in normal database backups.

Do not manually truncate audit records as routine maintenance. Define a formal
retention period, export procedure and authorization policy before adding any
purge operation. Database restoration tests should confirm that audit rows and
their timestamps are preserved.
