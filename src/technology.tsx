import { useState } from "react";
import {
  ArrowRight,
  Smartphone,
  Lock,
  Box,
  BadgeCheck,
  Home,
  PlusCircle,
  Bot,
  FolderOpen,
} from "lucide-react";
import { Vault } from "./vault";
const steps = [
  [
    Smartphone,
    "On your device",
    "Your browser can compare a spending cap, distance and excluded words with each option. It turns hard limits into vetoes. Location, keywords and the amount stay here. You review the ballot before it leaves.",
  ],
  [
    Lock,
    "One seat per identity",
    "The service signs into the Terminal 3 sandbox using a key derived from a browser secret. It saves a keyed commitment for your receipt. The server sees your ratings and availability and encrypts the room before storage.",
  ],
  [
    Box,
    "Inside the contract",
    "At the last vote, the Veto Club Mediator calls a Rust contract with score rows, availability flags, public prices and tie order. A zero removes an option. The contract maximizes the weakest rating, then compares support and cost.",
  ],
  [
    BadgeCheck,
    "A checkable result",
    "The API compares the contract result against an independent implementation and signs the record. Your browser can verify the signature and receipt inclusion. A signature alone cannot prove the inputs or the execution environment.",
  ],
] as const;
export function Technology() {
  const [n, pick] = useState(0);
  return (
    <section className="panel stack">
      <div className="kicker">Under the hood</div>
      <h2>Follow a ballot.</h2>
      <Vault />
      <div className="phases">
        {steps.map(([Icon, title], i) => (
          <button
            key={i}
            onClick={() => pick(i)}
            aria-label={title}
            aria-pressed={i === n}
          >
            <Icon /> 0{i + 1}
          </button>
        ))}
      </div>
      <div className="stack compact" aria-live="polite">
        <h3>{steps[n][1]}</h3>
        <p>{steps[n][2]}</p>
        {n === 3 ? (
          <a href="/verify" className="btn small">
            Verify a record <ArrowRight />
          </a>
        ) : (
          <button className="btn small" onClick={() => pick(n + 1)}>
            Next step <ArrowRight />
          </button>
        )}
      </div>
      <a
        className="textlink"
        href="https://github.com/Nakshatra05/veto-club/tree/main/contract"
      >
        Read the Rust contract ↗
      </a>
      <a href="/privacy" className="textlink">
        Privacy and storage <ArrowRight />
      </a>
    </section>
  );
}
export function Dock() {
  if (location.pathname === "/") return null;
  return (
    <div className="dock">
      {(
        [
          ["/", Home, "Home"],
          ["/new", PlusCircle, "Plan"],
          ["/rooms", FolderOpen, "Rooms"],
          ["/agent", Bot, "My agent"],
        ] as const
      ).map(([path, Icon, name]) => (
        <a
          key={path}
          href={path}
          aria-current={location.pathname === path ? "page" : undefined}
        >
          <Icon size={20} />
          {name}
        </a>
      ))}
    </div>
  );
}
