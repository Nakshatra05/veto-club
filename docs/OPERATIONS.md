# Operating Veto Club

## Deployment

Use a dedicated Vercel project, Node.js 24 or newer and the Vite preset. The build command is `npm run build`, with output in `dist`. The single Node function lives at `/api/club`. Keep the rewrite rules and WASM inclusion in [vercel.json](../vercel.json).

1. Connect the repository. Create a **private** Blob store and attach it to the project. Confirm `BLOB_READ_WRITE_TOKEN` is available at runtime.
2. Generate independent 32-byte secrets for `CLUB_SECRET` and `PROVISION_TOKEN` using a password manager. Use at least 32 characters per value. Keep a secure backup. Losing the club secret makes existing rooms and identity mappings unrecoverable.
3. Claim a developer credential from [Terminal 3](https://terminal3.io/products/agent-developer-kit). Store the one-time signing key as `T3N_API_KEY`. Only use a sandbox credential dedicated to this application.
4. Scope all three values as production secrets. Never use a `VITE_` prefix. Keep the production store and secrets away from untrusted preview builds. Deploy the reviewed branch.
5. Provision the receipt map once. In a trusted shell, load the deployment origin and provision token from your secret manager. Run the following against your own deployment. The bearer credential is **not** your T3 key.

```sh
curl -fsS -X POST "$CLUB_ORIGIN/api/club" \
  -H "Authorization: Bearer $PROVISION_TOKEN" \
  -H "Content-Type: application/json" -d '{}'
```

Look for `matched: true`. This calls tenant discovery or claim, creates the restricted map, writes a version marker and checks the result. A stage error means setup is incomplete even if the HTTP status is 200. Retry only after reviewing the error. Do not expose setup output in client logs. Remove the provision token and redeploy to disable the management features when not needed.

## Secrets and trust boundaries

| Value | Purpose |
| --- | --- |
| `CLUB_SECRET` | Root for HMAC-separated keys for ciphertext, browser-derived signing identities, seats and receipt commitments |
| `T3N_API_KEY` | Server-side signing key for the funded sandbox tenant |
| `BLOB_READ_WRITE_TOKEN` | Read and update encrypted objects in the attached store |
| `PROVISION_TOKEN` | Optional operator access for setup, usage and authorized QA exclusion |

The public browser has no application signing secret. Its own random token is a bearer credential stored in local storage. Never share browser state, request bodies, unmasked recordings of real ballots or HAR files. The server can process plaintext. Device authentication proves control of a derived signing identity and does not establish unique human identity. No recovery or identity merging is provided.

The encrypted object name contains the room code. Limit access to storage metadata and logs. Room links are capabilities. The API uses JSON POST with same-site checks and does not accept browser credentials through URL parameters. Room URLs can appear in first-party request logs. Referrer suppression and self-hosted assets reduce third-party disclosure.

The T3 tenant map has explicit empty contract reader and writer lists. The tenant manages entries using control operations. Both the key and value derive from a 128-bit keyed receipt. A new vote can supersede an old receipt. The map and Blob store are separate systems, with no distributed atomic transaction. A commitment can outlive the corresponding room.

## Runtime checks

- Check `/new`, `/join`, `/rooms`, `/activity`, `/privacy` and a nested room link after every change to rewrites. Check mobile layouts and reduced motion.
- Create a room for three browsers. Give two voters a preference for a plan above the third voter's budget. Confirm the cheaper plan wins and that no guest sees another ballot. Check a receipt, refresh the result and delete from the host. The former link should return 404.
- For automated production QA, inject the operator token as `x-qa` only on same-origin API requests to a trusted deployment. This skips the metrics update. It does not bypass authentication, T3 writes, scoring or tenant charges. Never put it into client code. Prefer a separate test deployment for regular testing.
- Check a no-match round and two edits from one browser. Both edits must occupy just one seat. The API should return 409 for late submissions and 403 for guest deletion.
- Run `npm ci`, `npm test`, `npm audit` and `npm run build` before release.

## Accounting

For a private snapshot of the tenant's current balance and one page of up to 200 charge rows, send the same authenticated POST with the additional header `X-Club-Operation: usage`. Values are base units. Use the SDK constant `BASE_UNITS_PER_TOKEN` for conversion. If `morePages` is true, the response is incomplete. Use the tenant SDK with the returned pagination semantics for full accounting. Network settlement can lag.

The tenant ledger can include setup and QA. A device login does not by itself establish paid activity. Never present a tenant balance decrease as a unique-user count. Public metrics are best-effort application events, keyed by UTC day with a 30-day window. Each daily set contains only HMAC-derived tags. Recording is separate from the user transaction so a statistics failure cannot roll back a ballot.

## Failure modes and limits

- **Terminal 3 failure.** Writes require a live handshake. A configured tenant must also read back its ballot commitment. Check the network and quotas, then refresh the room before retrying. No fake identities or receipt substitutions are generated.
- **Storage conflict.** Writes read origin metadata first and retry conditional updates up to six times. If a request times out, check the current ballot before trying again. An API rejection after a room closes preserves the accepted result.
- **Abuse.** Per-instance IP throttling is a first line of defense. Instances do not share counters. Before a high-volume rollout, add account-wide firewall limits, spending alerts and a dedicated transactional store for counters. A forwarded invite can consume open seats.
- **Retention.** Room access expires after 30 days. Encrypted objects may persist beyond that point. Host deletion removes the private room object. Platform logs, local preference history and opaque T3 records have separate lifetimes. Use a scheduled purge and a reviewed retention policy before collecting sensitive data.
- **Scaling.** The shared activity object is intended for initial cohorts. Move aggregation to a durable event pipeline before heavy concurrent use. This service is for everyday group plans and has no independent privacy audit.

