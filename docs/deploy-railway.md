# Deploy on Railway

1. New Project → **GitHub Repository** → pick the PDQ repo.
2. Service → Settings → **Root Directory**: `web`. Build: `npm run build`. Start: `npm run start` (Next.js reads `PORT`).
3. Service → **Volumes** → add a volume mounted at `/data` (the JSON store lives there until Postgres).
4. Service → **Variables**:

| Name | Value |
|---|---|
| `SOLANA_NETWORK` / `NEXT_PUBLIC_SOLANA_NETWORK` | `devnet` |
| `SOLANA_RPC_URL` / `NEXT_PUBLIC_SOLANA_RPC_URL` | `https://api.devnet.solana.com` (or your Helius devnet URL) |
| `PDQ_TREASURY_ADDRESS` | public address that receives payments |
| `PDQ_INGEST_SECRET` | 64 hex chars: `openssl rand -hex 32` (share with the engine) |
| `PDQ_SESSION_SECRET` | 64 hex chars, different from the above |
| `PDQ_MOCK_MODE` | `1` until the engine sends events |
| `PDQ_APP_DOMAIN` | the Railway domain, e.g. `pdq-production.up.railway.app` |
| `PDQ_DATA_DIR` | `/data` |

5. Settings → Networking → **Generate Domain**. Put that domain into `PDQ_APP_DOMAIN` (sign-in messages are bound to it) and redeploy.
6. Engine: `PDQ_INGEST_URL=https://<domain>/api/v1/ingest/events` and the same `PDQ_INGEST_SECRET` (see `docs/ingest-client.py`).
