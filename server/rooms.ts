import { z } from "zod";
import { randomInt } from "node:crypto";
import {
  decide,
  type Plan,
  type Ballot,
  type Result,
  type View,
} from "../src/decision.js";
import { digest } from "./store.js";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const price = z
  .number()
  .min(0)
  .max(10000000)
  .refine((v) => Math.abs(100 * v - Math.round(100 * v)) < 1e-6);
const place = z.object({
  name: z.string().trim().min(1).max(85),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  source: z.string().regex(/^(node|way|relation)\/[0-9]{1,15}$/),
  address: z.string().max(110).optional(),
  hours: z.string().max(160).optional(),
  cuisine: z.string().max(90).optional(),
  vegetarian: z.string().max(36).optional(),
  fee: z.string().max(55).optional(),
});
export const plan = z
  .object({
    title: z.string().trim().min(3).max(100),
    currency: z.enum([
      "USD",
      "INR",
      "GBP",
      "EUR",
      "SGD",
      "CAD",
      "AUD",
      "PHP",
      "IDR",
      "BRL",
      "JPY",
      "AED",
    ]),
    target: z.number().int().min(2).max(30),
    deadline: z.number().int().positive().optional(),
    times: z
      .array(z.iso.datetime())
      .max(8)
      .refine((t) => new Set(t).size === t.length)
      .optional(),
    group: z
      .string()
      .regex(/^[A-Z2-9]{12}$/)
      .optional(),
    choices: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(68),
          price,
          place: place.optional(),
          next: place.optional(),
          note: z.string().max(160).optional(),
          estimated: z.boolean().optional(),
        }),
      )
      .min(2)
      .max(10),
  })
  .refine(
    (p) =>
      new Set(p.choices.map((x) => x.label.toLowerCase())).size ===
      p.choices.length,
  );
export const ballot = z.object({
  votes: z.array(z.number().int().min(0).max(3)).min(2).max(10),
  cap: price.nullable(),
  free: z.array(z.boolean()).max(8).optional(),
  alternatives: z.array(z.boolean()).length(3).optional(),
});
export type Room = Plan & {
  code: string;
  owner: string;
  created: number;
  order: number[];
  entries: Record<
    string,
    { ballot: Ballot; receipt: string; anchored?: boolean }
  >;
  closed?: number;
  result?: Result;
  proof?: View["proof"];
  responses?: Record<string, NonNullable<View["reply"]>>;
  alternatives?: string[];
  proposal?: string;
};
export function stopped(r: Room) {
  return (
    !r.closed &&
    Date.now() >=
      Math.min(
        r.deadline ?? Infinity,
        ...(r.times || []).map((t) => Date.parse(t)),
      )
  );
}
export function respond(r: Room, id: string, data: unknown) {
  if (!r.entries[id] || r.result?.winner == null)
    throw new Problem(403, "Only voters in a matched room can RSVP.");
  const status = z.enum(["yes", "no", "maybe", "attended"]).parse(data);
  const t = r.result.slot == null ? undefined : r.times?.[r.result.slot];
  if (status === "attended" && (!t || Date.now() < Date.parse(t)))
    throw new Problem(409, "Check in once the outing starts.");
  (r.responses ??= {})[id] = status;
  return r;
}
export function fresh(p: Plan, code: string, owner: string): Room {
  const earliest = Math.min(...(p.times ?? []).map((t) => Date.parse(t)));
  if (
    earliest <= Date.now() ||
    (p.deadline != null &&
      (p.deadline <= Date.now() ||
        p.deadline > earliest ||
        p.deadline > Date.now() + 30 * 86400000))
  )
    throw new Problem(
      400,
      "Choose a future voting deadline within 30 days, before the first outing.",
    );
  const order = p.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const options = p.choices.map((x) => x.label.toLowerCase());
  const food = /lunch|meal|supper|pizza|dinner|food|taco/.test(
    p.title.toLowerCase() + " " + options.join(" "),
  );
  const alternatives = [
    ...(food
      ? ["Bring a dish to share", "Picnic with food from home"]
      : ["A neighborhood photo walk", "A virtual games hour"]),
    "Playlist swap",
    "Coffee from home",
    "Meet at a local park",
    "Movie swap at home",
    "Short video call",
    "Bring a board game",
    "Book swap",
    "Sunset walk",
    "Drawing together",
    "A group stretch",
    "Online trivia",
    "Storytelling circle",
  ]
    .filter((x) => !options.includes(x.toLowerCase()))
    .slice(0, 3);
  return {
    ...p,
    code,
    owner,
    order,
    alternatives,
    created: Date.now(),
    entries: {},
  };
}
export function cast(r: Room, id: string, b: Ballot) {
  if (stopped(r))
    throw new Problem(409, "Voting ended. Refresh for next steps.");
  if (r.closed)
    throw new Problem(
      409,
      "The group already reached a decision. Refresh to see it.",
    );
  if ((b.free?.length ?? 0) !== (r.times?.length ?? 0))
    throw new Problem(400, "Check all proposed time slots.");
  if (b.votes.length !== r.choices.length)
    throw new Problem(400, "Rate every option.");
  const receipt = digest(JSON.stringify([r.code, id, b])).slice(0, 32);
  r.entries[id] = { ballot: b, receipt };
  if (Object.keys(r.entries).length === r.target) {
    r.result = decide(
      r.choices,
      Object.values(r.entries).map((x) => x.ballot),
      r.order,
      r.times?.length,
    );
    r.closed = Date.now();
    if (r.result.reason === "none" && r.alternatives) {
      const entries = Object.values(r.entries);
      r.proposal = r.alternatives.find((_, i) =>
        entries.every((e) => e.ballot.alternatives?.[i]),
      );
    }
  }
  return r;
}
export function project(r: Room, id: string): View {
  const { title, choices, code, target, currency, created, closed, result } = r;
  const replies = { yes: 0, no: 0, maybe: 0, attended: 0 };
  for (const status of Object.values(r.responses ?? {})) replies[status]++;
  return {
    deadline: r.deadline,
    expired: stopped(r),
    reply: r.responses?.[id],
    replies: result?.winner != null ? replies : undefined,
    title,
    choices,
    code,
    target,
    currency,
    created,
    closed,
    result,
    host: r.owner === id,
    alternatives: r.alternatives,
    proposal: r.proposal,
    times: r.times,
    group: r.owner === id ? r.group : undefined,
    proof: r.proof,
    count: Object.keys(r.entries).length,
    mine: r.entries[id]?.ballot ?? null,
    anchored: r.entries[id]?.anchored,
    receipt: r.entries[id]?.receipt,
  };
}
