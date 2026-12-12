export type Option = { label: string; price: number };
export type Plan = {
  title: string;
  choices: Option[];
  target: number;
  currency: string;
};
export type Ballot = { votes: number[]; cap: number | null };
export type Result = {
  winner: number | null;
  backup: number | null;
  reason: "none" | "only" | "floor" | "support" | "price" | "draw";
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
};
export type Day = {
  day: string;
  created: number;
  ballots: number;
  closed: number;
  devices: number;
};
export type Stats = { days: Day[]; unique: number };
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
): Result {
  if (!ballots.length) throw Error("Empty group");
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
