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
    choices: z
      .array(z.object({ label: z.string().trim().min(1).max(68), price }))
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
};
export function fresh(p: Plan, code: string, owner: string): Room {
  const order = p.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...p, code, owner, order, created: Date.now(), entries: {} };
}
export function cast(r: Room, id: string, b: Ballot) {
  if (r.closed)
    throw new Problem(
      409,
      "The group already reached a decision. Refresh to see it.",
    );
  if (b.votes.length !== r.choices.length)
    throw new Problem(400, "Rate every option.");
  const receipt = digest(JSON.stringify([r.code, id, b])).slice(0, 32);
  r.entries[id] = { ballot: b, receipt };
  if (Object.keys(r.entries).length === r.target) {
    r.result = decide(
      r.choices,
      Object.values(r.entries).map((x) => x.ballot),
      r.order,
    );
    r.closed = Date.now();
  }
  return r;
}
export function project(r: Room, id: string): View {
  const { title, choices, code, target, currency, created, closed, result } = r;
  return {
    title,
    choices,
    code,
    target,
    currency,
    created,
    closed,
    result,
    host: r.owner === id,
    count: Object.keys(r.entries).length,
    mine: r.entries[id]?.ballot ?? null,
    anchored: r.entries[id]?.anchored,
    receipt: r.entries[id]?.receipt,
  };
}
