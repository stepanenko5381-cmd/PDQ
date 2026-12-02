# Ingest contract: PDQ engine → hackathon backend

`POST /api/v1/ingest/events` sends events from the private engine. Auth: HMAC-SHA256 over `timestamp + "." + raw_body`, with headers `X-PDQ-Timestamp` and `X-PDQ-Signature`. Requests whose clock skew is over 60 s are rejected. `event_id` makes the call idempotent: a repeat delivery returns 200 and changes nothing.

Sample: [`samples/forecast.created.json`](samples/forecast.created.json) (illustrative values).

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
