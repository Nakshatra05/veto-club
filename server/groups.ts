import { z } from "zod";
import { change, read, digest } from "./store.js";
import { Problem, type Room } from "./rooms.js";
import type { Group } from "../src/decision.js";
type Doc = Omit<Group, "host"> & { owner: string };
export const ownerTag = (code: string, token: string) =>
  digest("circle:" + code + ":" + token);
export async function group(
  code: string,
  token: string,
  data?: unknown,
  create = false,
): Promise<Group> {
  const path = "group-" + code;
  const owner = ownerTag(code, token);
  const g = create
    ? await change<Doc>(path, (old) => {
        if (old) throw new Problem(409, "Try again with a new group.");
        const fields = z
          .object({
            name: z.string().trim().min(2).max(54),
            target: z.number().int().min(2).max(30),
          })
          .parse(data);
        return { ...fields, owner, code, rooms: [] };
      })
    : (await read<Doc>(path))?.data;
  if (!g) throw new Problem(404, "This group is no longer available.");
  return {
    code,
    name: g.name,
    target: g.target,
    host: g.owner === owner,
    rooms: g.rooms.filter((x) => x.created > Date.now() - 30 * 86400000),
  };
}
export async function attach(r: Room, token: string, remove = false) {
  if (!r.group) return;
  const owner = ownerTag(r.group, token);
  await change<Doc>("group-" + r.group, (g) => {
    if (!g || g.owner !== owner)
      throw new Problem(403, "Only the organizer can post a round.");
    const rooms = g.rooms.filter(
      (x) => x.code !== r.code && x.created > Date.now() - 30 * 86400000,
    );
    if (!remove)
      rooms.unshift({ code: r.code, title: r.title, created: r.created });
    return { ...g, rooms: rooms.slice(0, 40) };
  });
}
export async function removeGroup(code: string, token: string) {
  await change<Doc | null>("group-" + code, (g) => {
    if (!g || g.owner !== ownerTag(code, token))
      throw new Problem(403, "Only the organizer can remove a group.");
    return null;
  });
  return { deleted: true };
}
