import { test } from "node:test";
import { summarize } from "../server/activity.js";
test("Activity deduplicates hosts, expires old entries and reveals no tags", () => {
  const base = {
    hosts: ["privateTag"],
    created: 1,
    devices: ["privateTag"],
    ballots: 0,
    closed: 0,
  };
  const stats = summarize(
    {
      "2030-01-01": { ...base, hosts: ["expired"] },
      "2030-01-02": base,
      "2030-01-31": {
        ...base,
        hosts: ["privateTag", "otherTag", "otherTag"],
        devices: ["privateTag", "otherTag"],
        created: 3,
        closed: 2,
        matched: 1,
      },
    },
    Date.parse("2030-01-31T01:00:00Z"),
  );
  assert.equal(stats.days.length, 2);
  assert.equal(stats.unique, 2);
  assert.equal(stats.hosts, 2);
  assert.equal(stats.repeat, 2);
  assert.equal(stats.days[0].matched, 1);
  assert.equal(stats.days[0].hosts, 2);
  assert.ok(!JSON.stringify(stats).includes("Tag"));
});
import assert from "node:assert/strict";
import { parsePlan, draft } from "../server/planner.js";
import { fresh, cast, project, plan } from "../server/rooms.js";
import { group, removeGroup, attach } from "../server/groups.js";
const code = "ABCDEF234567";
const scheduled = () =>
  fresh(
    plan.parse({
      title: "Friday dinner",
      target: 2,
      group: code,
      currency: "USD",
      choices: [
        { label: "Pizza", price: 12 },
        { label: "Tacos", price: 16 },
      ],
      times: ["2030-01-01T10:00:00.000Z", "2030-01-02T10:00:00.000Z"],
    }),
    "234567ABCDEF",
    "host",
  );
const ballot = { votes: [2, 2], cap: null, free: [true, true] };
test("Public request can specify a city, a second activity and a group", () => {
  assert.deepEqual(parsePlan("Dinner in Delhi for six friends, then a walk"), {
    city: "Delhi",
    people: 6,
    kind: "restaurant",
    second: "park",
  });
  assert.equal(parsePlan("Chai for 8").kind, "cafe");
  assert.equal(parsePlan("Chai for 8").people, 8);
  assert.equal(parsePlan("Chess in the park").city, "");
});
test("Planner respects an explicit cost ceiling", async () => {
  const d = await draft({
    prompt: "Movie night for 3 under $6",
    target: 5,
    city: "",
    currency: "USD",
  });
  assert.equal(d.target, 3);
  assert.ok(d.choices.length >= 2 && d.choices.every((x) => x.price < 6));
});
test("Only mutually agreed slots and eligible options can win", () => {
  const r = scheduled();
  assert.throws(() => cast(r, "x", { ...ballot, free: [] }));
  cast(r, "host", ballot);
  const guest = project(r, "guest");
  assert.equal(guest.group, undefined);
  assert.equal(guest.mine, null);
  assert.equal(guest.receipt, undefined);
  cast(r, "guest", { ...ballot, votes: [0, 1], free: [false, true] });
  assert.deepEqual(r.result, {
    winner: 1,
    backup: null,
    slot: 1,
    reason: "only",
  });
});
test("No shared time never suggests a winning plan", () => {
  const r = scheduled();
  cast(r, "host", { ...ballot, free: [true, false] });
  cast(r, "guest", { ...ballot, free: [false, true] });
  assert.equal(r.result?.reason, "time");
  assert.equal(r.result?.winner, null);
});
test("Group link allows reading but only its organizer can list or remove rounds", async () => {
  const created = await group(
    code,
    "organizer",
    { name: "The crew", target: 2 },
    true,
  );
  try {
    assert.ok(created.host);
    const r = scheduled();
    await assert.rejects(attach(r, "other"));
    await attach(r, "organizer");
    const guest = await group(code, "other");
    assert.equal(guest.host, false);
    assert.equal(guest.rooms.length, 1);
    await assert.rejects(removeGroup(code, "other"));
    await attach(r, "organizer", true);
    assert.equal((await group(code, "other")).rooms.length, 0);
  } finally {
    await removeGroup(code, "organizer");
  }
});
