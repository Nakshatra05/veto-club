export type Place = {
  name: string;
  lat: number;
  lon: number;
  source: string;
  address?: string;
  hours?: string;
  cuisine?: string;
  vegetarian?: string;
  fee?: string;
};
export type Reply = "yes" | "maybe" | "no" | "attended";
export type Option = {
  label: string;
  price: number;
  place?: Place;
  next?: Place;
  note?: string;
  estimated?: boolean;
};
export type Plan = {
  title: string;
  choices: Option[];
  target: number;
  currency: string;
  times?: string[];
  group?: string;
  deadline?: number;
};
export type Ballot = {
  votes: number[];
  cap: number | null;
  free?: boolean[];
  alternatives?: boolean[];
};
export type Certificate = { payload: string; signature: string; key: string };
export type Result = {
  winner: number | null;
  backup: number | null;
  reason: "none" | "only" | "floor" | "support" | "price" | "draw" | "time";
  slot?: number | null;
};
export type View = Plan & {
  code: string;
  host: boolean;
  count: number;
  created: number;
  closed?: number;
  result?: Result;
  mine: Ballot | null;
  anchored?: boolean;
  receipt?: string;
  did?: string;
  proof?: Certificate;
  expired?: boolean;
  replies?: Record<Reply, number>;
  reply?: Reply;
  alternatives?: string[];
  proposal?: string;
};
export type Group = {
  code: string;
  name: string;
  target: number;
  host: boolean;
  rooms: { code: string; title: string; created: number }[];
};
export type Draft = Plan & {
  source: string;
  city?: string;
  found: number;
  area?: string;
};
export type Day = {
  day: string;
  created: number;
  ballots: number;
  closed: number;
  devices: number;
  hosts: number;
  matched: number;
};
export type Stats = {
  days: Day[];
  unique: number;
  hosts: number;
  repeat: number;
};
export const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(n);

// Maximize the least satisfied person's rating, then total support.
// The random ordering is committed at room creation, independent of votes.
export function decide(
  choices: Option[],
  ballots: Ballot[],
  order: number[],
  times = 0,
): Result {
  if (!ballots.length) throw Error("Empty group");
  const slot = Array.from({ length: times }, (_, i) => i).find((i) =>
    ballots.every((b) => b.free?.[i]),
  );
  if (times && slot === undefined)
    return { winner: null, backup: null, reason: "time", slot: null };
  const ranked = choices
    .map(({ price }, i) => {
      const scores = ballots.map((b) =>
        b.cap !== null && price > b.cap ? 0 : b.votes[i],
      );
      return {
        i,
        price,
        floor: Math.min(...scores),
        support: scores.reduce((a, b) => a + b, 0),
      };
    })
    .filter((x) => x.floor > 0)
    .sort(
      (a, b) =>
        b.floor - a.floor ||
        b.support - a.support ||
        a.price - b.price ||
        order.indexOf(a.i) - order.indexOf(b.i),
    );
  const [a, b] = ranked;
  return {
    winner: a?.i ?? null,
    ...(times ? { slot } : {}),
    backup: b?.i ?? null,
    reason: !a
      ? "none"
      : !b
        ? "only"
        : a.floor !== b.floor
          ? "floor"
          : a.support !== b.support
            ? "support"
            : a.price !== b.price
              ? "price"
              : "draw",
  };
}
