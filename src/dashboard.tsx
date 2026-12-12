import { useEffect, useState } from "react";
import {
  Bot,
  Plus,
  Ticket,
  Users,
  ChevronRight,
  CalendarDays,
  Clock3,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { api, err, recent, forget } from "./client";
import { when } from "./outings";
import { saved } from "./advisor";
import type { View } from "./decision";
type Entry = Pick<
  View,
  | "title"
  | "code"
  | "closed"
  | "host"
  | "count"
  | "target"
  | "expired"
  | "reply"
  | "deadline"
> & { winner?: string; time?: string; voted: boolean; unavailable?: boolean };
export function Dashboard() {
  const [list, show] = useState<Entry[]>([]),
    [status, note] = useState(""),
    [filter, select] = useState("All"),
    [busy, wait] = useState(false);
  const p = saved();
  async function load() {
    const codes = recent()
      .slice(0, 10)
      .map((x) => x.code);
    if (!codes.length) {
      show([]);
      return;
    }
    wait(true);
    note("");
    try {
      show((await api<{ rooms: Entry[] }>("overview", undefined, codes)).rooms);
    } catch (e) {
      note(err(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const labels = ["All", "Voting", "Upcoming", "History"];
  const category = (v: Entry) =>
    v.unavailable || v.expired
      ? "History"
      : !v.closed
        ? "Voting"
        : v.time && +new Date(v.time) > Date.now()
          ? "Upcoming"
          : "History";
  const chosen = list.filter((v) => filter === "All" || filter === category(v));
  const next = list
    .filter((v) => category(v) === "Upcoming")
    .sort((a, b) => Date.parse(a.time!) - Date.parse(b.time!))[0];
  const open = list.filter((v) => category(v) === "Voting" && !v.voted).length;
  return (
    <div className="dash stack">
      <section className="panel stack dashHero">
        <div>
          <div className="kicker">Your clubhouse</div>
          <h2>My rooms.</h2>
          <p>
            {open
              ? open + (open === 1 ? " vote needs you." : " votes need you.")
              : next
                ? "Your next outing is lined up."
                : "Get everyone on the same page."}
          </p>
        </div>
        <img src="/buddy.svg" alt="" />
        <div className="actions">
          <a className="btn small" href="/new">
            <Plus size={17} />
            Start a room
          </a>
          <a className="btn small paper" href="/join">
            <Ticket size={17} />
            Join a room
          </a>
        </div>
      </section>
      <a className="agentTile" href="/agent">
        <Bot size={34} />
        <div>
          <b>My representative</b>
          <p className="tiny">
            {p
              ? "Edit preferences on this device"
              : "Set up private ballot suggestions"}
          </p>
        </div>
        <ChevronRight />
      </a>
      {next && (
        <a href={"/room/" + next.code} className="panel stack compact lime">
          <div className="kicker">
            <CalendarDays size={18} /> Up next
          </div>
          <h3>{next.winner}</h3>
          <b>{when(next.time!)}</b>
          <span className="icon">
            {next.reply ? "View your RSVP" : "Let the group know"}{" "}
            <ArrowRight size={17} />
          </span>
        </a>
      )}
      <section className="panel stack compact">
        <div className="row">
          <h3>Recent plans</h3>
          <button onClick={load} disabled={busy} aria-label="Update plans">
            <RefreshCw size={19} />
          </button>
        </div>
        <div className="templates">
          {labels.map((l) => (
            <button
              key={l}
              onClick={() => select(l)}
              aria-pressed={filter === l}
            >
              {l}
            </button>
          ))}
        </div>
        {status && <p role="alert">{status}</p>}
        {busy && <p role="status">Checking your rooms…</p>}
        {!busy && !chosen.length && !status && (
          <div className="emptyClub">
            <Users size={32} />
            <b>
              {list.length
                ? "No plans in this view."
                : "Your first room goes here."}
            </b>
            <p className="tiny">
              {list.length
                ? "Check another tab."
                : "Create a plan or join by invite code."}
            </p>
          </div>
        )}
        {chosen.map((v) =>
          v.unavailable ? (
            <div key={v.code} className="row">
              <p>Room unavailable</p>
              <button
                onClick={() => {
                  forget(v.code);
                  load();
                }}
              >
                Forget
              </button>
            </div>
          ) : (
            <a key={v.code} href={"/room/" + v.code} className="planLink">
              <div className="row">
                <span className="tag">
                  {v.host ? "Host" : "Guest"} ·{" "}
                  {v.expired
                    ? "Expired"
                    : v.closed
                      ? v.winner
                        ? "Agreed"
                        : "No match"
                      : v.voted
                        ? "Voted"
                        : "Vote now"}
                </span>
                <ChevronRight size={20} />
              </div>
              <h4>{v.winner || v.title}</h4>
              {!v.closed && !v.expired && (
                <progress value={v.count} max={v.target} />
              )}
              <p className="tiny">
                {v.count}/{v.target} ballots{" "}
                {v.time
                  ? " · " + when(v.time)
                  : !v.closed && !v.expired && v.deadline
                    ? " · Closes " + when(new Date(v.deadline).toISOString())
                    : ""}
              </p>
            </a>
          ),
        )}
        <p className="tiny">
          Latest 10 rooms on this browser. Manage all shortcuts below.
        </p>
      </section>
    </div>
  );
}
