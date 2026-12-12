import { type View } from "./decision";
const key = "club.device";
const historyKey = "club.rooms";
export function device() {
  let token = localStorage.getItem(key);
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(key, token);
  }
  return token;
}
export function recent(): {
  code: string;
  title: string;
  created: number;
  host: boolean;
}[] {
  try {
    return JSON.parse(localStorage.getItem(historyKey) || "[]").filter(
      (r: View) => r.created > Date.now() - 30 * 86400000,
    );
  } catch {
    return [];
  }
}
export function forget(code: string) {
  localStorage.setItem(
    historyKey,
    JSON.stringify(recent().filter((x) => x.code !== code)),
  );
}
export async function api<T = View>(
  action: string,
  code?: string,
  data?: unknown,
): Promise<T> {
  const r = await fetch("/api/club", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      code,
      data,
      token: action === "activity" ? undefined : device(),
    }),
    signal: AbortSignal.timeout(63000),
  });
  const out = await r
    .json()
    .catch(() => ({ error: "The service is unavailable. Please retry." }));
  if (!r.ok || out.error) throw Error(out.error || "Please try again.");
  if (out.did) localStorage.setItem("club.did", out.did);
  if (out.code && out.choices) {
    const { code, title, created, host } = out;
    const last = recent();
    if (last[0]?.code !== code)
      localStorage.setItem(
        historyKey,
        JSON.stringify(
          [
            { code, title, created, host },
            ...last.filter((x) => x.code !== code),
          ].slice(0, 50),
        ),
      );
  }
  return out;
}
export function go(code: string) {
  location.assign("/room/" + code);
}
export function err(e: unknown) {
  return e instanceof Error ? e.message : "Please try again.";
}
