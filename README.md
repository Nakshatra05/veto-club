# Veto Club

**A private decision agent for groups that want everyone to come along.**

[Start a room](https://veto-club.vercel.app/new) · [Join with a code](https://veto-club.vercel.app/join) · [Activity](https://veto-club.vercel.app/activity) · [Privacy](https://veto-club.vercel.app/privacy)

[![Veto Club. Group plans, zero drama.](public/social.png)](https://veto-club.vercel.app/)

[Watch the 56-second product walkthrough](https://veto-club.vercel.app/walkthrough.mp4) · [Deployment guide](docs/OPERATIONS.md)

## Why this exists

Four friends want dinner. Three are excited about a rooftop restaurant. The fourth can spend $20, sees the group getting excited, and quietly drops out. A public poll made the popular option obvious and the affordable option awkward to ask for.

Veto Club lets a group pick something without asking anyone to defend a constraint in the chat. Everyone gets a private ballot. Spending limits automatically rule out expensive options. When the last person votes, the decision agent looks for consensus, explains its choice, and offers a backup if another plan fits. If nothing works, the group gets a clean reason to try again.

Use it for meals, trips, meeting times, movie nights and team outings. It is designed for trusted groups of 2–30, where invitations travel through an existing conversation.

## Try it with a friend

1. [Create a room](https://veto-club.vercel.app/new). Enter a question, a group size including yourself, and 2–10 plans. You can set per-person costs in one currency.
2. Share the link, QR code or 12-character code privately. Anyone with it can take an open seat. There is no email form or wallet extension.
3. Choose **Love**, **Like**, **If needed** or **Veto** on each plan. Set an optional limit. Edit on the same browser until the room closes.
4. Check your receipt with Terminal 3. Come back via **My rooms** to see the result. Copy the decision without sharing the invitation, or start a fresh round.
5. Hosts can delete a room from their original browser. Room access expires after 30 days.

## Decision policy

For each plan, apply the voter's spending ceiling first. An over-budget option counts as a veto even when the underlying rating is positive. Zero is a real limit. A blank price counts as zero, so hosts should enter costs when money matters.

| Rating | Value | Effect |
| --- | ---: | --- |
| Love | 3 | First choice |
| Like | 2 | Happy to join |
| If needed | 1 | Workable fallback |
| Veto | 0 | Removes the plan for everyone |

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
  S->>V: Conditional authenticated ciphertext write
  S-->>B: Own receipt, count and final recommendation if closed
```

### What Terminal 3 does

- [Identity](server/identity.ts) loads the official SDK's WASM session component, verifies the sandbox operator manifest, performs a handshake and signs a challenge with a server-derived device key. The browser stores a 256-bit random secret. Domain-separated HMACs bind it to distinct room seats and an application-specific signing key. There is no user-funded wallet.
- [The receipt service](server/ledger.ts) uses the funded tenant's separate server-only credential and a private map named `veto_receipts`. For each vote it derives an opaque key and value from a keyed commitment to the room, seat and ballot, writes it, then checks the read-back. The network sees no plan text, individual rating or spending limit.
- **Verify with Terminal 3** recomputes the caller’s receipt and checks the corresponding map entry. The check establishes a matching record. It does not prove tally correctness, ballot uniqueness across browsers or an immutable timestamp. A failed conditional save can leave an unreferenced commitment. Changing a vote creates another commitment.
- The [decision policy](src/decision.ts) runs in the application function. Identity and receipt storage use the real Terminal 3 sandbox. The tally does not run inside an enclave. This distinction matters for the [trust model](docs/OPERATIONS.md).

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

Local development uses a gitignored `.club/` directory and a development-only encryption key. Set your own `CLUB_SECRET` before using real data. Without a tenant credential, local voting still authenticates device identities on Terminal 3 but omits network receipt checks. There are no simulated receipts or seeded usage counts.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the offline policy, privacy, learning and encryption suite |
| `npm run build` | Type-check client and server, then build the Vite site |
| `npm run format` | Format application and test sources |
| `npm audit` | Check the resolved dependency tree |

See [Operations](docs/OPERATIONS.md) for deployment, secrets, setup, validation and failure recovery.

## Source map

| Directory | Responsibility |
| --- | --- |
| [src/home.tsx](src/home.tsx) · [public](public) | Landing page, original SVG artwork, motion and sharing preview |
| [src/create.tsx](src/create.tsx) · [src/room.tsx](src/room.tsx) | Setup, invites, voting, results and repeat rounds |
| [src/workspace.tsx](src/workspace.tsx) | Browser history, privacy and daily activity export |
| [api/club.ts](api/club.ts) | Action validation, authentication, concurrency and metrics |
| [server](server) | Cryptography, room lifecycle and Terminal 3 integrations |
| [tests](tests) | Policy invariants, validation and confidentiality regressions |

## Measuring adoption

The [activity dashboard](https://veto-club.vercel.app/activity) shows distinct active device DIDs, created rooms, first ballots and completed decisions over a rolling 30-day UTC window. Download daily CSV totals for independent analysis. A device is counted after successful room creation or its first accepted vote. Views and edits do not increase ballot counts. Daily unique counts cannot be added to infer overall unique devices.

A DID is a browser identity. Shared devices, reset storage and multiple profiles affect the numbers. The application dashboard and the network billing ledger measure different things. For the complete measurement method and limits see [Operations](docs/OPERATIONS.md).

## Scope and direction

The first use case is a group with a real deadline and a reason to include everyone. The next product questions are whether organizers reuse rooms, whether groups avoid dropouts, and whether recurring communities want member-bound invitations. Stronger identity, confidential tally execution and independently verifiable decision proofs are future work. Do not use this service for binding elections.

