import { useState } from "react";
import { BadgeCheck, Download, ShieldCheck, ArrowUpRight } from "lucide-react";
import type { Certificate, View } from "./decision";
import { api } from "./client";
const bytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export async function hash(s: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function check(cert: Certificate, key: string, r?: View) {
  if (cert.key !== key) throw Error("Unknown signing key.");
  const pub = await crypto.subtle.importKey(
    "spki",
    bytes(key),
    "Ed25519",
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "Ed25519",
    pub,
    bytes(cert.signature),
    new TextEncoder().encode(cert.payload),
  );
  if (!valid) throw Error("Signature mismatch.");
  const p = JSON.parse(cert.payload);
  if (p.format !== "veto-club/1") throw Error("Invalid record type.");
  if (r) {
    if (r.receipt && !p.receipts.includes(await hash(r.receipt)))
      throw Error("Your receipt is missing.");
    if (
      p.planSHA256 !==
        (await hash(
          JSON.stringify([
            r.title,
            r.currency,
            r.choices,
            r.times ?? [],
            ...(r.deadline ? [r.deadline] : []),
            ...(r.alternatives ? [r.alternatives] : []),
          ]),
        )) ||
      JSON.stringify(p.decision) !== JSON.stringify(r.result) ||
      p.proposalSHA256 !== (r.proposal ? await hash(r.proposal) : undefined) ||
      p.receipts.length !== r.count
    )
      throw Error("Room details do not match.");
  }
  return p;
}
export function Proof({ r }: { r?: View }) {
  const [message, set] = useState(""),
    [verified, status] = useState(false);
  const meta = r?.proof && JSON.parse(r.proof.payload);
  async function verify(c: Certificate) {
    try {
      const current = await api<{ key: string }>("publicKey");
      const result = await check(c, current.key, r);
      status(true);
      set(
        "Valid Veto Club signature · " +
          result.receipts.length +
          " ballots" +
          (r?.receipt ? " · your receipt is included" : ""),
      );
    } catch (e) {
      status(false);
      set(e instanceof Error ? e.message : "Invalid decision record.");
    }
  }
  return (
    <div className="panel stack compact proof">
      <div className="kicker">
        <ShieldCheck /> {r ? "Decision record" : "Verify a record"}
      </div>
      {meta ? (
        <>
          <h3>Inside the decision</h3>
          <ol className="trace">
            <li>{r!.count} device ballots accepted</li>
            <li>Hard limits applied before the tally</li>
            <li>Terminal 3 sandbox ran the Rust contract</li>
            {meta.proposalSHA256 && (
              <li>Second contract call confirmed a shared alternative</li>
            )}
            <li>Result matched the reference policy</li>
          </ol>
          <details>
            <summary>Agent and contract IDs</summary>
            <p className="tiny">Agent · {meta.agent}</p>
            <p className="tiny">
              {meta.contract} · v{meta.version}
            </p>
            <p className="tiny">WASM SHA-256 · {meta.wasmSHA256}</p>
            <a
              href="https://github.com/Nakshatra05/veto-club/tree/main/contract"
              className="textlink tiny"
            >
              Inspect source <ArrowUpRight size={16} />
            </a>
          </details>
          <div className="actions">
            <button
              className="btn small purple"
              onClick={() => verify(r!.proof!)}
            >
              <BadgeCheck size={17} />
              Check signature
            </button>
            <a
              download="veto-decision.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(r!.proof, null, 2))
              }
              className="btn small paper"
            >
              <Download size={17} />
              Save record
            </a>
          </div>
        </>
      ) : (
        <>
          <h2>Check a decision.</h2>
          <label>
            Choose a Veto Club JSON file
            <input
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 50000) throw Error();
                  await verify(JSON.parse(await file.text()));
                } catch {
                  status(false);
                  set("Use a Veto Club JSON record under 50 KB.");
                }
              }}
            />
          </label>
          <p className="tiny">
            Your browser checks the file locally against the current public key.
            No file is uploaded.
          </p>
        </>
      )}
      {message && (
        <div role="status" className={"notice " + (verified ? "" : "peach")}>
          {message}
        </div>
      )}
      <p className="tiny">
        A signature proves what Veto Club recorded. It does not independently
        prove the hidden tally or attest the enclave.{" "}
        <a href="/verify">Check a saved file</a>
      </p>
    </div>
  );
}
