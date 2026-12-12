import { useState, useEffect } from "react";
import { Bot, ShieldCheck, Trash2, Sparkles, ArrowRight } from "lucide-react";
import { advise, blank, key, saved, type Profile } from "./advisor";
import { history } from "./learner";
import type { View } from "./decision";
export function Agent() {
  const [p, set] = useState<Profile>(
    () =>
      saved() || {
        ...blank,
        currency: /Kolkata|Calcutta/.test(
          Intl.DateTimeFormat().resolvedOptions().timeZone,
        )
          ? "INR"
          : "USD",
      },
  );
  const [status, note] = useState("");
  const input = (
    field: keyof Profile,
    label: string,
    placeholder: string,
    type = "text",
  ) => (
    <label>
      {label}
      <input
        value={p[field]}
        type={type}
        maxLength={150}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? ".01" : undefined}
        placeholder={placeholder}
        onChange={(e) => {
          note("");
          set({ ...p, [field]: e.target.value });
        }}
      />
    </label>
  );
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        localStorage.setItem(key, JSON.stringify(p));
        note("Saved on this device. Open a ballot to use your preferences.");
      }}
    >
      <div className="agentHello">
        <div>
          <div className="tag">
            <Bot /> My representative
          </div>
          <h2>What works for you?</h2>
        </div>
        <img src="/buddy.svg" alt="" />
      </div>
      <p>
        Set your defaults once. Your representative can draft ratings and
        availability for you. You review every ballot.
      </p>
      <div className="fields">
        {input("budget", "Max per person", "No limit", "number")}
        <label>
          Currency
          <select
            value={p.currency}
            onChange={(e) =>
              set({ ...p, currency: e.target.value, budget: "" })
            }
          >
            {"USD INR GBP EUR SGD CAD AUD PHP IDR BRL JPY AED"
              .split(" ")
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
        </label>
      </div>
      {input("likes", "Things I love", "e.g. parks, pizza, jazz")}
      {input("avoid", "Veto these words", "e.g. bowling, rooftop")}
      {input(
        "diet",
        "Dietary needs to double-check",
        "e.g. vegetarian, no dairy",
      )}
      <p className="tiny">
        Separate phrases with commas. Keyword exclusions use plan names and
        notes. Dietary needs appear as a private reminder. Always verify
        ingredients with the venue.
      </p>
      <div className="fields">
        {input("after", "Free from", "", "time")}
        {input("before", "Until", "", "time")}
      </div>
      {input("radius", "Maximum distance in km", "No limit", "number")}
      <p className="tiny">
        Distance uses a one-time location check on your device for mapped first
        stops only. Hours use your local time.
      </p>
      <div className="notice tiny">
        <ShieldCheck />
        Saved in this browser’s local storage, accessible to anyone using this
        profile. No background voting.
      </div>
      <button className="btn">
        Save preferences <ArrowRight />
      </button>
      {status && <p role="status">{status}</p>}
      <a className="textlink" href="/rooms">
        My rooms <ArrowRight size={16} />
      </a>
      <button
        type="button"
        className="icon danger"
        onClick={() => {
          localStorage.removeItem(key);
          set(blank);
          note("Preferences erased. Learned ratings are managed in My rooms.");
        }}
      >
        <Trash2 size={17} /> Erase preferences
      </button>
    </form>
  );
}
export function Suggest({
  r,
  apply,
}: {
  r: View;
  apply: (v: ReturnType<typeof advise>, p: Profile) => void;
}) {
  const [p, refresh] = useState(saved),
    [msg, note] = useState(""),
    [busy, set] = useState(false);
  useEffect(() => {
    const sync = () => refresh(saved());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  if (!p)
    return (
      <a className="textlink tiny" href="/agent" target="_blank">
        <Bot size={17} /> Set up a private representative ↗
      </a>
    );
  async function run(p: Profile) {
    set(true);
    let origin: undefined | { lat: number; lon: number };
    let warning = "";
    if (p.radius && r.choices.some((o) => o.place)) {
      try {
        const pos = await new Promise<GeolocationPosition>((yes, no) =>
          navigator.geolocation.getCurrentPosition(yes, no, { timeout: 8000 }),
        );
        origin = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      } catch {
        warning = " Location unavailable. Check travel distance manually.";
      }
    }
    const advice = advise(p, r, history(), origin);
    apply(advice, p);
    const n = advice.suggestions.filter((a) => a.rating >= 0).length;
    note(
      n +
        " of " +
        r.choices.length +
        " ratings drafted. Review all ratings and times." +
        warning +
        (p.budget && p.currency !== r.currency
          ? " Currency differs. Set your limit manually."
          : "") +
        (p.radius && r.choices.some((c) => !c.place)
          ? " Unmapped stops need a distance check."
          : ""),
    );
    set(false);
  }
  return (
    <div className="privateAgent stack">
      <b>
        <Bot /> My representative
      </b>
      {p.diet && <span>Check with the venue · {p.diet}</span>}
      <p className="tiny">
        Replaces your draft with local matches and suggested times.{" "}
        {p.radius ? "Uses your location for mapped places." : ""}
      </p>
      <button
        disabled={busy}
        type="button"
        className="btn small paper"
        onClick={() => run(p)}
      >
        <Sparkles size={17} />
        {busy ? "Checking…" : "Draft my ballot"}
      </button>
      {msg && (
        <p role="status" className="tiny">
          {msg}
        </p>
      )}
    </div>
  );
}
