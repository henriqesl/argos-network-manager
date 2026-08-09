# Operational Alerts

ARGOS derives operational alerts from accepted polling results. Evaluation and
router state persistence share the same database transaction, so an alert never
represents a polling result that failed to persist.

## Conditions

| Type | Default trigger | Severity | Resolution |
| --- | --- | --- | --- |
| `router_offline` | RouterOS connection failure | Critical | Next online poll |
| `polling_failures` | 3 consecutive failed polls | Critical | Next successful poll |
| `cpu_high` | CPU usage at or above 85% | Warning | Online poll below 85% |
| `memory_high` | Memory usage at or above 90% | Warning | Online poll below 90% |

Thresholds are configured with `ALERT_CPU_THRESHOLD_PERCENT`,
`ALERT_MEMORY_THRESHOLD_PERCENT` and
`ALERT_CONSECUTIVE_FAILURES_THRESHOLD`. Resource alerts are not resolved from a
failed poll because the most recent metric would be stale.

## Lifecycle

An incident starts as `open`. An operator or administrator can move it to
`acknowledged`; subsequent failing polls refresh the same incident without
discarding that acknowledgement. When the trigger clears, the poller changes it
to `resolved`. Deactivating a router also resolves all of its active alerts.

Resolved incidents remain queryable as history. A later recurrence creates a
new incident, while the database prevents duplicate active incidents for the
same router and alert type.

## API and Access

`GET /api/alerts` accepts `status`, `alert_type`, `severity`, `router_id`,
`active_only`, `offset` and `limit`. Every authenticated role can query it.

`POST /api/alerts/{alert_id}/acknowledge` requires operator or administrator
access and a valid CSRF token. Successful acknowledgement is written to the
immutable audit history as `alert_acknowledged`.

This release provides in-application alert management. Email, webhook and other
external notification channels are not included.
