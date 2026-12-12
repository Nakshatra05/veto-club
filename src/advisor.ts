import type { Option, Place, Plan } from "./decision";
import { predict, type Example } from "./learner";
export const key = "club.representative";
export const blank = {
  currency: "INR",
  budget: "",
  avoid: "",
  likes: "",
  after: "",
  before: "",
  radius: "",
  diet: "",
};
export type Profile = typeof blank;
export function saved(): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) || "null");
    return p ? { ...blank, ...p } : null;
  } catch {
    return null;
  }
}
export function distance(a: { lat: number; lon: number }, b: Place) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) *
              Math.cos(b.lat * r) *
              Math.sin(((a.lon - b.lon) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export const contains = (s: string, keywords: string) =>
  keywords
    .toLowerCase()
    .split(",")
    .some((k) => k.trim() && s.toLowerCase().includes(k.trim()));
export const describe = (o: Option) =>
  [o.label, o.place?.cuisine, o.next?.name, o.note].filter(Boolean).join(" ");
export function advise(
  p: Profile,
  plan: Plan,
  examples: Example[],
  origin?: { lat: number; lon: number },
) {
  const limit = p.currency === plan.currency ? p.budget : "";
  const suggestions = plan.choices.map((o) => {
    const text = describe(o);
    const blocked = limit !== "" && o.price > Number(limit);
    const far =
      p.radius && origin && o.place
        ? distance(origin, o.place) > Number(p.radius)
        : false;
    const avoid = contains(text, p.avoid);
    const reason = blocked
      ? "Above budget"
      : avoid
        ? "Excluded keyword"
        : far
          ? "Outside radius"
          : "";
    const preferred = contains(text, p.likes);
    const predicted = predict(o.label, examples);
    return {
      reason,
      rating: reason ? 0 : preferred ? 3 : (predicted ?? -1),
      hint:
        reason ||
        (preferred
          ? "Matches your interests"
          : predicted
            ? "Past ratings"
            : "Needs your input"),
    };
  });
  const free = (plan.times || []).map((t) => {
    const d = new Date(t),
      hm =
        String(d.getHours()).padStart(2, "0") +
        ":" +
        String(d.getMinutes()).padStart(2, "0");
    return (
      !!(p.after || p.before) &&
      (p.after && p.before && p.after > p.before
        ? hm >= p.after || hm <= p.before
        : (!p.after || hm >= p.after) && (!p.before || hm <= p.before))
    );
  });
  return { suggestions, limit, free };
}
