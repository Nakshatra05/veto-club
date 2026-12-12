import { useState } from "react";
import { Brainstorm } from "./brainstorm";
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
  const [conversation, log] = useState<{ q: string; a: string }[]>([]);
  const [lastTimes, remember] = useState<string[]>([]);
  const [context, retain] = useState("");
  const [ceiling, setCeiling] = useState(Infinity);
  async function run() {
    if (prompt.trim().length < 3)
      return fail("Describe the outing first or tap a starter.");
    wait(true);
    setPlanning(true);
    fail("");
    try {
      const request = done ? (prompt + ", " + context).slice(0, 300) : prompt;
      const [d, chrono] = await Promise.all([
        api<Draft>("draft", undefined, {
          prompt: request,
          refinement: done ? prompt : undefined,
          city:
            city ||
            (done && !/\b(in|near|around)\s/i.test(prompt) ? done.city : "") ||
            "",
          currency,
          target,
        }),
        import("chrono-node/en"),
      ]);
      const times = chrono
        .parse(prompt, new Date(), { forwardDate: true })
        .map((x) => local(x.start.date()))
        .filter((x) => new Date(x).getTime() > Date.now());
      const dates = times.length
        ? Array.from(new Set(times)).slice(0, 8)
        : done
          ? lastTimes
          : [];
      retain(request);
      const cheaper = /cheaper|less money|lower cost|save money/i.test(prompt);
      const highest =
        done && cheaper
          ? Math.max(...done.choices.map((x) => x.price))
          : /under|below|budget|up to|at most/i.test(prompt)
            ? Infinity
            : ceiling;
      setCeiling(highest);
      if (done && Number.isFinite(highest)) {
        const less = d.choices.filter((x) => x.price < highest);
        if (less.length >= 2) d.choices = less;
        else
          d.choices = [
            { label: "Walk and catch up", price: 0 },
            { label: "Bring a game from home", price: 0 },
          ];
        d.found = d.choices.filter((x) => x.place).length;
      }
      apply(d, dates);
      remember(dates);
      log(
        [
          ...conversation,
          {
            q: prompt,
            a:
              d.choices.length +
              " options for " +
              d.target +
              (d.city ? " near " + d.city : "") +
              " · " +
              dates.length +
              " proposed times",
          },
        ].slice(-4),
      );
      write("");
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
      {conversation.map((x, i) => (
        <div key={i} className="conversation">
          <div className="bubble user">{x.q}</div>
          <div className="bubble assistant">{x.a}</div>
        </div>
      ))}
      <textarea
        aria-label="Describe the outing"
        rows={3}
        value={prompt}
        onChange={(e) => write(e.target.value)}
        maxLength={300}
        placeholder={
          done
            ? "Try “make it cheaper”, “for 8 friends” or “Sunday at noon”…"
            : "Dinner in Delhi for six friends on Saturday at 7pm, then a walk…"
        }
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
          {busy ? "Building options…" : done ? "Refine" : "Plan it"}{" "}
          <ArrowUpRight size={19} />
        </button>
      </div>
      {done && (
        <div className="templates">
          {["Make it cheaper", "For 8 friends", "Sunday at noon"].map((t) => (
            <button
              disabled={busy}
              type="button"
              key={t}
              onClick={() => write(t)}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              report(undefined);
              log([]);
              write("");
              area("");
              remember([]);
              retain("");
              setCeiling(Infinity);
            }}
          >
            Start over
          </button>
        </div>
      )}
      <p className="tiny">
        Replaces the draft below. Keep personal details out. City searches use
        Open-Meteo and Photon.{" "}
        <a href="/privacy" target="_blank">
          Privacy ↗
        </a>
      </p>
      <Brainstorm useIdea={write} />
      {busy && (
        <div className="working" role="status">
          <Brain /> Finding options and checking local listings…
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      {done && !busy && (
        <div role="status" className="report">
          <b>
            <CheckCircle2 size={17} /> {done.source} · {done.choices.length}{" "}
            options
          </b>
          <p>
            {done.found
              ? done.found + " mapped places near " + done.area + "."
              : done.city
                ? "No mapped places in this shortlist. Try a different budget or city, or use these general ideas."
                : "Add a city to find real places."}{" "}
            Review the prices, times and locations before sharing. Costs are
            estimates.
          </p>
        </div>
      )}
    </div>
  );
}
