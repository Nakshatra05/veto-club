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

Look for `matched: true`. This calls tenant discovery or claim, creates the restricted map, writes a version marker and checks the result. A stage error means setup is incomplete even if the HTTP status is 200. Retry only after reviewing the error. Do not expose setup output in client logs.

6. On a funded sandbox tenant, provision the mediator. This creates an organization and an agent, registers the packaged WASM, funds the agent with **50 sandbox credits**, delegates `decide` and tests a two-person decision. Run once, in sequence. Treat the encrypted `mediator-v1` object as essential state.

```sh
curl -fsS -X POST "$CLUB_ORIGIN/api/club" \
  -H "Authorization: Bearer $PROVISION_TOKEN" \
  -H "X-Club-Operation: mediator" \
  -H "Content-Type: application/json" -d '{}'
```

Expect stage `verify`, a contract and agent ID, and a result with winner 1 and slot 1. The provisioning routine saves successful steps. Reconcile any timed-out operation with the tenant before retrying, especially funding. A second call checks the packaged hash and executes a live test. Run again after day 75 and before the delegation expires to refresh the grant. Monitor the agent balance separately. Funding is a one-time allocation and there is no automatic top-up. Remove the provision token and redeploy to disable the management features when not needed.

### Contract and record verification

```sh
rustup target add wasm32-wasip2
cargo test --release --locked --manifest-path contract/Cargo.toml
cargo build --release --locked --target wasm32-wasip2 --manifest-path contract/Cargo.toml
node scripts/verify.mjs veto-decision.json
```

The release artifact is checked in at `contract/consensus.wasm`. Compare its SHA-256 with the registration response. Builds from different compiler versions may differ. Roll out changed code under a new contract version with a migration for the mediator state. The CLI pins the public key for the hosted service. For an independent installation, supply your own trusted base64 SPKI key as the second argument. Pin it through a trusted channel before verification. The browser verifier fetches the deployment’s current public key.

### Planning services

The **local chat** is independent of the optional Gateway. It uses an explicit download of a pinned Qwen GGUF from Hugging Face. The browser may retain the weights in origin-private storage. **Clear chat and unload** releases the session. Clearing all site data also removes device identity and host access. Do not recommend it as routine cleanup. The lightweight planner remains usable without downloading weights.

