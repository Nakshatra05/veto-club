import { useEffect, useState } from "react";
import {
  CalendarPlus,
  Download,
  MapPin,
  Sparkles,
  ArrowRight,
  Clock,
} from "lucide-react";
import { money, type View, type Draft, type Plan } from "./decision";
import { api, err } from "./client";
import { maps, Venue } from "./planner";
export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
export const startTime = (r: View) =>
  r.result?.slot != null ? r.times?.[r.result.slot] : undefined;
const compact = (d: Date) =>
  d.toISOString().replace(/[-:]/g, "").replace(".000", "");
export function calendar(r: View, iso: string) {
  const winner = r.choices[r.result!.winner!],
    place = winner.place;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: winner.label,
    dates:
      compact(new Date(iso)) +
      "/" +
      compact(new Date(Date.parse(iso) + 7200000)),
    details: [
      winner.note,
      place ? maps(place, winner.next) : "",
      "Planned with Veto Club",
    ]
      .filter(Boolean)
      .join("\n"),
    location: place ? place.name + " " + place.lat + ", " + place.lon : "",
  });
  return "https://calendar.google.com/calendar/render?" + params;
}
export function Availability({
  r,
  free,
  set,
}: {
  r: View;
  free: boolean[];
  set: (v: boolean[]) => void;
}) {
  return (
    <div className="availability">
      <h4>
        <Clock size={20} /> When are you free?
      </h4>
      <p className="tiny">
        Select every time you can attend. Leaving all unchecked means none work.
      </p>
      {r.times?.map((t, i) => (
        <label key={t} className={"opt time " + (free[i] ? "active" : "")}>
          <input
            type="checkbox"
            checked={free[i]}
            onChange={() => set(free.map((b, j) => (i === j ? !b : b)))}
          />
          {when(t)}
        </label>
      ))}
    </div>
  );
}
async function saveCard(r: View) {
  const o = r.choices[r.result!.winner!],
    iso = startTime(r);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#c3acff";
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = "#141410";
  c.fillRect(66, 72, 965, 1234);
  c.fillStyle = "#fffaee";
  c.fillRect(51, 56, 965, 1234);
  c.lineWidth = 8;
  c.strokeRect(51, 56, 965, 1234);
  c.fillStyle = "#141410";
  c.font = '900 66px "Archivo Variable"';
  c.fillText("Veto Club", 105, 167);
  const img = new Image();
  img.src = "/mark.svg";
  await img.decode();
  c.drawImage(img, 797, 95, 138, 138);
  c.font = '700 32px "Space Mono"';
  c.fillText("OUR PLAN  /  " + r.count + " VOTES", 108, 310);
  c.fillStyle = "#ff5637";
  c.font = '900 83px "Archivo Variable"';
  const lines: string[] = [];
  for (const w of o.label.split(" ")) {
    const last = lines.at(-1) || "";
    if (!last || c.measureText(last + " " + w).width > 834) lines.push(w);
    else lines[lines.length - 1] += " " + w;
  }
  lines
    .slice(0, 5)
    .forEach((line, i) => c.fillText(line, 100, 450 + i * 92, 851));
  c.fillStyle = "#141410";
  c.font = '700 42px "Space Grotesk Variable"';
  if (iso) c.fillText(when(iso), 105, 976, 854);
  if (o.price)
    c.fillText(
      (o.estimated ? "About " : "") +
        money(o.price, r.currency) +
        " per person",
      105,
      1052,
      845,
    );
  c.fillStyle = "#d5fc60";
  c.fillRect(102, 1118, 858, 116);
  c.strokeRect(102, 1118, 858, 116);
  c.fillStyle = "#141410";
  c.fillText("veto-club.vercel.app", 150, 1191);
  const a = document.createElement("a");
  a.download = "our-plan.png";
  a.href = canvas.toDataURL("image/png");
  a.click();
}
export function Itinerary({ r }: { r: View }) {
  const o = r.choices[r.result!.winner!],
    iso = startTime(r);
  return (
    <div className="panel stack compact">
      <div className="kicker">The itinerary</div>
      {iso && <h4>{when(iso)}</h4>}
      <div>
        <b>{o.label}</b>
        <Venue o={o} />
      </div>
      {o.price > 0 && (
        <p>
          {o.estimated ? "Estimated total" : "Group total"} ·{" "}
          <b>{money(o.price * r.target, r.currency)}</b> for {r.target} people
        </p>
      )}
      <div className="actions">
        {o.place && (
          <a
            className="btn small purple"
            href={maps(o.place, o.next)}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={18} />
            Directions
          </a>
        )}
        {iso && (
          <a
            className="btn small paper"
            href={calendar(r, iso)}
            target="_blank"
            rel="noreferrer"
          >
            <CalendarPlus size={18} />
            Google Calendar
          </a>
        )}
        <button className="btn small" onClick={() => saveCard(r)}>
          <Download size={17} />
          Save story card
        </button>
      </div>
      <p className="tiny">
        The card includes the chosen plan and time. No room link or ballots.{" "}
        {iso ? "Calendar opens an editable two-hour event." : ""}
      </p>
    </div>
  );
}
export function again(r: View, changes: Partial<Plan> = {}) {
  const { choices, target, title, currency, group } = r;
  sessionStorage.setItem(
    "club.again",
    JSON.stringify({ choices, target, title, currency, group, ...changes }),
  );
  location.assign("/new?again");
}
export function Negotiation({ r }: { r: View }) {
  const [busy, set] = useState(false),
    [message, fail] = useState("");
  const time = r.result!.reason === "time";
  const slots = (r.times || [])
    .map((t) => new Date(t))
    .filter((d) => +d > Date.now() - 604800000)
    .slice(0, 3)
    .map((d) => new Date(+d + 604800000).toISOString());
  const options = r.choices
    .map((x) => x.label)
    .join(" ")
    .toLowerCase();
  const ideas = /film|movie|cinema/.test(options)
    ? ["Movie swap at home", "Short film night online"]
    : /lunch|pizza|restaurant|dinner|taco/.test(options)
      ? ["Potluck with food from home", "Bring your own picnic"]
      : ["A neighborhood photo walk", "A virtual games hour"];
  const alternatives = [
    ...new Set([
      ...(r.proposal ? [r.proposal] : []),
      ...(r.alternatives || []),
      ...ideas,
    ]),
    "Playlist swap",
    "Meet at a local park",
    "Coffee from home",
  ]
    .filter(
      (x) => !r.choices.some((y) => y.label.toLowerCase() === x.toLowerCase()),
    )
    .slice(0, 2)
    .map((label) => ({ label, price: 0 }));
  return (
    <div className="panel stack compact purple">
      <div className="kicker">
        <Sparkles /> Compromise round
      </div>
      <h3>
        {time
          ? "Same plans, new times."
          : r.proposal
            ? "A Plan B for everyone."
            : "Try a no-spend round."}
      </h3>
      {r.proposal && (
        <p>
          Everyone was open to <b>{r.proposal}</b>. It’s first in the new draft.
          Confirm it with a fresh vote.
        </p>
      )}
      {time ? (
        <p>
          {slots.map(when).join(" · ") || "Propose new dates for the group."}
        </p>
      ) : (
        <ul>
          {alternatives.map((a) => (
            <li key={a.label}>{a.label}</li>
          ))}
        </ul>
      )}
      <button
        className="btn small"
        onClick={() =>
          again(
            r,
            time
              ? { times: slots }
              : {
                  choices: alternatives,
                  times: startTime(r) ? [startTime(r)!] : [],
                },
          )
        }
      >
        Review compromise <ArrowRight size={17} />
      </button>
      {!time && (
        <>
          <button
            className="btn paper small"
            disabled={busy}
            onClick={async () => {
              set(true);
              try {
                const d = await api<Draft>("draft", undefined, {
                  prompt: (
                    "Suggest lower-cost alternatives for " +
                    r.title +
                    ". Include an option without expenses."
                  ).slice(0, 290),
                  city: "",
                  target: r.target,
                  currency: r.currency,
                  retry: true,
                });
                const choices = [...d.choices, ...alternatives]
                  .filter(
                    (x) =>
                      !r.choices.some(
                        (y) => y.label.toLowerCase() === x.label.toLowerCase(),
                      ) &&
                      x.price <= Math.max(...r.choices.map((c) => c.price)),
                  )
                  .sort((a, b) => a.price - b.price);
                const unique = choices.filter(
                  (x, i) =>
                    choices.findIndex(
                      (v) => v.label.toLowerCase() === x.label.toLowerCase(),
                    ) === i,
                );
                again(r, {
                  choices:
                    unique.length >= 2 ? unique.slice(0, 5) : alternatives,
                });
              } catch (e) {
                fail(err(e));
                set(false);
              }
            }}
          >
            {busy ? "Replanning…" : "Ask the planner for more ideas"}
          </button>
          <p className="tiny">
            More ideas sends the room question to the planner. Individual votes
            and limits stay out of the request.
          </p>
        </>
      )}
      {message && <div role="alert">{message}</div>}
      <p className="tiny">
        Every new round needs fresh votes. No veto carries over or gets reversed
        automatically.
      </p>
    </div>
  );
}
export function Celebration() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let active = true;
    import("canvas-confetti").then(({ default: fire }) => {
      if (active)
        fire({
          particleCount: 98,
          spread: 90,
          origin: { y: 0.6 },
          colors: ["#c3acff", "#d5fc60", "#ff5637", "#ffdb55"],
          disableForReducedMotion: true,
        });
    });
    return () => {
      active = false;
    };
  }, []);
  return null;
}
