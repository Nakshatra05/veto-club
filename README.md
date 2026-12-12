# Veto Club

**A private decision agent for groups that want everyone to come along.**

[Start a room](https://veto-club.vercel.app/new) · [Join with a code](https://veto-club.vercel.app/join) · [Activity](https://veto-club.vercel.app/activity) · [Privacy](https://veto-club.vercel.app/privacy)

[![Veto Club. Group plans, zero drama.](public/social.png)](https://veto-club.vercel.app/)

[Watch the 56-second product walkthrough](https://veto-club.vercel.app/walkthrough.mp4) · [Verify a decision](https://veto-club.vercel.app/verify) · [Deployment guide](docs/OPERATIONS.md)

## Why this exists

Four friends want dinner. Three are excited about a rooftop restaurant. The fourth can spend $20, sees the group getting excited, and quietly drops out. A public poll made the popular option obvious and the affordable option awkward to ask for.

Veto Club lets a group pick something without asking anyone to defend a constraint in the chat. Everyone gets a private ballot. Spending limits automatically rule out expensive options. When the last person votes, the decision agent looks for consensus, explains its choice, and offers a backup if another plan fits. If nothing works, the group gets a clean reason to try again.

Use it for meals, trips, meeting times, movie nights and team outings. It is designed for trusted groups of 2–30, where invitations travel through an existing conversation.

## Try it with a friend

1. [Create a room](https://veto-club.vercel.app/new). Try “Dinner in Delhi for six friends on Saturday at 7pm, then a walk”. Select **Plan it** or add your own choices. Review the group size, 2–10 plans, costs per person, and up to eight times.
2. Share the link, QR code or 12-character code privately. Anyone with it can take an open seat. There is no email form or wallet extension.
3. Choose **Love**, **Like**, **If needed** or **Veto** on each plan. Set an optional limit, add keywords to exclude and select every time you can attend. Edit on the same browser until the room closes.
4. Check your receipt with Terminal 3. Come back via **My rooms** to see the result. Save the signed record, export a story card or open an editable calendar event. If nothing fits, review new times or a no-spend round. Everyone votes again.
5. Hosts can delete a room from their original browser. Room access expires after 30 days.

## From a request to a real outing

- **A starting point in plain English.** The [planner](server/planner.ts) combines phrase matching and a [cosine similarity classifier](server/intent.ts) with date parsing in the host’s browser. A separate city field overrides the inferred city. A second activity can add a nearby stop. Set the currency first. A budget in the request is a public planning constraint. Save personal limits for the private ballot.
- **Places with provenance.** [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) locates the city. [Photon](https://photon.komoot.io/) supplies nearby listings from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Results are cached for up to an hour per instance. Coverage varies. If listings are unavailable, generic suggestions remain editable. Prices are category estimates. Follow the map and reviews links to check menus, ratings, hours and accessibility before committing.
- **Schedules without a public attendance grid.** Times are stored in UTC and displayed in each browser’s time zone. The first mutually available time in host order wins. If nobody shares a slot, the room returns a scheduling conflict. An empty selection means the voter cannot attend any offered time.
- **Recurring crews.** In [My rooms](https://veto-club.vercel.app/rooms), create a group and share its link once. Only the organizer can post rounds there. Anyone with the link can see listed rounds, including future ones. Deleting a group removes the directory. Delete individual rooms separately.
- **Phone-friendly planning.** The installable site includes a light and dark theme, reduced motion, QR invites, a 3D ballot box with an illustrated fallback and a downloadable 1080 × 1350 result card. The service worker caches static assets only. Voting, receipt checks and sync need a connection.

## Decision policy

For each plan, apply the voter's spending ceiling first. An over-budget option counts as a veto even when the underlying rating is positive. Zero is a real limit. A blank price counts as zero, so hosts should enter costs when money matters.

| Rating    | Value | Effect                        |
| --------- | ----: | ----------------------------- |
| Love      |     3 | First choice                  |
| Like      |     2 | Happy to join                 |
| If needed |     1 | Workable fallback             |
| Veto      |     0 | Removes the plan for everyone |

The agent discards any option with a zero. It ranks the rest by highest **minimum rating**, then highest sum, then lowest cost. A cryptographically shuffled order generated when the room was created resolves any remaining exact ties. The first two eligible plans become the recommendation and backup. An empty eligible set yields no match.

For example, ratings of 3, 3, 3, 1 lose to 2, 2, 2, 2. The first plan would win a simple sum. The second gives every person at least a plan they like. This is a deliberate trade-off in favor of inclusion.

The recommendation uses an inspectable [constraint solver](src/decision.ts). No generative model can override a veto. The separate opt-in [personal preference model](src/learner.ts) learns on the device from up to 100 past examples. It compares normalized words and character trigrams with cosine similarity, weights up to five nearest neighbors and abstains on weak or disputed predictions. Suggestions require a tap and never add a veto. Erase examples in My rooms.

## Architecture

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Veto Club API
  participant T as Terminal 3 sandbox
  participant V as Private Vercel Blob
  B->>S: Device token and private ballot over HTTPS
  S->>T: Signed device login via verified manifest and WASM
  T-->>S: Device DID
  S->>T: Write and read opaque receipt commitment as tenant
  T-->>S: Matching value
  S->>V: Read current version and encrypted room
  S->>S: Check seat, replace or add ballot, resolve at quorum
  opt Final ballot
    S->>T: Delegated agent calls decide with numeric inputs
    T-->>S: Winner, backup, reason and time index
    S->>S: Compare with reference and sign the decision
  end
  S->>V: Conditional authenticated ciphertext write
  S-->>B: Own receipt, count and final recommendation if closed
```

### What Terminal 3 does

- [Identity](server/identity.ts) loads the official SDK's WASM session component, verifies the sandbox operator manifest, performs a handshake and signs a challenge with a server-derived device key. The browser stores a 256-bit random secret. Domain-separated HMACs bind it to distinct room seats and an application-specific signing key. There is no user-funded wallet.
- [The receipt service](server/ledger.ts) uses the funded tenant's separate server-only credential and a private map named `veto_receipts`. For each vote it derives an opaque key and value from a keyed commitment to the room, seat and ballot, writes it, then checks the read-back. This operation sends only an opaque commitment.
- **Verify with Terminal 3** recomputes the caller’s receipt and checks the corresponding map entry. The check establishes a matching record. It does not prove tally correctness, ballot uniqueness across browsers or an immutable timestamp. A failed conditional save can leave an unreferenced commitment. Changing a vote creates another commitment.
- At quorum the [Veto Club Mediator](server/mediator.ts) calls the [Rust consensus contract](contract/src/lib.rs) on the Terminal 3 sandbox. The delegated function is `decide`. Inputs are prices in hundredths, veto-adjusted score rows, time flags, slot count and shuffled order. Names, venue text, invite codes, personal spending limits, keywords and voter identifiers are omitted. The application can see the submitted scores and independently computes the result. A mismatch or failed network call prevents closure.

### Check a signed decision

Choose **Check signature** on a completed room. The browser checks the [Ed25519 signature](server/proof.ts), the plan digest, decision, receipt count and, for a voter, their own receipt’s inclusion. Use **Save record** to take a copy. You can verify the signature alone in the [browser](https://veto-club.vercel.app/verify) or offline against the hosted service’s pinned public key.

```sh
node scripts/verify.mjs veto-decision.json
```

The file contains plan and receipt hashes, the signed outcome, agent and contract details. It omits the room link and ballots. This is a signed application statement. It cannot independently prove the hidden inputs, execution environment or that each voter represents a different human.

| Hosted sandbox deployment                          | Identifier                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| Mediator DID                                       | `did:t3n:aadc2f4ae8b606d9b4db76d8c6cb5d174c1f66c7`                 |
| Contract                                           | `z:0513b5efd078d488c9d7a355fa8670ece7059e81:consensus` · 1.0.0     |
| [Registered WASM](contract/consensus.wasm) SHA-256 | `9ccd7e02a41ab8c5e5215b4a02c3502653a2b540f0a0e8ca53575492ecfdabc1` |

### Storage and reliability

[Room storage](server/store.ts) uses AES-256-GCM with fresh nonces and separate keys per object. A private Blob store holds ciphertext. The server controls the encryption keys. The application never returns raw room state. [Response projection](server/rooms.ts) selects the current device’s ballot and a limited group view.

Concurrent writers use the origin ETag and bounded retries. A second vote from a returning device replaces the first. A late ballot cannot reopen a closed room. The app only reports success after durable storage. The activity update is best-effort and can undercount if the separate metrics write fails.

## Run locally

Use Node.js 24 or newer and npm. Keep network access available for the SDK handshake.

```sh
git clone https://github.com/Nakshatra05/veto-club.git
cd veto-club
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. For a two-person check, open a room in one browser profile and join from another. Two tabs in the same profile share a seat.

Local development uses a gitignored `.club/` directory and a development-only encryption key. Set your own `CLUB_SECRET` before using real data. Without a tenant credential, local voting authenticates device identities on Terminal 3 and uses the reference solver alone. Network receipts and signed contract decisions require provisioning. There are no simulated receipts or seeded usage counts.

| Command                                                             | Purpose                                                        |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| `npm test`                                                          | Run the offline policy, privacy, learning and encryption suite |
| `npm run build`                                                     | Type-check client and server, then build the Vite site         |
| `npm run format`                                                    | Format application and test sources                            |
| `npm audit`                                                         | Check the resolved dependency tree                             |
| `cargo test --release --locked --manifest-path contract/Cargo.toml` | Exercise the Rust contract locally                             |

See [Operations](docs/OPERATIONS.md) for deployment, secrets, setup, validation and failure recovery.

## Source map

| Directory                                                       | Responsibility                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| [src/home.tsx](src/home.tsx) · [public](public)                 | Landing page, original SVG artwork, motion and sharing preview |
| [src/create.tsx](src/create.tsx) · [src/room.tsx](src/room.tsx) | Setup, invites, voting, results and repeat rounds              |
| [src/workspace.tsx](src/workspace.tsx)                          | Browser history, privacy and daily activity export             |
| [api/club.ts](api/club.ts)                                      | Action validation, authentication, concurrency and metrics     |
| [server](server)                                                | Cryptography, room lifecycle and Terminal 3 integrations       |
| [tests](tests)                                                  | Policy invariants, validation and confidentiality regressions  |

## Measuring adoption

The [activity dashboard](https://veto-club.vercel.app/activity) shows distinct active device DIDs, created rooms, first ballots and completed decisions over a rolling 30-day UTC window. Download daily CSV totals for independent analysis. A device is counted after successful room creation or its first accepted vote. Views and edits do not increase ballot counts. Daily unique counts cannot be added to infer overall unique devices.

Repeat hosts are device identities that opened at least two rooms within that window. Agreed plans count closed rooms with a winner. A decision with no match is a closure only. The API projects counts only and never publishes the internal host tags.

A DID is a browser identity. Shared devices, reset storage and multiple profiles affect the numbers. The application dashboard and the network billing ledger measure different things. For the complete measurement method and limits see [Operations](docs/OPERATIONS.md).

## Scope and direction

The first use case is a group with a real deadline and a reason to include everyone. The next product questions are whether organizers reuse groups, whether groups avoid dropouts, and whether recurring communities want member-bound invitations. Stronger identity, client-to-enclave ballot protection and independent execution evidence are future work. Use this service for everyday planning. Avoid binding elections or sensitive personal data.
