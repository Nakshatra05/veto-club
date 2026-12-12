import { configure } from "../server/mediator.js";
import { nearby } from "../server/photos.js";
import { summarize, cutoff, type Totals } from "../server/activity.js";
import { certify, publicKey } from "../server/proof.js";
import { draft } from "../server/planner.js";
import { group, attach, removeGroup } from "../server/groups.js";
import { commit, prepare, usage } from "../server/ledger.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { read, change, digest } from "../server/store.js";
import { identify } from "../server/identity.js";
import {
  Problem,
  fresh,
  project,
  cast,
  respond,
  ballot,
  plan,
  type Room,
} from "../server/rooms.js";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () =>
  Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
const metrics = "activity-v1";
async function record(
  did: string,
  kind: "created" | "ballots",
  closed = false,
  matched = false,
) {
  const date = new Date().toISOString().slice(0, 10);
  await change<Totals>(metrics, (current) => {
    const all = current || {};
    const d = (all[date] ??= {
      devices: [],
      created: 0,
      ballots: 0,
      closed: 0,
    });
    d[kind]++;
    if (closed) d.closed++;
    const tag = digest("stats:" + did).slice(0, 24);
    if (!d.devices.includes(tag)) d.devices.push(tag);
    if (kind === "created") (d.hosts ??= []).push(tag);
    if (matched) d.matched = (d.matched ?? 0) + 1;
    for (const day of Object.keys(all))
      if (Date.parse(day) < cutoff(Date.now())) delete all[day];
    return all;
  }).catch(() => console.error("Counting activity failed"));
}
async function body(req: IncomingMessage & { body?: unknown }) {
  if (req.body !== undefined) return req.body;
  let s = "";
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 16384) throw new Problem(413, "Request too large.");
  }
  try {
    return JSON.parse(s);
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
}
const buckets = new Map<string, number[]>();
function limit(ip: string, writes: boolean) {
  const key = ip + String(writes),
    now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < 60000);
  if (hits.length >= (writes ? 20 : 100))
    throw new Problem(429, "Please slow down and try again in one minute.");
  if (buckets.size > 8000) buckets.clear();
  buckets.set(key, [...hits, now]);
}
const input = z.object({
  action: z.enum([
    "activity",
    "verify",
    "create",
    "view",
    "vote",
    "delete",
    "draft",
    "makeGroup",
    "group",
    "removeGroup",
    "publicKey",
    "respond",
    "overview",
    "photos",
  ]),
  code: z
    .string()
    .regex(/^[A-Z2-9]{12}$/)
    .optional(),
  token: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
  data: z.unknown().optional(),
});
function exists(r: Room | null): Room {
  if (!r || Date.now() - r.created > 30 * 86400000)
    throw new Problem(
      404,
      "Room not found. Check the code. Rooms expire after 30 days.",
    );
  return r;
}
async function processRequest(req: IncomingMessage) {
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    throw new Problem(405, "Use JSON POST.");
  if (Number(req.headers["content-length"]) > 16384)
    throw new Problem(413, "Request too large.");
  if (req.headers["sec-fetch-site"] === "cross-site")
    throw new Problem(403, "Open Veto Club directly.");
  if (
    process.env.PROVISION_TOKEN &&
    req.headers.authorization === "Bearer " + process.env.PROVISION_TOKEN
  )
    return req.headers["x-club-operation"] === "mediator"
      ? configure()
      : req.headers["x-club-operation"] === "usage"
        ? usage()
        : prepare();
  const { action, token, code, data } = input.parse(await body(req));
  limit(
    String(req.headers["x-forwarded-for"] || req.socket.remoteAddress),
    !["activity", "view", "group", "publicKey"].includes(action),
  );
  if (action === "activity") {
    const stats = (await read<Totals>(metrics))?.data || {};
    return summarize(stats);
  }
  if (!token) throw new Problem(401, "Device token required.");
  if (action === "publicKey") return { key: publicKey() };
  if (action === "draft") return draft(data);
  if (action === "photos") return nearby(data);
  if (action === "overview") {
    const codes = z
      .array(z.string().regex(/^[A-Z2-9]{12}$/))
      .max(10)
      .parse(data);
    return {
      rooms: await Promise.all(
        [...new Set(codes)].map(async (c) => {
          try {
            const r = exists((await read<Room>("room-" + c))?.data ?? null);
            const v = project(r, digest("room:" + c + ":" + token));
            return {
              code: c,
              title: v.title,
              host: v.host,
              count: v.count,
              target: v.target,
              voted: !!v.mine,
              expired: v.expired,
              closed: v.closed,
              deadline: v.deadline,
              winner:
                v.result?.winner != null
                  ? v.choices[v.result.winner].label
                  : undefined,
              time:
                v.result?.slot != null ? v.times?.[v.result.slot] : undefined,
              reply: v.reply,
            };
          } catch {
            return { code: c, unavailable: true };
          }
        }),
      ),
    };
  }
  if (action === "makeGroup") return group(makeCode(), token, data, true);
  if (action === "group" && code) return group(code, token);
  if (action === "removeGroup" && code) return removeGroup(code, token);
  const room = action === "create" ? makeCode() : code;
  if (!room) throw new Problem(400, "Check the room code.");
  const path = "room-" + room,
    id = digest("room:" + room + ":" + token);
  if (action === "view")
    return project(exists((await read<Room>(path))?.data ?? null), id);
  if (action === "respond")
    return project(
      await change<Room>(path, (current) => respond(exists(current), id, data)),
      id,
    );
  if (action === "verify") {
    const own = exists((await read<Room>(path))?.data ?? null).entries[id];
    if (!own?.anchored)
      throw new Problem(404, "No network receipt on this device.");
    const signature = digest(JSON.stringify([room, id, own.ballot])).slice(
      0,
      32,
    );
    return {
      verified: signature === own.receipt && (await commit(signature, false)),
    };
  }
  if (action === "delete") {
    const deleting = exists((await read<Room>(path))?.data ?? null);
    await change<Room | null>(path, (last) => {
      if (exists(last).owner !== id)
        throw new Problem(403, "Only the host can delete this room.");
      return null;
    });
    if (deleting.group)
      await attach(deleting, token, true).catch(() =>
        console.warn("Group was not updated"),
      );
    return { deleted: true };
  }
  const p = action === "create" ? plan.parse(data) : null;
  if (p?.group && !(await group(p.group, token)).host)
    throw new Problem(403, "Only the organizer can add a round.");
  if (!p && action !== "vote") throw new Problem(400, "Unknown action.");
  const b = action === "vote" ? ballot.parse(data) : null;
  if (process.env.VERCEL && !process.env.T3N_API_KEY)
    throw new Problem(
      503,
      "Terminal 3 receipts are unavailable. Try again later.",
    );
  const before = b ? exists((await read<Room>(path))?.data ?? null) : null;
  const did = await identify(token).catch((e) => {
    console.error("Terminal 3 authentication failed", e.name);
    throw new Problem(
      503,
      "Terminal 3 could not verify this device. Your changes were not saved. Try again shortly.",
    );
  });
  // Bind each seat to a live T3 session. Only the final contract call receives scores.
  const didTag = digest("seat:" + room + ":" + did);
  let anchored = false;
  if (b && before) {
    const check = cast(before, id, b);
    if (process.env.T3N_API_KEY) {
      anchored = await commit(check.entries[id].receipt, true);
      if (!anchored)
        throw new Problem(
          503,
          "Receipt verification failed. Please try again.",
        );
    }
  }
  let first = false;
  const updated = await change<Room & { seats?: Record<string, string> }>(
    path,
    async (last) => {
      if (p) {
        if (last)
          throw new Problem(409, "Code collision. Please create again.");
        return fresh(p, room, id);
      }
      const r = exists(last) as Room & { seats?: Record<string, string> };
      r.seats ??= {};
      if (r.seats[didTag] && r.seats[didTag] !== id)
        throw new Problem(409, "This identity has already voted.");
      r.seats[didTag] = id;
      first = !r.entries[id];
      cast(r, id, b!);
      r.entries[id].anchored = anchored;
      if (r.closed) await certify(r);
      return r;
    },
  );
  if (
    (p || first) &&
    !(
      process.env.PROVISION_TOKEN &&
      req.headers["x-qa"] === process.env.PROVISION_TOKEN
    )
  )
    await record(
      did,
      p ? "created" : "ballots",
      !!updated.closed,
      updated.result?.winner != null,
    );
  if (p?.group)
    await attach(updated, token).catch(() =>
      console.error("Group link failed"),
    );
  return { ...project(updated, id), did };
}
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  try {
    res.end(JSON.stringify(await processRequest(req)));
  } catch (e) {
    const issue =
      e instanceof Problem
        ? e
        : e instanceof z.ZodError
          ? new Problem(
              400,
              "Check the details. Use distinct options, valid prices and a 12-character room code.",
            )
          : new Problem(
              503,
              "Unable to save or load this right now. Please retry.",
            );
    if (issue !== e && !(e instanceof z.ZodError))
      console.error(
        "Club unavailable",
        e instanceof Error
          ? [
              e.name,
              e.constructor.name,
              e.stack
                ?.split("\n")
                .slice(1, 3)
                .join(" ")
                .replace(/[a-zA-Z0-9_-]{20,}/g, "…"),
            ]
          : "unknown",
      );
    res.statusCode = issue.status;
    res.end(JSON.stringify({ error: issue.message }));
  }
}
