import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, cast, project, respond } from "../server/rooms.js";
import { advise, blank } from "../src/advisor.js";
import { draft } from "../server/planner.js";
import { extract } from "../server/photos.js";
const plan = {
  title: "Dinner",
  choices: [
    { label: "Pizza", price: 14 },
    { label: "Rooftop", price: 48 },
  ],
  target: 2,
  currency: "USD",
};
const votes = { votes: [2, 3], cap: null };
test("Private representative keeps currencies separate and never guesses an unknown rating", () => {
  const p = { ...blank, currency: "USD", budget: "20", likes: "pizza" };
  const a = advise(p, plan, []);
  assert.deepEqual(
    a.suggestions.map((x) => x.rating),
    [3, 0],
  );
  assert.equal(
    advise({ ...p, currency: "INR" }, plan, []).suggestions[1].rating,
    -1,
  );
});
test("Distance and overnight hours are computed locally", () => {
  const p = { ...blank, radius: "1", after: "19:00", before: "03:00" };
  const a = advise(
    p,
    {
      ...plan,
      times: [21, 2, 8].map((h) => new Date(2031, 0, 1, h).toISOString()),
      choices: [
        {
          label: "Park",
          price: 0,
          place: { name: "Park", source: "node/1", lat: 0, lon: 1 },
        },
      ],
    },
    [],
    { lat: 0, lon: 0 },
  );
  assert.equal(a.suggestions[0].rating, 0);
  assert.deepEqual(a.free, [true, true, false]);
});
test("An expired room will not take a vote, even with an older browser", () => {
  const r = fresh(plan, "code", "a");
  r.deadline = Date.now() - 10;
  assert.throws(() => cast(r, "a", votes));
  assert.equal(project(r, "a").expired, true);
  assert.equal(project(r, "a").result, undefined);
  assert.throws(() =>
    fresh(
      {
        ...plan,
        deadline: Date.now() + 4 * 86400000,
        times: [new Date(Date.now() + 86400000).toISOString()],
      },
      "code",
      "a",
    ),
  );
});
test("RSVP changes replace previous ones and are visible only as totals to others", () => {
  const r = fresh(plan, "code", "a");
  cast(r, "a", votes);
  assert.throws(() => respond(r, "a", "yes"));
  cast(r, "b", votes);
  assert.throws(() => respond(r, "c", "yes"));
  respond(r, "a", "yes");
  respond(r, "a", "maybe");
  assert.equal(project(r, "a").reply, "maybe");
  assert.equal(project(r, "b").reply, undefined);
  assert.deepEqual(project(r, "b").replies, {
    yes: 0,
    maybe: 1,
    no: 0,
    attended: 0,
  });
  assert.throws(() => respond(r, "a", "attended"));
});
test("Check-in requires an outing that has started", () => {
  const r = fresh(
    { ...plan, times: [new Date(Date.now() + 86400000).toISOString()] },
    "code",
    "a",
  );
  for (const id of ["a", "b"]) cast(r, id, { ...votes, free: [true] });
  assert.throws(() => respond(r, "a", "attended"));
  r.times = [new Date(Date.now() - 100).toISOString()];
  respond(r, "a", "attended");
  assert.equal(project(r, "b").replies?.attended, 1);
});
test("A mutual fallback needs explicit consent and preserves original vetoes", () => {
  for (const consent of [false, true]) {
    const r = fresh(plan, "code", "a");
    cast(r, "a", {
      ...votes,
      votes: [0, 3],
      alternatives: [true, true, false],
    });
    cast(r, "b", {
      ...votes,
      votes: [3, 0],
      alternatives: [false, consent, true],
    });
    assert.equal(r.result?.winner, null);
    assert.equal(r.proposal, consent ? r.alternatives?.[1] : undefined);
  }
});
test("Refinements preserve revised group size and recognize a new one", async () => {
  const data = {
    city: "",
    target: 8,
    currency: "USD",
    prompt: "Make it cheaper, dinner for six friends",
    refinement: "Make it cheaper",
  };
  assert.equal((await draft(data)).target, 8);
  assert.equal(
    (await draft({ ...data, refinement: "For 3 friends" })).target,
    3,
  );
});
test("Photo lookup filters untrusted hosts and keeps attribution", () => {
  const page = (host: string) => ({
    pageid: 1,
    title: "File:Park.jpg",
    imageinfo: [
      {
        thumburl: "https://" + host + "/wikipedia/commons/park.jpg",
        extmetadata: {
          Artist: { value: "<span>Artist</span>" },
          LicenseShortName: { value: "CC BY-SA 4.0" },
        },
      },
    ],
  });
  const found = extract({
    query: {
      pages: { 1: page("example.com"), 2: page("thumb.wikimedia.org") },
    },
  });
  assert.equal(found.length, 1);
  assert.equal(found[0].author, "Artist");
});
