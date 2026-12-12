import { useState, useEffect } from "react";
import { Plus, Users, ArrowRight, Trash2, RefreshCw } from "lucide-react";
import { api, err } from "./client";
import { CopyButton, ErrorBox } from "./create";
import type { Group } from "./decision";
function saved(): Pick<Group, "name" | "code">[] {
  return JSON.parse(localStorage.getItem("club.groups") || "[]");
}
function save(g: Group) {
  localStorage.setItem(
    "club.groups",
    JSON.stringify(
      [
        { name: g.name, code: g.code },
        ...saved().filter((x) => x.code !== g.code),
      ].slice(0, 25),
    ),
  );
}
export function Groups() {
  const [open, set] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <div className="panel stack purple">
      <div className="row">
        <h3>
          <Users /> My groups
        </h3>
        <button className="btn paper small" onClick={() => set(!open)}>
          {open ? (
            "Cancel"
          ) : (
            <>
              <Plus size={16} /> New group
            </>
          )}
        </button>
      </div>
      <p>
        Keep one private link for your regular crew. Post a fresh vote whenever
        you need a plan.
      </p>
      {open && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            wait(true);
            try {
              const g = await api<Group>("makeGroup", undefined, {
                name: f.get("group"),
                target: Number(f.get("size")),
              });
              save(g);
              location.assign("/group/" + g.code);
            } catch (e) {
              fail(err(e));
              wait(false);
            }
          }}
        >
          <div className="fields">
            <label>
              Group name
              <input
                required
                minLength={2}
                maxLength={54}
                name="group"
                placeholder="Friday crew"
              />
            </label>
            <label>
              Group size
              <input
                name="size"
                required
                type="number"
                min={2}
                max={30}
                defaultValue={4}
              />
            </label>
          </div>
          <ErrorBox message={error} />
          <button disabled={busy} className="btn">
            Create group <ArrowRight />
          </button>
        </form>
      )}
      {saved().map((x) => (
        <a className="row shortcut" key={x.code} href={"/group/" + x.code}>
          <b>{x.name}</b>
          <ArrowRight />
        </a>
      ))}
    </div>
  );
}
export function Circle({ code }: { code: string }) {
  const [g, set] = useState<Group>(),
    [error, fail] = useState("");
  function refresh() {
    api<Group>("group", code)
      .then((x) => {
        save(x);
        set(x);
        fail("");
      })
      .catch((e) => fail(err(e)));
  }
  useEffect(() => {
    refresh();
  }, [code]);
  return (
    <div className="panel stack">
      <ErrorBox message={error} />
      {g ? (
        <>
          <div>
            <div className="kicker">Recurring group · {g.target} people</div>
            <h2>{g.name}</h2>
          </div>
          <p>
            Anyone with this group link can access every listed round, including
            future plans. Keep it within your group.
          </p>
          <div className="actions">
            <CopyButton
              label="Copy group link"
              value={location.origin + "/group/" + g.code}
            />
            {g.host && (
              <button
                className="btn small purple"
                onClick={() => {
                  sessionStorage.setItem(
                    "club.again",
                    JSON.stringify({ target: g.target, group: code }),
                  );
                  location.assign("/new?circle");
                }}
              >
                <Plus size={18} />
                Start a round
              </button>
            )}
          </div>
          <div className="row">
            <h3>Recent rounds</h3>
            <button onClick={refresh} aria-label="Refresh rounds">
              <RefreshCw />
            </button>
          </div>
          {g.rooms.map((r) => (
            <a className="row shortcut" key={r.code} href={"/room/" + r.code}>
              <div>
                <small>{new Date(r.created).toLocaleDateString()}</small>
                <h4>{r.title}</h4>
              </div>
              <ArrowRight />
            </a>
          ))}
          {!g.rooms.length && (
            <div className="notice">
              No rounds yet. Only the organizer can post here.
            </div>
          )}
          <button
            className="icon danger"
            onClick={async () => {
              if (g.host) {
                if (
                  !confirm(
                    "Delete the group link? Individual room links will keep working.",
                  )
                )
                  return;
                try {
                  await api("removeGroup", code);
                } catch (e) {
                  fail(err(e));
                  return;
                }
              }
              localStorage.setItem(
                "club.groups",
                JSON.stringify(saved().filter((x) => x.code !== code)),
              );
              location.assign("/rooms");
            }}
          >
            <Trash2 size={16} />
            {g.host ? "Delete group" : "Forget group"}
          </button>
        </>
      ) : (
        !error && "Opening group…"
      )}
    </div>
  );
}
