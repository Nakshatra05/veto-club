import type { Stats } from "../src/decision.js";
type Counts = {
  devices: string[];
  created: number;
  ballots: number;
  closed: number;
  hosts?: string[];
  matched?: number;
};
export type Totals = Record<string, Counts>;
export const cutoff = (now: number) =>
  Date.parse(new Date(now).toISOString().slice(0, 10)) - 29 * 86400000;
export function summarize(stats: Totals, now = Date.now()): Stats {
  const all = Object.entries(stats)
    .filter(([date]) => Date.parse(date) >= cutoff(now))
    .sort(([a], [b]) => b.localeCompare(a));
  const frequencies = new Map<string, number>();
  for (const [, d] of all)
    for (const tag of d.hosts || [])
      frequencies.set(tag, (frequencies.get(tag) || 0) + 1);
  return {
    hosts: frequencies.size,
    repeat: [...frequencies.values()].filter((n) => n >= 2).length,
    unique: new Set(all.flatMap(([, d]) => d.devices)).size,
    days: all.map(([day, d]) => ({
      day,
      created: d.created,
      ballots: d.ballots,
      closed: d.closed,
      devices: d.devices.length,
      hosts: new Set(d.hosts).size,
      matched: d.matched || 0,
    })),
  };
}