The map loads only on request. Tile requests use an origin-only referrer. Maintain visible attribution, respect the [tile policy](https://operations.osmfoundation.org/policies/tiles/) and switch to hosted capacity before a large rollout. Photo searches use the Commons API and filter to attributed images. Keep the service worker away from third-party tiles, model downloads and API data. Geolocation is limited to the current origin and requested only for the optional radius preference.

The overview endpoint accepts at most ten room codes per call and returns summaries. Deadline expiry is computed on reads and checked on each vote, including inside the conditional write. A reminder is a local calendar export. Attendance is updated per room seat after a match. For small groups, changing totals can reveal a person's response.

Test the conflict path with two different vetoes and the same Plan B checkbox on both ballots. Expect a signed no-match with a verified proposal. Repeat without mutual consent and confirm that no proposal is reported. A failed second contract call must leave the room open.

The built-in English planner runs without an API key. A city search calls Open-Meteo and Photon. Confirm attribution and traffic limits or provision your own services before high-volume use. Costs are estimates per activity. A location failure still produces editable, generic suggestions.

The optional model path is off by default. Only enable `ENABLE_REMOTE_PLANNER=1` on a verified Vercel AI Gateway account. It uses deployment OIDC or a server-only `AI_GATEWAY_API_KEY`. Set `AI_GATEWAY_MODEL` to a compatible zero-priced model. The server checks the price catalog, validates model output and falls back to built-in planning on failure. Only public planning fields are passed to the provider. The compromise feature can send the room question. Never put private details in an outing request.

## Secrets and trust boundaries

| Value                   | Purpose                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `CLUB_SECRET`           | Root for HMAC-separated keys for ciphertext, browser-derived signing identities, seats and receipt commitments |
| `T3N_API_KEY`           | Server-side signing key for the funded sandbox tenant                                                          |
| `BLOB_READ_WRITE_TOKEN` | Read and update encrypted objects in the attached store                                                        |
| `PROVISION_TOKEN`       | Optional operator access for setup, usage and authorized QA exclusion                                          |

The public browser has no application signing secret. Its own random token is a bearer credential stored in local storage. Never share browser state, request bodies, unmasked recordings of real ballots or HAR files. The server can process plaintext. Device authentication proves control of a derived signing identity and does not establish unique human identity. No recovery or identity merging is provided.

The encrypted object name contains the room code. Limit access to storage metadata and logs. Room links are capabilities. The API uses JSON POST with same-site checks and does not accept browser credentials through URL parameters. Room URLs can appear in first-party request logs. Referrer suppression and self-hosted assets reduce third-party disclosure.

The T3 tenant map has explicit empty contract reader and writer lists. The tenant manages entries using control operations. Both the key and value derive from a 128-bit keyed receipt. A new vote can supersede an old receipt. The map and Blob store are separate systems, with no distributed atomic transaction. A commitment can outlive the corresponding room.

## Runtime checks

- Check `/new`, `/join`, `/rooms`, `/activity`, `/privacy`, `/verify` and nested group and room links after every change to rewrites. Check mobile layouts and reduced motion.
- Test two time options, with only the second shared by all. Verify the selected time, receipt inclusion, offline signature and calendar link. Modifying the signed payload must fail verification.
- Create a room for three browsers. Give two voters a preference for a plan above the third voter's budget. Confirm the cheaper plan wins and that no guest sees another ballot. Check a receipt, refresh the result and delete from the host. The former link should return 404.
- For automated production QA, inject the operator token as `x-qa` only on same-origin API requests to a trusted deployment. This skips the metrics update. It does not bypass authentication, T3 writes, scoring or tenant charges. Never put it into client code. Prefer a separate test deployment for regular testing.
- Check a no-match round and two edits from one browser. Both edits must occupy just one seat. The API should return 409 for late submissions and 403 for guest deletion.
- Run `npm ci`, `npm test`, `npm audit` and `npm run build` before release.

## Accounting

For a private snapshot of the tenant's current balance and one page of up to 200 charge rows, send the same authenticated POST with the additional header `X-Club-Operation: usage`. Values are base units. Use the SDK constant `BASE_UNITS_PER_TOKEN` for conversion. If `morePages` is true, the response is incomplete. Use the tenant SDK with the returned pagination semantics for full accounting. Network settlement can lag.

The tenant ledger can include setup and QA. A device login does not by itself establish paid activity. Never present a tenant balance decrease as a unique-user count. Public metrics are best-effort application events, keyed by UTC day with a 30-day window. Each daily set contains only HMAC-derived tags. Recording is separate from the user transaction so a statistics failure cannot roll back a ballot.

## Failure modes and limits

- **Terminal 3 failure.** Room creation and voting require a live handshake. A configured tenant must also read back its ballot commitment. The final vote additionally requires a successful contract invocation agreeing with the local policy. Check the network, grant, agent balance and quotas, then refresh before retrying. No fake identities or receipt substitutions are generated.
- **Storage conflict.** Writes read origin metadata first and retry conditional updates up to six times. If a request times out, check the current ballot before trying again. An API rejection after a room closes preserves the accepted result.
- **Abuse.** Per-instance IP throttling is a first line of defense. Instances do not share counters. Before a high-volume rollout, add account-wide firewall limits, spending alerts and a dedicated transactional store for counters. A forwarded invite can consume open seats.
- **Retention.** Room access expires after 30 days. Encrypted objects may persist beyond that point. Host deletion removes the private room object. Platform logs, local preference history and opaque T3 records have separate lifetimes. Use a scheduled purge and a reviewed retention policy before collecting sensitive data.
- **Scaling.** The shared activity object is intended for initial cohorts. Move aggregation to a durable event pipeline before heavy concurrent use. This service is for everyday group plans and has no independent privacy audit.
