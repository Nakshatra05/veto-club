// A small, on-device k-nearest-neighbor classifier over word and character features.
// Suggestions are deliberately conservative. A hard veto is always manual.
export type Example = { label: string; rating: number };
function features(label: string) {
  const words =
    label
      .toLowerCase()
      .normalize("NFKC")
      .match(/[\p{L}\p{N}]+/gu) || [];
  const f = new Set<string>();
  for (const w of words) {
    f.add(w + "!");
    for (let i = 0; i <= w.length - 3; i++) f.add(w.slice(i, i + 3));
  }
  return f;
}
export function predict(label: string, examples: Example[]) {
  const f = features(label);
  const near = examples
    .map(({ label, rating }) => {
      const g = features(label),
        common = Array.from(g).filter((x) => f.has(x)).length;
      return { rating, weight: common / Math.sqrt(f.size * g.size) };
    })
    .filter((x) => x.weight >= 0.48)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);
  if (!near.length) return null;
  const scores = [0, 0, 0, 0];
  for (const n of near) scores[n.rating] += n.weight ** 2;
  const best = Math.max(...scores);
  if (best < scores.reduce((s, x) => s + x) * 0.65 || scores[0] === best)
    return null;
  return scores.indexOf(best);
}
export function history(): Example[] {
  return JSON.parse(localStorage.getItem("club.examples") || "[]");
}
