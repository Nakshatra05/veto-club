import { useState } from "react";
import {
  Plus,
  X,
  ArrowRight,
  LockKeyhole,
  Users,
  Copy,
  Check,
  Share2,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { api, go, err } from "./client";
import type { Plan, View } from "./decision";
export function ErrorBox({ message }: { message: string }) {
  return message ? <div role="alert">{message}</div> : null;
}
export function Join() {
  const [value, set] = useState("");
  const [error, fail] = useState("");
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        const code = value
          .trim()
          .split(/[?#]/)[0]
          .replace(/\/$/, "")
          .split("/")
          .at(-1)!
          .toUpperCase()
          .replace(/[ -]/g, "");
        if (!/^[A-Z2-9]{12}$/.test(code))
          return fail("Check the link or enter the 12-character code.");
        go(code);
      }}
    >
      <h2>Join a room.</h2>
      <p>Paste the link from your group or type the room code.</p>
      <label>
        Invite link or code
        <input
          autoFocus
          required
          value={value}
          autoComplete="off"
          placeholder="ABCD EFGH JKLM"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <ErrorBox message={error} />
      <button className="btn">
        Join room <ArrowRight />
      </button>
    </form>
  );
}
export function Create() {
  const [draft] = useState<Plan | undefined>(() => {
    if (location.search === "?again")
      return JSON.parse(sessionStorage.getItem("club.again") || "null");
  });
  const [rows, set] = useState(
    draft?.choices.map((c) => ({
      label: c.label,
      price: String(c.price || ""),
    })) || [1, 2, 3].map(() => ({ label: "", price: "" })),
  );
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [currency, curr] = useState(
    draft?.currency ||
      (Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone.match(/Kolkata|Calcutta/)
        ? "INR"
        : "USD"),
  );
  function edit(i: number, k: "label" | "price", v: string) {
    set(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  }
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const choices = rows
          .filter((r) => r.label.trim() || r.price)
          .map((r) => ({ label: r.label.trim(), price: Number(r.price) }));
        if (
          choices.length < 2 ||
          choices.some((x) => !x.label) ||
          new Set(choices.map((x) => x.label.toLowerCase())).size !==
            choices.length
        )
          return fail(
            "Add at least two different plans, with a name for each.",
          );
        wait(true);
        fail("");
        try {
          const r = await api("create", undefined, {
            title: f.get("title"),
            target: Number(f.get("target")),
            choices,
            currency,
          });
          go(r.code);
        } catch (e) {
          fail(err(e));
          wait(false);
        }
      }}
    >
      <div>
        <div className="kicker">New room</div>
        <h2>What’s the plan?</h2>
      </div>
      <label>
        Ask your group
        <input
          name="title"
          required
          minLength={3}
          maxLength={100}
          defaultValue={draft?.title}
          placeholder="Where should we eat on Friday?"
        />
      </label>
      <div className="fields">
        <label>
          <Users size={18} /> Voters, including you
          <input
            name="target"
            type="number"
            min={2}
            max={30}
            required
            defaultValue={draft?.target || 4}
          />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(e) => curr(e.target.value)}>
            {"USD INR GBP EUR SGD CAD AUD PHP IDR BRL JPY AED"
              .split(" ")
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
        </label>
      </div>
      <div>
        <b>Plans & cost per person</b>
        <p className="tiny">
          Leave the price blank for free or unpriced plans.
        </p>
        {rows.map((r, i) => (
          <div className="choice" key={i}>
            <input
              aria-label={"Plan " + (i + 1)}
              placeholder={
                ["Tacos downtown", "Pizza night", "Cook together"][i] ||
                "Another plan"
              }
              maxLength={68}
              value={r.label}
              onChange={(e) => edit(i, "label", e.target.value)}
            />
            <input
              type="number"
              placeholder="0.00"
              min="0"
              max="10000000"
              step=".01"
              aria-label={"Price " + (i + 1)}
              value={r.price}
              onChange={(e) => edit(i, "price", e.target.value)}
            />
            <button
              type="button"
              disabled={rows.length <= 2}
              aria-label={"Remove plan " + (i + 1)}
              onClick={() => set(rows.filter((_, j) => j !== i))}
            >
              <X size={20} />
            </button>
          </div>
        ))}
        {rows.length < 10 && (
          <button
            type="button"
            className="textlink"
            onClick={() => set([...rows, { label: "", price: "" }])}
          >
            <Plus size={17} /> Add a plan
          </button>
        )}
      </div>
      <div className="notice">
        <LockKeyhole size={20} /> Voting closes on the last ballot. Plans and
        group size are fixed at creation.
      </div>
      <ErrorBox message={error} />
      <button className="btn" disabled={busy}>
        {busy ? "Verifying with Terminal 3…" : "Create room"} <ArrowRight />
      </button>
      <p className="tiny">
        A device identity is created on the Terminal 3 sandbox.{" "}
        <a href="/privacy" target="_blank">
          How it works ↗
        </a>
      </p>
    </form>
  );
}
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [ok, set] = useState(false);
  return (
    <button
      type="button"
      className="btn paper small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set(true);
          setTimeout(() => set(false), 2200);
        } catch {
          prompt("Copy this text", value);
        }
      }}
    >
      {ok ? <Check size={18} /> : <Copy size={18} />}
      {ok ? "Copied!" : label}
    </button>
  );
}
export function Invite({ r, refresh }: { r: View; refresh: () => void }) {
  const [qr, set] = useState(false);
  const url = location.origin + "/room/" + r.code;
  return (
    <div className="panel purple stack compact">
      <div className="row">
        <b>
          {r.count} of {r.target} votes in
        </b>
        <button onClick={refresh} aria-label="Refresh votes">
          <RefreshCw size={20} />
        </button>
      </div>
      <progress value={r.count} max={r.target} />
      <div className="row">
        <span className="tag">{r.code.match(/.{4}/g)?.join(" ")}</span>
        <button className="icon" onClick={() => set(!qr)}>
          <QrCode size={19} />
          {qr ? "Hide" : "Show"} QR
        </button>
      </div>
      {qr && <QRCodeSVG className="qr" value={url} size={190} marginSize={4} />}
      <div className="actions">
        <CopyButton label="Copy invite link" value={url} />
        {!!navigator.share && (
          <button
            className="btn small paper"
            onClick={() =>
              navigator
                .share({ title: "Veto Club", text: r.title, url })
                .catch(() => {})
            }
          >
            <Share2 size={18} /> Share
          </button>
        )}
      </div>
      <p className="tiny">
        Anyone with this link can vote. Share only with your group.
      </p>
    </div>
  );
}
