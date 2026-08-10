# Historical Metrics and WireGuard Telemetry

ARGOS stores one immutable metric sample for every accepted polling result,
including failures. This supports resource trends and availability calculations
without replacing the current-state fields on each router.

## Stored Metrics

Each sample contains the collection timestamp, router status, CPU and memory
usage, uptime, poll duration and aggregate WireGuard counters when that resource
is available. Samples older than `METRICS_RETENTION_DAYS` are deleted by the
poller. The default retention period is 30 days.

The API returns at most `METRICS_MAX_CHART_POINTS` aggregated points. Supported
ranges are `1h`, `24h`, `7d` and `30d`:

```text
GET /api/monitoring/routers/{router_id}/metrics?range=24h
```

All authenticated roles can read metric history.

## WireGuard Peers

ARGOS reads `/interface/wireguard/peers` through the same verified RouterOS
API-SSL session used by regular polling. The API user needs the documented
`read,api` policy.

Only operational values are retained: display name, interface, disabled state,
handshake age and RX/TX counters. Public keys, preshared keys, allowed addresses
and current endpoints are never persisted or returned to the frontend.

An enabled peer is active when its latest handshake is no older than
`WIREGUARD_ACTIVE_HANDSHAKE_SECONDS`, which defaults to 180 seconds. If at least
one enabled peer is inactive, ARGOS opens a `wireguard_peer_inactive` warning.

```text
GET /api/monitoring/routers/{router_id}/wireguard
```

WireGuard telemetry is optional. A device without WireGuard, an older RouterOS
release or an API user without access does not make the entire router poll fail;
the response reports the telemetry as unavailable instead.
