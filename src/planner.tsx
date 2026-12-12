import { useState } from "react";
import {
  CalendarDays,
  MapPin,
  ArrowUpRight,
  Plus,
  X,
  Utensils,
  Clapperboard,
  Trees,
  Gamepad2,
  Brain,
  Sparkles,
  CheckCircle2,
  Coffee,
} from "lucide-react";
import { api, err } from "./client";
import type { Draft, Option, Plan, Place } from "./decision";
export const starters = [
  {
    icon: Utensils,
    name: "Dinner",
    text: "Dinner for four friends on Friday at 7pm, then a walk",
  },
  {
    icon: Coffee,
    name: "Brunch",
    text: "A casual Sunday brunch for six friends at 11am",
  },
  {
    icon: Clapperboard,
    name: "Movies",
    text: "Movie night and dinner for five people on Saturday at 6pm",
  },
  {
    icon: Trees,
    name: "Outdoors",
    text: "A low-cost picnic for four friends this Sunday at noon",
  },
  {
    icon: Gamepad2,
    name: "Games",
    text: "Board games for six people next Friday at 7pm",
  },
];
export function maps(p: Place, next?: Place) {
  return next
    ? "https://www.google.com/maps/dir/?api=1&origin=" +
        p.lat +
        "," +
        p.lon +
        "&destination=" +
        next.lat +
        "," +
        next.lon
    : "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lon;
}
export function Venue({ o }: { o: Option }) {
  return (
    <div className="venue">
      {o.note && <p className="tiny">{o.note}</p>}
      {o.place && (
        <div className="maplinks">
          <a href={maps(o.place, o.next)} target="_blank" rel="noreferrer">
            <MapPin size={14} /> {o.next ? "Directions" : "Map"} ↗
          </a>
          <a
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(
                o.place.name + " " + o.place.lat + "," + o.place.lon,
              )
            }
            target="_blank"
            rel="noreferrer"
          >
            Check reviews ↗
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://www.openstreetmap.org/" + o.place.source}
          >
            © OpenStreetMap
          </a>
        </div>
      )}
    </div>
  );
}
export const local = (date: Date) =>
  new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export function Slots({
  times,
  set,
}: {
  times: string[];
  set: (t: string[]) => void;
}) {
  return (
    <div className="slots">
      <div className="row">
        <b>
          <CalendarDays size={19} /> Find a time
        </b>
        {times.length < 8 && (
          <button
            type="button"
            className="icon"
            onClick={() => set([...times, ""])}
          >
            <Plus size={16} /> Add time
          </button>
        )}
      </div>
      <p className="tiny">
        Optional · {Intl.DateTimeFormat().resolvedOptions().timeZone}. First
        time everyone can attend wins. Guests see their own time zone.
      </p>
      {times.map((t, i) => (
        <div key={i} className="row">
          <input
            aria-label={"Time " + (i + 1)}
            type="datetime-local"
            value={t}
            onChange={(e) =>
              set(times.map((s, j) => (i === j ? e.target.value : s)))
            }
          />
          <button
            type="button"
            aria-label="Remove time"
            onClick={() => set(times.filter((_, j) => j !== i))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}
export function Planner({
  currency,
  target,
  apply,
  setPlanning,
}: {
  currency: string;
  target: number;
  apply: (d: Plan, t: string[]) => void;
  setPlanning: (busy: boolean) => void;
}) {
  const [prompt, write] = useState(
    () =>
      starters.find(
        (x) => x.name === new URLSearchParams(location.search).get("idea"),
      )?.text || "",
  );
  const [city, area] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [done, report] = useState<Draft>();
  async function run() {
    if (prompt.trim().length < 3)
      return fail("Describe the outing first or tap a starter.");
    wait(true);
    setPlanning(true);
    fail("");
    report(undefined);
    try {
      const [d, chrono] = await Promise.all([
        api<Draft>("draft", undefined, { prompt, city, currency, target }),
        import("chrono-node/en"),
      ]);
      const times = chrono
        .parse(prompt, new Date(), { forwardDate: true })
        .map((x) => local(x.start.date()))
        .filter((x) => new Date(x).getTime() > Date.now());
      apply(d, Array.from(new Set(times)).slice(0, 8));
      report(d);
    } catch (e) {
      fail(err(e));
    } finally {
      wait(false);
      setPlanning(false);
    }
  }
  return (
    <div className="studio stack">
      <div className="row">
        <div className="tag">
          <Sparkles size={17} /> Planning agent
        </div>
        <span className="tag">{currency}</span>
      </div>
      <textarea
        aria-label="Describe the outing"
        rows={3}
        value={prompt}
        onChange={(e) => write(e.target.value)}
        maxLength={300}
        placeholder="Dinner in Delhi for six friends on Saturday at 7, then a walk…"
      />
      <div className="templates">
        {starters.map(({ icon: Icon, name, text }) => (
          <button key={name} type="button" onClick={() => write(text)}>
            <Icon size={15} />
            {name}
          </button>
        ))}
      </div>
      <div className="run">
        <input
          aria-label="City"
          value={city}
          placeholder="City for live places (optional)"
          maxLength={65}
          onChange={(e) => area(e.target.value)}
        />
        <button
          type="button"
          disabled={busy}
          className="btn small"
          onClick={run}
        >
          {busy ? "Building options…" : done ? "Replan" : "Plan it"}{" "}
          <ArrowUpRight size={19} />
        </button>
      </div>
      <p className="tiny">
        Plan it replaces the draft below. Public requests may go to Vercel AI
        Gateway and its model provider. City searches use Open-Meteo and Photon.
        Keep personal details out.
      </p>
      {busy && (
        <div className="working" role="status">
          <Brain /> Finding options and checking local listings…
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      {done && (
        <div role="status" className="report">
          <b>
            <CheckCircle2 size={17} /> {done.source} · {done.choices.length}{" "}
            options
          </b>
          <p>
            {done.found
              ? done.found + " mapped places near " + done.area + "."
              : done.city
                ? "No live listings found. Try a different city or use these general ideas."
                : "Add a city to find real places."}{" "}
            Review the prices, times and locations before sharing. Costs are
            estimates.
          </p>
        </div>
      )}
    </div>
  );
}
