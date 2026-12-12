import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
} from "node:crypto";
import { evaluate } from "./mediator.js";
import { digest } from "./store.js";
import { Problem, type Room } from "./rooms.js";
const signingKey = () =>
  createPrivateKey({
    key: Buffer.from(
      "302e020100300506032b657004220420" + digest("veto-decision-signer-v1"),
      "hex",
    ),
    format: "der",
    type: "pkcs8",
  });
export const publicKey = () =>
  createPublicKey(signingKey())
    .export({ format: "der", type: "spki" })
    .toString("base64");
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export async function certify(r: Room) {
  if (!r.closed || !r.result || !process.env.T3N_API_KEY) return;
  const ballots = Object.values(r.entries);
  const inputs = {
    prices: r.choices.map((o) => Math.round(o.price * 100)),
    order: r.order,
    times: r.times?.length ?? 0,
    voters: ballots.map(({ ballot: b }) => ({
      scores: b.votes.map((v, i) =>
        b.cap !== null && r.choices[i].price > b.cap ? 0 : v,
      ),
      budget: null,
      free: b.free ?? [],
    })),
  };
  const { result, agent, hash, id, version } = await evaluate(inputs).catch(
    (e) => {
      console.error("Consensus unavailable", e.status ?? e.name);
      throw new Problem(
        503,
        "The mediator could not confirm this decision. Retry to close the room.",
      );
    },
  );
  const answer = result as {
    winner: number | null;
    backup: number | null;
    reason: string;
    slot: number | null;
  };
  const local = r.result;
  if (
    answer.winner !== local.winner ||
    answer.backup !== local.backup ||
    answer.reason !== local.reason ||
    answer.slot !== (local.slot ?? null)
  )
    throw new Problem(
      503,
      "The independent checks disagreed. The room remains open.",
    );
  r.result = {
    winner: answer.winner,
    backup: answer.backup,
    reason: local.reason,
    slot: answer.slot,
  };
  if (r.proposal && r.alternatives) {
    const second = await evaluate({
      prices: [0, 0, 0],
      order: [0, 1, 2],
      times: 0,
      voters: ballots.map(({ ballot: b }) => ({
        scores: b.alternatives!.map((v) => (v ? 1 : 0)),
        budget: null,
        free: [],
      })),
    });
    const index = (second.result as { winner: number | null }).winner;
    if (index == null || r.alternatives[index] !== r.proposal)
      throw new Problem(503, "The compromise check disagreed. Please retry.");
  }
  const payload = JSON.stringify({
    format: "veto-club/1",
    closed: r.closed,
    network: "sandbox",
    agent,
    contract: id,
    version,
    wasmSHA256: hash,
    decision: r.result,
    proposalSHA256: r.proposal ? sha(r.proposal) : undefined,
    planSHA256: sha(
      JSON.stringify([
        r.title,
        r.currency,
        r.choices,
        r.times ?? [],
        ...(r.deadline ? [r.deadline] : []),
        ...(r.alternatives ? [r.alternatives] : []),
      ]),
    ),
    receipts: ballots.map((e) => sha(e.receipt)).sort(),
  });
  r.proof = {
    payload,
    signature: sign(null, Buffer.from(payload), signingKey()).toString(
      "base64",
    ),
    key: publicKey(),
  };
}
