# Ingest contract: PDQ engine → hackathon backend

`POST /api/v1/ingest/events` sends events from the private engine. Auth: HMAC-SHA256 over `timestamp + "." + raw_body`, with headers `X-PDQ-Timestamp` and `X-PDQ-Signature`. Requests whose clock skew is over 60 s are rejected. `event_id` makes the call idempotent: a repeat delivery returns 200 and changes nothing.

Sample: [`samples/forecast.created.json`](samples/forecast.created.json) (illustrative values).

## Responses, testing and diagnostics

| Status | `error` | Meaning |
|---|---|---|
| 201 | | Created |
| 200 | | Duplicate (`duplicate: true`), M15 update, or a test event (`test: true, stored: false`) |
| 401 | `missing_timestamp` | `X-PDQ-Timestamp` missing or not Unix seconds |
| 401 | `clock_skew_over_60s` | The engine's clock is more than 60 s off; sync it (NTP) |
| 401 | `bad_signature` | Wrong secret, or the signed bytes differ from the body sent (sign the exact raw body) |
| 400 | `bad_json` | Body is not JSON |
| 422 | `invalid` | `message` names the field: `event_type`, `event_id`, `forecast_id`, `timestamps.period`, `prediction.direction` |
| 409 | `slot_exists` / `direction_immutable` | The hour already has an engine forecast; its direction cannot change |

- **Test without touching the site:** set `system.environment` to `"test"`. The event is fully checked (signature and fields) and logged, but not stored, so the site stays in demo mode. Example: `node --env-file=.env.local scripts/send-event.mjs --now --test` with `PDQ_BASE=https://pdq.world`.
- **The first stored event (any other `environment`) switches the site to engine mode for good.** From then on an hour without an engine forecast is shown as missed; the demo never fills it.
- **Diagnostics:** `GET /api/v1/ingest/status` shows whether the secret is configured, counts, the last accepted and last rejected attempt with its reason, and the last 20 attempts (ids, times and reasons only).
- **Timeliness:** a forecast must arrive within 2 minutes of `period_start` to count in accuracy. Later ones are stored and shown as late, never scored.

## Field visibility

| Field | On-chain | Public API / site | Premium API |
|---|---|---|---|
| `forecast_id`, `timestamps.period_start/period_end` | yes | yes | yes |
| `market.asset`, `market.symbol`, `market.timeframe`, `market.price_source` | yes (as instrument / source enum) | yes | yes |
| `prediction.direction` | yes | yes | yes |
| `system.model_bundle_id` → public model version | yes | yes | yes |
| `timestamps.generated_at` | no (block time is the on-chain timestamp) | yes | yes |
| `market.reference_price` | no (resolve later via oracle) | yes, with source | yes |
| `prediction.status`, `confidence_pct`, `model_agreement`, `votes_*` | no | **no** | yes |
| `ensembles.*`, `models[]` | no | **no** | yes |
| `market_analysis.*`, `filters.*` | no | **no** | yes |
| `trade_decision.*`, `m15_confirmation.*` | no | **no** | yes |
| `price_forecast.*` | no | no | future Pro only (`available=false` today) |

The public DTO is an explicit allowlist. Anything not listed as public is never serialized to public endpoints, HTML or JS bundles.

## Event types (proposed)

| `event_type` | When | Effect |
|---|---|---|
| `forecast.created` | Right after the hourly bar closes | Creates the forecast slot. Triggers on-chain publish of the base fields. |
| `forecast.m15_updated` | About :15 | Updates `m15_confirmation` and `trade_decision` (premium only). Never changes `direction`. |
| `forecast.unavailable` | The engine cannot produce a forecast | Marks the slot `UNAVAILABLE` so the public history shows the gap. |

## Open questions for the engine side

1. **`reference_price`:** is it the close of the previous H1 bar, the open of `period_start`, or the price at `generated_at`?
2. **Outcome rule:** is UP correct when the `period_end` close is above `reference_price` (Binance spot BTCUSDT)? How is a flat close handled?
3. **`prediction.status`:** what values exist besides `BASE_OK`?
4. **M15 update:** is the full event resent, or only the delta? Please send a sample `m15_updated` payload.
5. **Delivery lag:** what is the typical and the worst-case lag between `period_start` and `generated_at`? The on-chain publish deadline (grace period) depends on it.
6. **Engine downtime:** does the engine send an explicit event for a missed hour, or should the backend detect the missing slot itself?
