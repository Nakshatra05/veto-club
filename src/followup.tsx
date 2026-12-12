import { useState } from "react";
import {
  Clock3,
  CalendarPlus,
  Send,
  Ticket,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import type { View, Reply } from "./decision";
import { api, err } from "./client";
import { again, startTime, when } from "./outings";
import { CopyButton } from "./create";
const stamp = (t: number) =>
  new Date(t).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
export function Deadline({ r }: { r: View }) {
  const end = Math.min(
    r.deadline ?? Infinity,
    ...(r.times || []).map((t) => Date.parse(t)),
  );
  const text =
    "Can you vote on “" +
    r.title +
    "”" +
    (isFinite(end) ? " by " + when(new Date(end).toISOString()) : "") +
    "? " +
    r.count +
    " of " +
    r.target +
    " votes in.";
  const url = location.origin + "/room/" + r.code;
  if (r.expired)
    return (
      <div className="panel stack">
        <div className="kicker">Voting ended</div>
        <h3>We needed {r.target - r.count} more.</h3>
        <p>No plan was chosen. Missing votes never count as approval.</p>
        <button className="btn" onClick={() => again(r)}>
          Review a fresh round
        </button>
      </div>
    );
  const ics = !isFinite(end)
    ? ""
    : [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Veto Club//Votes//EN",
        "BEGIN:VEVENT",
        "UID:vote-" + crypto.randomUUID() + "@veto-club.vercel.app",
        "DTSTAMP:" + stamp(Date.now()),
        "DTSTART:" + stamp(end - 60000),
        "DTEND:" + stamp(end),
        "SUMMARY:Veto Club voting closes",
        "DESCRIPTION:Return to My rooms on the browser you used.",
        "URL:" + location.origin + "/rooms",
        "BEGIN:VALARM",
        "TRIGGER:-PT15M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Vote in Veto Club",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n");
  return (
    <div className="panel compact stack">
      {isFinite(end) && (
        <>
          <b>
            <Clock3 size={19} /> Vote by {when(new Date(end).toISOString())}
          </b>
          <a
            className="textlink tiny"
            download="veto-reminder.ics"
            href={"data:text/calendar;charset=utf-8," + encodeURIComponent(ics)}
          >
            <CalendarPlus size={17} /> Save calendar reminder
          </a>
        </>
      )}
      <div className="actions">
        <CopyButton label="Copy reminder" value={text + " " + url} />
        <a
          className="btn small paper"
          target="_blank"
          rel="noreferrer"
          href={
            "https://t.me/share/url?url=" +
            encodeURIComponent(url) +
            "&text=" +
            encodeURIComponent(text)
          }
        >
          <Send size={17} /> Telegram ↗
        </a>
      </div>
      <p className="tiny">
        Share only with your group. The invite opens this room.
      </p>
    </div>
  );
}
export function RSVP({
  r,
  done,
  refresh,
}: {
  r: View;
  done: (v: View) => void;
  refresh: () => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const t = startTime(r),
    can = !!t && Date.parse(t) <= Date.now();
  const count = r.replies ?? { yes: 0, no: 0, maybe: 0, attended: 0 };
  async function reply(s: Reply) {
    wait(true);
    fail("");
    try {
      done(await api("respond", r.code, s));
    } catch (e) {
      fail(err(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel stack compact">
      <div className="row">
        <div className="kicker">
          <Ticket /> Roll call
        </div>
        <button aria-label="Refresh attendance" onClick={refresh}>
          <RefreshCw size={18} />
        </button>
      </div>
      <h3>
        {count.yes + count.attended} of {r.count} going
      </h3>
      <p>
        {count.maybe} maybe · {count.no} can’t make it
        {t ? " · " + count.attended + " checked in" : ""}
      </p>
      {r.mine && (
        <div className="templates">
          {(
            [
              ["yes", "Going"],
              ["maybe", "Maybe"],
              ["no", "Can’t go"],
              ...(can ? [["attended", "Check in"]] : []),
            ] as [Reply, string][]
          ).map(([v, l]) => (
            <button
              type="button"
              key={v}
              disabled={busy}
              aria-pressed={r.reply === v}
              onClick={() => reply(v)}
            >
              {r.reply === v && <CheckCircle2 size={15} />}
              {l}
            </button>
          ))}
        </div>
      )}
      <p className="tiny">
        {r.mine ? "Change your response anytime. " : ""}Only voters can respond.
        The room sees totals.{" "}
        {t ? "Self check-in opens at the selected time." : ""}
      </p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
