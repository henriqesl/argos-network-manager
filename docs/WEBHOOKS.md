# Alert Webhooks

ARGOS can deliver alert opening and resolution events to one configured HTTPS
webhook. Delivery uses a persistent outbox, so an unavailable receiver does not
roll back router state or block the polling transaction.

## Configuration

Webhook delivery is disabled when `ALERT_WEBHOOK_URL` is empty. To enable it,
configure both values in the API and poller environment:

```text
ALERT_WEBHOOK_URL=https://alerts.example.com/hooks/argos
ALERT_WEBHOOK_SECRET=replace-with-a-long-random-secret
```

Production URLs must use HTTPS. Plain HTTP is accepted only for localhost in a
development or test environment. The poller performs delivery; the API only
creates outbox records in the same transaction as alert transitions.

## Request Contract

Each request uses `POST` with `Content-Type: application/json` and these headers:

```text
X-ARGOS-Delivery-ID: 42
X-ARGOS-Signature: sha256=<hex digest>
```

The signature is the hexadecimal HMAC-SHA256 of the exact request body using
`ALERT_WEBHOOK_SECRET`. Receivers should verify the signature before parsing the
payload and use `X-ARGOS-Delivery-ID` as an idempotency key.

The JSON body contains `event` (`alert.opened` or `alert.resolved`),
`occurred_at` and a non-sensitive alert representation. It never contains
router credentials, management addresses or WireGuard keys and endpoints.

## Retries

Failed requests use bounded exponential backoff. After
`ALERT_WEBHOOK_MAX_ATTEMPTS` the outbox record becomes `dead` and is retained for
diagnosis. A successful `2xx` response marks it as `delivered`.

The timeout, batch size and worker interval are configurable through
`ALERT_WEBHOOK_TIMEOUT_SECONDS`, `ALERT_WEBHOOK_BATCH_SIZE` and
`ALERT_WEBHOOK_TICK_SECONDS`.
