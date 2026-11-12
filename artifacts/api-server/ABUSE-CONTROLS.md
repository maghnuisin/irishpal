# Public AI usage controls

No accounts, cookies, browser-only headers, Origin checks, or challenges are required.
Camera uploads and mobile requests use the same JSON API as before. The JSON limit
remains 12 MB; accepted images remain JPEG/PNG/WebP up to 8 MB. Input validation
is unchanged.

## Budgets

- Homework: 6 POST attempts per client per 60 seconds, 30 provider starts per
  instance per 60 seconds, at most 3 analyses in flight.
- Pronunciation lesson/audio/phrase: one combined budget of 30 POST attempts per
  client per 60 seconds. Existing instance caps of 3 concurrent callers and 60
  starts per 60 seconds remain. Shared clip work and waiter-aware cancellation
  are unchanged.
- Word meanings: 60 POST attempts per client per 60 seconds, in addition to
  existing cache and instance limits.

Client attempts are counted before body parsing, including invalid requests,
cached audio replays, and rejected capacity attempts. OPTIONS and health checks
are not counted. Each fixed window begins on the client's first attempt; bursts
on either side of a boundary are possible. Retrying sooner does not extend it.
Each client map is limited to 10,000 entries; new clients are temporarily rejected
if full, rather than evicting a live client's quota. Expired entries are pruned
on traffic at most once per minute. IPv4-mapped addresses are normalised and
IPv6 clients are grouped by /64 to limit privacy-address rotation.

429 responses have `Cache-Control: no-store` and a positive integer `Retry-After`
in seconds. Middleware, homework and pronunciation limits also include
`retryAfterSeconds` in the JSON body. Capacity waits are suggestions, not
reservations; a retry can still be busy. No automatic parent submission retry
is performed. IrishPal retains the selected photo, typed homework, parent context,
and class selection in the mounted help page and enables retry after a countdown.
This does not persist homework across navigation or refresh.

Homework sends a 90-second timeout and abort signal to the provider. Disconnects,
timeouts, errors and successful requests clean up listeners and release capacity
in `finally`. Capacity remains reserved until the provider call settles so a
client cannot create unbounded work by disconnecting. There is no analysis queue.
Audio retains its existing caller-slot cancellation semantics, including not
aborting shared clip work while another waiter needs it.

## Client IP and deployment boundaries

Express defaults to **not trusting forwarded headers**. A client cannot bypass
limits by choosing an arbitrary `X-Forwarded-For` value. Do not set blanket
`trust proxy = true` or assume a hop count: neither proves which headers an
external caller can supply on every deployment ingress.

`TRUSTED_PROXY_CIDRS` optionally accepts comma-separated literal proxy IPs/CIDRs
(not `true`, hop counts, or universal `/0` ranges). **Leave it unset unless the
actual ingress proxy addresses and header sanitisation have been verified.**
Only include proxies under the operator's control; even an explicit CIDR is
unsafe if it includes untrusted callers. Express then walks the forwarded chain
from the connection address to the first untrusted address. Verify distinct real
clients get distinct buckets and forged forwarded headers cannot select one.
No trusted range is automatically inferred from Replit hostnames or development
versus production mode. Replit's public proxy guidance alone does not establish
safe hop counts/CIDRs for this particular ingress.

Without verified trusted proxies, limits use the socket peer. If a proxy hides
client addresses, its users share a budget. NATs and IPv6 /64s also share budgets,
so these controls are approximate fairness measures, not identities. In particular,
do not advertise the default as reliable individual visitor attribution.

**All counters and caps are process-local.** Restarts reset them; autoscaled
instances have independent quotas. They do not guarantee a global spending cap,
stop distributed attacks or protect against traffic volume before the app server.
A shared atomic limiter and/or verified edge controls plus provider spending
budgets are required for deployment-wide protection. No external store or new
paid service is introduced here.

Request logs contain request IDs, methods, paths without queries, and status
codes, not bodies, images or headers. Analysis failures log only error class
names and response-validation issue counts, never provider error messages that
could echo worksheet text or credentials.

## Checks

Run `pnpm --filter @workspace/api-server run test` for deterministic route checks
with stubbed providers (no worksheet content leaves the process), including
limits, successful calls, cancellation, failures, and shared audio waiters.
Run `node --test artifacts/gaeilge-companion/tests/homework-retry.test.mjs`
for retry delay and parent-facing message checks.
