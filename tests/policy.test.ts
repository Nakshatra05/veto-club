import test from "node:test";
import assert from "node:assert/strict";
import { plan, ballot, cast, project, fresh } from "../server/rooms.ts";
import { seal, unseal } from "../server/store.ts";
import { decide } from "../src/decision.ts";
import { predict } from "../src/learner.ts";
const choices = [
  { label: "Dinner", price: 25 },
  { label: "Picnic", price: 5 },
];
const room = () =>
  fresh(
    { choices, title: "Weekend", target: 2, currency: "USD" },
    "ABCDEFGHIJKL",
    "alex",
  );
const vote = (a: number, b: number, cap: number | null = null) => ({
  votes: [a, b],
  cap,
});
test("veto overrides any number of supporters", () => {
  const r = decide(
    choices,
    [...Array(29).fill(vote(3, 1)), vote(0, 1)],
    [0, 1],
  );
  assert.equal(r.winner, 1);
  assert.equal(r.backup, null);
});
test("a limit includes the exact price and can leave no match", () => {
  assert.equal(decide(choices, [vote(3, 1, 25)], [0, 1]).winner, 0);
  assert.equal(decide(choices, [vote(3, 1, 5)], [0, 1]).winner, 1);
  assert.equal(decide(choices, [vote(3, 1, 0)], [0, 1]).winner, null);
});
test("the weakest rating takes priority over aggregate popularity", () => {
  const r = decide(
    choices,
    [vote(3, 2), vote(3, 2), vote(3, 2), vote(1, 2)],
    [0, 1],
  );
  assert.deepEqual(r, { winner: 1, backup: 0, reason: "floor" });
});
test("ties compare support then price then the stored order", () => {
  assert.equal(
    decide(choices, [vote(1, 1), vote(3, 2)], [0, 1]).reason,
    "support",
  );
  assert.equal(decide(choices, [vote(1, 1)], [0, 1]).reason, "price");
  assert.equal(
    decide(
      choices.map((c) => ({ ...c, price: 0 })),
      [vote(2, 2)],
      [1, 0],
    ).winner,
    1,
  );
});
test("owner projection contains no guest data, identity, or ballot receipts", () => {
  const r = cast(room(), "bob", vote(1, 2, 17));
  const visible = project(r, "alex");
  assert.equal(visible.mine, null);
  assert.equal(visible.host, true);
  assert.equal(visible.count, 1);
  assert(!/bob|entries|owner|receipt|order|cap/.test(JSON.stringify(visible)));
  assert.equal(project(r, "bob").mine?.cap, 17);
});
test("updates replace a seat and closure is final", () => {
  const r = cast(room(), "alex", vote(3, 2));
  const old = r.entries.alex.receipt;
  cast(r, "alex", vote(0, 3));
  assert.notEqual(r.entries.alex.receipt, old);
  assert.equal(r.closed, undefined);
  cast(r, "bob", vote(3, 0));
  assert.equal(r.result?.winner, null);
  assert.throws(() => cast(r, "alex", vote(2, 2)));
});
test("invalid choices, prices, caps and ratings are rejected", () => {
  assert(
    !plan.safeParse({ ...room(), choices: [choices[0], choices[0]] }).success,
  );
  assert(!ballot.safeParse(vote(1, 3, -2)).success);
  assert(!ballot.safeParse(vote(4, 0)).success);
  assert.throws(() => cast(room(), "bob", { votes: [1], cap: null }));
});
test("room ciphertext is randomized, authenticated and bound to the path", () => {
  const a = seal("a", choices),
    b = seal("a", choices);
  assert.notEqual(a, b);
  assert.deepEqual(unseal("a", a), choices);
  assert.throws(() => unseal("b", a));
  assert.throws(() => unseal("a", a.slice(0, 10) + "!!" + a.slice(12)));
});
test("personal suggestions abstain with no match, disputed ratings or veto", () => {
  const liked = { label: "Pizza night", rating: 3 };
  assert.equal(predict("Pizza night", [liked]), 3);
  assert.equal(predict("Museum", [liked]), null);
  assert.equal(predict("Pizza night", [liked, { ...liked, rating: 2 }]), null);
  assert.equal(predict("Pizza night", [{ ...liked, rating: 0 }]), null);
});
test("no recommendation or backup violates any constraint across all two-person ratings", () => {
  for (let n = 0; n < 256; n++) {
    const ballots = [vote(n % 4, (n >> 2) % 4), vote((n >> 4) % 4, n >> 6)];
    const r = decide(choices, ballots, [0, 1]);
    const valid = [0, 1].filter((i) => ballots.every((b) => b.votes[i] > 0));
    assert.deepEqual(
      [r.winner, r.backup].filter((x) => x !== null).sort(),
      valid,
    );
  }
});
