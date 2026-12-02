"""Minimal sender for the PDQ engine (Python 3.9+, standard library only).

Call send(event_dict) right after the engine writes a forecast. Safe to retry: the same
event_id is accepted once and acknowledged as a duplicate afterwards.

    PDQ_INGEST_URL=https://<site>/api/v1/ingest/events
    PDQ_INGEST_SECRET=<shared secret, 32+ chars>
"""
import hashlib, hmac, json, os, time, urllib.request

URL = os.environ["PDQ_INGEST_URL"]
SECRET = os.environ["PDQ_INGEST_SECRET"].encode()

def send(event: dict, retries: int = 4) -> int:
    body = json.dumps(event, separators=(",", ":")).encode()
    for attempt in range(retries):
        ts = str(int(time.time()))
        sig = hmac.new(SECRET, ts.encode() + b"." + body, hashlib.sha256).hexdigest()
        req = urllib.request.Request(URL, data=body, method="POST", headers={
            "content-type": "application/json", "x-pdq-timestamp": ts, "x-pdq-signature": sig})
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                return r.status            # 201 created, 200 duplicate or update
        except urllib.error.HTTPError as e:
            if e.code < 500:               # 4xx: fix the payload, do not retry
                raise
        except OSError:
            pass
        time.sleep(2 ** attempt)
    raise RuntimeError("ingest failed after retries")
