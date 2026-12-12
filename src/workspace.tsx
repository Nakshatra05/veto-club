import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X, Plus, FolderOpen } from "lucide-react";
import { Room } from "./room";
import { Create, Join, ErrorBox } from "./create";
import { api, err, forget, recent } from "./client";
import type { Stats } from "./decision";
import "./app.css";
import { Groups, Circle } from "./groups";
import { Proof } from "./proof";
import { Dashboard } from "./dashboard";
import { Agent } from "./representative";
import { Technology } from "./technology";
function Rooms() {
  const [items, set] = useState(recent);
  const did = localStorage.getItem("club.did");
  return (
    <div className="panel stack">
      <h3>Device & shortcuts</h3>
      <p>
        Recent rooms on this browser. Removing a shortcut leaves the room
        intact.
      </p>
      {items.map((r) => (
        <div className="row shortcut" key={r.code}>
          <a href={"/room/" + r.code}>
            <span className="tag">
              {r.host ? "Host" : "Guest"} ·{" "}
              {new Date(r.created).toLocaleDateString()}
            </span>
            <h4>
              {r.title} <ArrowRight size={20} />
            </h4>
          </a>
          <button
            aria-label="Remove shortcut"
            onClick={() => {
              forget(r.code);
              set(recent());
            }}
          >
            <X />
          </button>
        </div>
      ))}
      {!items.length && (
        <div className="notice">
          <FolderOpen /> No rooms on this device yet.
        </div>
      )}
      <div className="actions">
        <a className="btn small" href="/new">
          <Plus size={18} />
          Start a room
        </a>
        <a className="btn small purple" href="/join">
          Join a room
        </a>
      </div>
      {did && (
        <div className="notice tiny">
          Your Terminal 3 sandbox identity
          <br />
          {did}
        </div>
      )}
      {localStorage.getItem("club.learn") && (
        <button
          className="textlink tiny"
          onClick={() => {
            localStorage.removeItem("club.examples");
            localStorage.removeItem("club.learn");
            location.reload();
          }}
        >
          Erase local preference history
        </button>
      )}
    </div>
  );
}
function Activity() {
  const [data, set] = useState<Stats>(),
    [msg, fail] = useState("");
  useEffect(() => {
    api<Stats>("activity")
      .then(set)
      .catch((e) => fail(err(e)));
  }, []);
  return (
    <div className="panel stack">
      <div className="kicker">Last 30 days · UTC</div>
      <h2>Club activity.</h2>
      <p>
        Successful rooms and first ballots from Terminal 3 sandbox identities.
        Edits and page views are excluded.
      </p>
      <ErrorBox message={msg} />
      {data ? (
        <>
          <div className="metrics">
            {["Device DIDs", "Rooms", "Ballots", "Decisions"].map((name, i) => (
              <div key={name}>
                <h3>
                  {!i
                    ? data.unique
                    : data.days.reduce(
                        (a, b) => a + [0, b.created, b.ballots, b.closed][i],
                        0,
                      )}
                </h3>
                {name}
              </div>
            ))}
          </div>
          <div className="notice tiny">
            <div>
              <b>
                {data.hosts} hosts · {data.repeat} repeat hosts ·{" "}
                {data.days.reduce((sum, d) => sum + d.matched, 0)} plans agreed
              </b>
              <p>
                A repeat host created at least two rooms in this window. A
                decision counts as an agreed plan only when everyone could
                accept it.
              </p>
            </div>
          </div>
          {data.days.length > 0 ? (
            <>
              <table>
                <thead>
                  <tr>
                    {["Date", "DIDs", "Rooms", "Votes", "Closed"].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.days.map((d) => (
                    <tr key={d.day}>
                      <td>{d.day.slice(5)}</td>
                      <td>{d.devices}</td>
                      <td>{d.created}</td>
                      <td>{d.ballots}</td>
                      <td>{d.closed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <a
                className="btn small purple"
                download="club-activity.csv"
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    [
                      "day_utc,devices,rooms,ballots,closed,unique_hosts,agreed_plans",
                      ...data.days.map((d) =>
                        [
                          d.day,
                          d.devices,
                          d.created,
                          d.ballots,
                          d.closed,
                          d.hosts,
                          d.matched,
                        ].join(","),
                      ),
                    ].join("\n"),
                  )
                }
              >
                Download daily CSV
              </a>
            </>
          ) : (
            <p>No activity recorded yet.</p>
          )}
        </>
      ) : (
        !msg && "Loading…"
      )}
      <p className="tiny">
        DIDs count distinct browser identities, not verified people. The same
        person can use several browsers. These are application counts, not a
        network credit statement.
      </p>
    </div>
  );
}
function Privacy() {
  return (
    <div className="panel stack prose">
      <h2>What stays private?</h2>
      <h4>Your group</h4>
      <p>
        Anyone with the link can read the question, prices, plan names, vote
        count and final result. They cannot request another voter’s ballot
        without that browser’s secret. The host can delete the room. Small
        groups may infer votes from the outcome.
      </p>
      <h4>This browser</h4>
      <p>
        A random device secret in local storage gives you access to your ballot
        and any rooms you host. We also store recent room shortcuts and your
        last device DID. If you enable learning, up to 100 plan names and
        ratings stay on this device for local recommendations. Clear them from
        My rooms. Clearing site data loses access to your identity.
      </p>
      <h4>Our server</h4>
      <p>
        The service receives your device secret over HTTPS and processes votes,
        optional Plan B selections and availability in memory. The web app
        converts spending limits and keyword matches into vetoes locally. Rooms
        are encrypted before storage in private Vercel Blob. The server holds
        the keys. This is not end-to-end encryption. Use this for everyday plans
        with trusted groups, never sensitive elections or confidential personal
        information.
      </p>
      <h4>Terminal 3</h4>
      <p>
        On creation and voting the server signs in with a device-specific key
        derived from your secret. The Terminal 3 sandbox receives authentication
        data and an opaque commitment for receipt checks. When the group is
        complete, the dedicated agent sends numeric scores, public prices, slot
        availability and a tie order to the sandbox contract. It receives no
        names, room invitation, option labels, individual device IDs or budget
        limits in that request. If all original plans fail and a fallback is
        shared, a second contract call checks the numeric fallback selections.
        The application signs the resulting decision.
      </p>
      <h4>Planning and sharing</h4>
      <p>
        Plan it can process the question with a model through Vercel AI Gateway
        if enabled. City and category searches use Open-Meteo and Photon. The
        planner never receives ballots. Opening Maps or Calendar shares the
        selected location or event with Google. Group links grant access to past
        and future rounds. Keep them private.
      </p>
      <p>
        Your representative stores preferences in this browser. Optional
        location checks run locally. Opening the map loads OpenStreetMap tiles.
        Nearby photo searches send place coordinates to Wikimedia Commons.
        Telegram receives the invitation when you open its share link. Local AI
        downloads model files from Hugging Face and runs in this tab. Using a
        suggestion in Plan it sends that text to our planning API. RSVP totals
        are visible to everyone with the link and can reveal responses in small
        groups.
      </p>
      <h4>Retention</h4>
      <p>
        Room access ends after 30 days. Group links persist until their
        organizer removes them. Encrypted data may remain in storage after
        expiry. The host can delete room data before expiry. Opaque network
        commitments and platform logs can persist. Our activity page shows
        aggregates based on keyed identity hashes, including the activity of
        deleted rooms. It never lists individual identities.
      </p>
      <a className="textlink" href="/activity">
        See activity <ArrowRight />
      </a>
    </div>
  );
}
export function Workspace() {
  const [, page, code] = location.pathname.split("/");
  return (
    <main className="workspace">
      <div className="sheet">
        <a className="icon back" href="/">
          <ArrowLeft size={19} /> Home
        </a>
        {page === "room" && code ? (
          <Room code={code.toUpperCase()} />
        ) : page === "new" ? (
          <Create />
        ) : page === "join" ? (
          <Join />
        ) : page === "activity" ? (
          <Activity />
        ) : page === "agent" ? (
          <Agent />
        ) : page === "technology" ? (
          <Technology />
        ) : page === "rooms" ? (
          <div className="stack">
            <Dashboard />
            <Groups />
            <details>
              <summary>Manage this device</summary>
              <Rooms />
            </details>
          </div>
        ) : page === "group" && code ? (
          <Circle code={code.toUpperCase()} />
        ) : page === "verify" ? (
          <Proof />
        ) : (
          <Privacy />
        )}
      </div>
    </main>
  );
}
