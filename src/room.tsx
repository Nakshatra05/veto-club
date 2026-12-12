import { useEffect, useState, useRef } from "react";
import { Suggest } from "./representative";
import { Deadline, RSVP } from "./followup";
import { MapPanel } from "./explore";
import { describe, contains } from "./advisor";
import {
  Heart,
  ThumbsUp,
  Meh,
  Ban,
  ShieldCheck,
  ArrowRight,
  CheckCircle,
  Wallet,
  Trash2,
  RotateCcw,
  PartyPopper,
  Fingerprint,
  Brain,
} from "lucide-react";
import { money, type View } from "./decision";
import { predict, history } from "./learner";
import { api, err, forget } from "./client";
import { Invite, CopyButton, ErrorBox } from "./create";
import { Venue } from "./planner";
import { Proof } from "./proof";
import {
  Availability,
  Celebration,
  Itinerary,
  Negotiation,
  again,
  startTime,
  when,
} from "./outings";
const labels = ["Veto", "If needed", "Like", "Love"];
const icons = [Ban, Meh, ThumbsUp, Heart];
function Ballot({ r, done }: { r: View; done: (r: View) => void }) {
  const [votes, rate] = useState<number[]>(
    r.mine?.votes ?? r.choices.map(() => -1),
  );
  const [cap, limit] = useState(String(r.mine?.cap ?? ""));
  const [free, available] = useState(
    r.mine?.free ?? r.times?.map(() => false) ?? [],
  );
  const [avoid, setAvoid] = useState("");
  const [hints, explain] = useState<string[]>([]);
  const [backups, choose] = useState(
    r.mine?.alternatives ?? r.alternatives?.map(() => false) ?? [],
  );
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [learn, toggle] = useState(
    localStorage.getItem("club.learn") === "yes",
  );
  const [examples] = useState(history);
  const expensive = (i: number) =>
    cap !== "" && r.choices[i].price > Number(cap);
  const over = (i: number) =>
    expensive(i) || contains(describe(r.choices[i]), avoid);
  const handle = (i: number, k: number) =>
    rate(votes.map((v, j) => (j === i ? k : v)));
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (votes.some((x, i) => x < 0 && !over(i)))
          return fail("Choose a rating for each plan first.");
        wait(true);
        fail("");
        try {
          const payload = {
            votes: votes.map((x, i) => (over(i) ? 0 : Math.max(0, x))),
            cap: null,
            alternatives: r.alternatives ? backups : undefined,
            free,
          };
          const updated = await api("vote", r.code, payload);
          if (learn) {
            localStorage.setItem("club.learn", "yes");
            localStorage.setItem(
              "club.examples",
              JSON.stringify(
                [
                  ...r.choices.flatMap((x, i) =>
                    over(i) ? [] : [{ label: x.label, rating: votes[i] }],
                  ),
                  ...examples,
                ].slice(0, 100),
              ),
            );
          } else {
            localStorage.removeItem("club.learn");
            localStorage.removeItem("club.examples");
          }
          done(updated);
        } catch (e) {
          fail(err(e));
          wait(false);
        }
      }}
    >
      <div>
        <div className="kicker">
          <ShieldCheck /> Private ballot
        </div>
        <h3>{r.mine ? "Change your vote" : "What works for you?"}</h3>
        <p className="tiny">
          A veto rules a plan out for everyone. Your ratings stay hidden from
          the group.
        </p>
      </div>
      <Suggest
        r={r}
        apply={(a, p) => {
          limit(a.limit);
          setAvoid(p.avoid);
          rate(a.suggestions.map((x) => x.rating));
          explain(a.suggestions.map((x) => x.hint));
          available(a.free);
          fail("");
        }}
      />
      {r.choices.some((c) => c.price > 0) && (
        <label>
          <Wallet size={19} /> My spending limit ({r.currency})
          <input
            type="number"
            placeholder="Optional, per person"
            value={cap}
            min={0}
            max={10000000}
            step=".01"
            onChange={(e) => limit(e.target.value)}
          />
        </label>
      )}
      <details className="avoid">
        <summary>Private deal breakers</summary>
        <p className="tiny">
          Veto labels containing these words. Filters run on this device.
          Confirm dietary and accessibility needs with the venue.
        </p>
        <input
          aria-label="Deal breakers"
          value={avoid}
          onChange={(e) => setAvoid(e.target.value)}
          placeholder="e.g. seafood, stairs, bowling"
        />
      </details>
      {!!r.times?.length && <Availability r={r} free={free} set={available} />}
      <p className="tiny">
        Your ballot sends ratings, vetoes and availability. Limits and keywords
        stay on this device. Edits start from your last ratings.
      </p>
      {r.choices.map((c, i) => {
        const guess = learn ? predict(c.label, examples) : null;
        return (
          <div key={i} className="ballot" role="group" aria-label={c.label}>
            <div className="row">
              <b>{c.label}</b>
              {c.price > 0 && (
                <strong>
                  {c.estimated ? "≈ " : ""}
                  {money(c.price, r.currency)}
                </strong>
              )}
            </div>
            <Venue o={c} />
            {hints[i] && <p className="tiny">Draft · {hints[i]}</p>}
            {over(i) ? (
              <div className="notice peach">
                <Ban size={18} /> Automatic veto ·{" "}
                {expensive(i) ? "over your limit" : "keyword match"}
              </div>
            ) : (
              <>
                <div className="ratings">
                  {[3, 2, 1, 0].map((k) => {
                    const Icon = icons[k];
                    return (
                      <button
                        type="button"
                        key={k}
                        aria-pressed={votes[i] === k}
                        className={"grade g" + k}
                        onClick={() => handle(i, k)}
                      >
                        <Icon size={19} />
                        {labels[k]}
                      </button>
                    );
                  })}
                </div>
                {guess !== null && votes[i] === -1 && (
                  <button
                    className="textlink tiny"
                    type="button"
                    onClick={() => handle(i, guess)}
                  >
                    <Brain size={17} /> Use personal suggestion ·{" "}
                    {labels[guess]}
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
      {r.alternatives && (
        <details className="backups">
          <summary>Plan B · optional</summary>
          <p className="tiny">
            If every plan gets vetoed, the agent can propose the first
            alternative everyone checked. You’ll still get a fresh vote.
          </p>
          {r.alternatives.map((name, i) => (
            <label className="opt" key={i}>
              <input
                type="checkbox"
                checked={backups[i]}
                onChange={() =>
                  choose(backups.map((v, j) => (i === j ? !v : v)))
                }
              />
              {name}
            </label>
          ))}
        </details>
      )}
      <label className="opt">
        <input
          type="checkbox"
          checked={learn}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span>
          Learn my preferences on this device
          <span className="tiny">
            Save plan names and ratings locally for suggestions in future rooms.
            Uncheck and submit to erase them.
          </span>
        </span>
      </label>
      <ErrorBox message={error} />
      {busy && (
        <div role="status" className="sealing">
          <div className="miniBox">
            <span>✓</span>
          </div>
          {r.count === r.target - 1 && !r.mine
            ? "Recording your vote and checking group consensus…"
            : "Authenticating and checking your receipt…"}
        </div>
      )}
      <button className="btn" disabled={busy}>
        {busy
          ? "Sealing your ballot…"
          : r.mine
            ? "Update vote"
            : "Seal my vote"}{" "}
        <ArrowRight />
      </button>
      <p className="tiny">
        Uses a Terminal 3 sandbox identity.{" "}
        <a href="/privacy" target="_blank">
          Privacy details ↗
        </a>
      </p>
    </form>
  );
}
const reasons = {
  time: "No time works for everyone. Try a new set of times.",
  none: "Every plan crossed someone’s limit. Try a different time or add a free option for the next round.",
  only: "This was the only plan that cleared every veto and spending limit.",
  floor:
    "This plan had the strongest minimum rating. It leaves the least enthusiastic person better off.",
  support:
    "The top plans had the same minimum rating. This one had more total support.",
  price: "Support was tied, so the lower cost won.",
  draw: "The ratings and cost were tied. The order drawn when the room opened broke the tie.",
};
function Outcome({ r }: { r: View }) {
  const { winner, backup, reason } = r.result!;
  const show = (i: number) =>
    r.choices[i].label +
    (r.choices[i].price
      ? " · " +
        (r.choices[i].estimated ? "≈ " : "") +
        money(r.choices[i].price, r.currency)
      : "");
  const title = winner === null ? "No match this round" : show(winner);
  return (
    <div className="stack panel lime reveal" role="status">
      <div className="tag">
        <PartyPopper /> Group decision · {r.count} votes
      </div>
      <h2>{title}</h2>
      <p>{reasons[reason]}</p>
      {backup !== null && (
        <div className="notice">
          <b>Backup</b> {show(backup)}
        </div>
      )}
      <div className="actions">
        <CopyButton
          value={
            r.title +
            " — " +
            title +
            (startTime(r) ? " · " + when(startTime(r)!) : "") +
            (backup !== null ? " (Backup: " + show(backup) + ")" : "") +
            " · Decided with Veto Club " +
            location.origin
          }
          label="Copy result"
        />
        <button className="btn small purple" onClick={() => again(r)}>
          <RotateCcw size={16} /> New round
        </button>
      </div>
    </div>
  );
}
function Receipt({ r }: { r: View }) {
  const [status, set] = useState("");
  return (
    <div className="notice receipt">
      <Fingerprint size={22} />
      <div>
        <b>Ballot receipt</b>
        <p>{r.receipt}</p>
        {r.anchored && (
          <button
            className="textlink tiny"
            onClick={async () => {
              set("Checking…");
              try {
                const res = await api<{ verified: boolean }>("verify", r.code);
                set(
                  res.verified
                    ? "Matched your Terminal 3 record"
                    : "No matching record",
                );
              } catch (e) {
                set(err(e));
              }
            }}
          >
            Verify with Terminal 3 ↗
          </button>
        )}
        <p aria-live="polite">{status}</p>
      </div>
    </div>
  );
}
export function Room({ code }: { code: string }) {
  const [r, set] = useState<View>(),
    [edit, editing] = useState(false),
    [error, fail] = useState("");
  const revision = useRef(0);
  function accept(v: View) {
    revision.current++;
    set(v);
    fail("");
  }
  async function refresh() {
    const rev = revision.current;
    try {
      const v = await api("view", code);
      if (rev === revision.current) accept(v);
    } catch (e) {
      if (rev === revision.current) fail(err(e));
    }
  }
  useEffect(() => {
    refresh();
  }, [code]);
  useEffect(() => {
    if (r && !r.closed && !r.expired) {
      let stop = false,
        timeout: ReturnType<typeof setTimeout>;
      const started = Date.now();
      async function poll() {
        if (stop) return;
        if (document.visibilityState === "visible") await refresh();
        if (!stop)
          timeout = setTimeout(
            poll,
            Date.now() - started > 120000 ? 20000 : 4000,
          );
      }
      timeout = setTimeout(poll, 4000);
      const focus = () => {
        if (!document.hidden) refresh();
      };
      document.addEventListener("visibilitychange", focus);
      return () => {
        stop = true;
        clearTimeout(timeout);
        document.removeEventListener("visibilitychange", focus);
      };
    }
  }, [r?.closed, r?.expired, !!r]);
  if (!r)
    return (
      <div className="panel stack">
        {error ? (
          <>
            <ErrorBox message={error} />
            <a className="btn" href="/join">
              Try another code
            </a>
          </>
        ) : (
          <p>Opening room…</p>
        )}
      </div>
    );
  return (
    <div className="stack">
      <div>
        <div className="kicker">
          {r.host ? "Your room" : "Group room"} ·{" "}
          {r.closed ? "Closed" : r.expired ? "Expired" : "Open"}
        </div>
        <h2>{r.title}</h2>
      </div>
      <ErrorBox message={error} />
      {r.expired ? (
        <Deadline r={r} />
      ) : r.closed ? (
        <>
          <Outcome r={r} />
          {r.result?.winner != null ? (
            <>
              <Celebration />
              <Itinerary r={r} />
              <MapPanel options={[r.choices[r.result.winner]]} />
              <RSVP r={r} done={accept} refresh={refresh} />
            </>
          ) : (
            <Negotiation r={r} />
          )}
        </>
      ) : (
        <>
          <Invite r={r} refresh={refresh} />
          <MapPanel options={r.choices} />
          <Deadline r={r} />
          {r.mine && !edit ? (
            <div className="panel stack">
              <h3>
                <CheckCircle /> Vote sealed.
              </h3>
              <p>
                The agent will reveal the result here when all {r.target}{" "}
                ballots are in. You can come back through My rooms.
              </p>
              <button className="btn small paper" onClick={() => editing(true)}>
                Edit vote
              </button>
            </div>
          ) : (
            <Ballot
              r={r}
              done={(v) => {
                accept(v);
                editing(false);
                window.scrollTo(0, 0);
              }}
            />
          )}
        </>
      )}
      {r.receipt && <Receipt key={r.receipt} r={r} />}
      {r.proof && <Proof r={r} />}
      {r.group && (
        <a className="textlink" href={"/group/" + r.group}>
          Back to group <ArrowRight />
        </a>
      )}
      {r.host && (
        <button
          className="icon danger"
          onClick={async () => {
            if (
              confirm(
                "Delete this room and all stored ballots for everyone? This cannot be undone.",
              )
            )
              try {
                await api("delete", code);
                forget(code);
                location.assign("/rooms");
              } catch (e) {
                fail(err(e));
              }
          }}
        >
          <Trash2 size={16} /> Delete room
        </button>
      )}
    </div>
  );
}
