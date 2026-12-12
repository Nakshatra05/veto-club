import { useState } from "react";
import { Vault } from "./vault";
import { Mode, Install } from "./theme";
import { starters } from "./planner";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  LockKeyhole,
  Plus,
  Menu,
  X,
  FolderOpen,
  Link2,
  Vote,
  PartyPopper,
  KeyRound,
  ShieldCheck,
  Scale,
  Wallet,
  Ban,
  Heart,
} from "lucide-react";
export const github = "https://github.com/Nakshatra05/veto-club";
function Brand() {
  return (
    <a className="brand" href="/">
      <img width="44" height="44" src="/mark.svg" alt="" />
      Veto Club
    </a>
  );
}
export function Header() {
  const [open, set] = useState(false);
  return (
    <header>
      <div className="wrap row">
        <Brand />
        <nav className={open ? "show" : ""} onClick={() => set(false)}>
          <a href="/#how">How it works</a>
          <a href="/technology">Technology</a>
          <a href="/#watch">Watch</a>
          <a href="/#faq">FAQ</a>
          <a className="mob" href="/join">
            Join a room
          </a>
        </nav>
        <div className="row">
          <Mode />
          <a className="btn small paper" href="/rooms">
            <FolderOpen size={19} /> My rooms
          </a>
          <button
            aria-label="Menu"
            className="mob plain"
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap row">
        <Brand />
        <div className="row links">
          <Install />
          <a href="/privacy">Privacy</a>
          <a href="/activity">Activity</a>
          <a href="/verify">Verify</a>
          <a href={github} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
const faq = [
  [
    "Can the host see my votes?",
    "The host sees the same count and final recommendation as everyone else. Only this browser can retrieve your ballot using its device key. In a small group people may still infer choices from the outcome.",
  ],
  [
    "What happens if every plan gets a veto?",
    "Nobody gets overruled. The agent reports no match and you can start a new round with different choices. Try a cheaper option, a different day or a shorter outing.",
  ],
  [
    "Can I change my mind?",
    "Yes. Open the room in the same browser and edit your ballot while voting is open. Voting ends on the last ballot, at the deadline or at the earliest proposed time, whichever comes first.",
  ],
  [
    "Do I need an account or a wallet?",
    "No. This browser keeps a random device key. On creation and voting, the server uses it to sign in to the Terminal 3 sandbox. A new browser or cleared storage creates a new identity. This is for groups that trust each other.",
  ],
  [
    "What does the agent do?",
    "It checks hard limits first, then compares the least enthusiastic vote for every remaining plan. It breaks ties with overall support, then cost, then a random order set when the room opened.",
  ],
  [
    "How long do rooms last?",
    "Room links work for 30 days. The host can delete a room at any time from the original browser. Read the privacy page for details about storage.",
  ],
];
export function Home() {
  return (
    <main>
      <section className="hero">
        <div className="wrap split">
          <div className="copy">
            <div className="sticker">
              <span>✳</span> Private group voting
            </div>
            <h1>
              Group plans,
              <br />
              zero{" "}
              <em>
                drama.
                <svg viewBox="0 0 310 30" aria-hidden="true">
                  <path
                    d="M3 23Q134-7 303 12Q166 7 65 26"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </em>
            </h1>
            <p>
              Vote privately and veto any deal breakers. Our agent finds a plan
              everyone can agree on.
            </p>
            <div className="actions">
              <a className="btn" href="/new">
                Start a room <ArrowRight />
              </a>
              <a className="btn purple" href="/join">
                Join a room <ArrowUpRight />
              </a>
            </div>
            <div className="fine">
              <LockKeyhole size={16} strokeWidth={2.5} /> Free to use <b>•</b>{" "}
              No sign-up <b>•</b> No public votes
            </div>
          </div>
          <div className="art">
            <img
              src="/buddy.svg"
              fetchPriority="high"
              alt="A smiling ballot box racing to collect the votes"
            />
          </div>
        </div>
      </section>
      <div className="band" aria-hidden="true">
        <div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i}>
              {[
                "Dinner plans",
                "Weekend trips",
                "Movie nights",
                "Team socials",
                "Game nights",
                "Group dates",
              ].map((s) => (
                <span key={s}>
                  {s} <b>✳</b>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <section id="how" className="wrap section">
        <div className="kicker">
          <ArrowDownRight /> How it works
        </div>
        <h2>One link. One decision.</h2>
        <div className="tiles">
          {[
            [
              Link2,
              "Set the scene",
              "Add the plans, what each one costs and how many friends are voting. Send the link or pass around a QR code.",
            ],
            [
              Vote,
              "Say it privately",
              "Love it, like it, live with it or veto it. Set a personal spending limit to quietly rule out anything too pricey.",
            ],
            [
              PartyPopper,
              "Get your plan",
              "When the last vote lands, the agent shares a winner and a backup if one fits. Nobody has to explain a no.",
            ],
          ].map(([Icon, title, desc]: any, i) => (
            <article key={title} className={["purple", "peach", "lime"][i]}>
              <div className="row">
                <Icon size={54} strokeWidth={2.1} />
                <strong>0{i + 1}</strong>
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="rules">
        <div className="wrap section split">
          <div>
            <div className="kicker">
              <Scale /> The rules
            </div>
            <h2>
              Even one no <br />
              means no.
            </h2>
            <p>
              A majority can still leave somebody out. Veto Club gives the
              quietest person in the room just as much say.
            </p>
            <a className="textlink" href={github + "#decision-policy"}>
              Read the decision policy <ArrowUpRight size={19} />
            </a>
          </div>
          <div className="rules">
            {[
              [
                Ban,
                "First, honor every veto.",
                "One veto or a price above one budget takes that option off the table.",
              ],
              [
                Heart,
                "Then, protect the least excited voter.",
                "A plan everyone likes beats a plan three people love and one can barely tolerate.",
              ],
              [
                Wallet,
                "Break ties fairly.",
                "More total support wins, then the lower price. Exact ties use a shuffled order set at the start.",
              ],
            ].map(([Icon, t, p]: any) => (
              <div className="rule" key={t}>
                <Icon />
                <div>
                  <h4>{t}</h4>
                  <p>{p}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap section trust split">
        <Vault />
        <div>
          <div className="kicker">
            <KeyRound /> Behind your ballot
          </div>
          <h2>
            No names.
            <br />
            No call-outs.
          </h2>
          <p>
            Terminal 3 gives your browser a pseudonymous identity. Our server
            uses it to keep one ballot per device identity, encrypts stored room
            data and shares only the group result. The Terminal 3 mediator
            checks anonymous ratings and availability in a sandbox enclave. Your
            private price ceiling stays in this browser.
          </p>
          <a href="/privacy" className="textlink">
            What stays private <ArrowUpRight size={20} />
          </a>
        </div>
      </section>
      <section id="watch">
        <div className="wrap section split">
          <div>
            <div className="kicker">56 seconds · Product tour</div>
            <h2>
              Friday night,
              <br />
              decided.
            </h2>
            <p>
              See a group choose between three plans with a private $20 spending
              limit. Follow the vote from the first invite to a signed decision
              checked by the Terminal 3 mediator.
            </p>
            <a className="textlink" href="/new">
              Make your own plans <ArrowRight size={18} />
            </a>
          </div>
          <video
            aria-label="Veto Club product tour with on-screen text and music"
            poster="/social.png"
            preload="none"
            controls
            playsInline
            src="/walkthrough.mp4"
          />
        </div>
      </section>
      <section className="section wrap">
        <div className="kicker">Pick a starting point</div>
        <h2>What’s on the agenda?</h2>
        <div className="starterGrid">
          {starters.map(({ icon: Icon, name }) => (
            <a key={name} href={"/new?idea=" + name}>
              <Icon size={44} strokeWidth={2.25} />
              <b>{name}</b>
              <ArrowUpRight size={20} />
            </a>
          ))}
        </div>
        <div className="featureList">
          <div>
            <b>Find real places</b>
            <p>
              Describe the outing and add a city. Review mapped venues,
              directions and suggested costs.
            </p>
          </div>
          <div>
            <b>Compare schedules</b>
            <p>
              Offer several times. The first one that works for everyone appears
              on the final plan.
            </p>
          </div>
          <div>
            <b>Keep the group</b>
            <p>
              Share a recurring link, start the next round and export your
              decision as a story card.
            </p>
          </div>
        </div>
      </section>
      <section className="clubAd">
        <div className="wrap split section">
          <div>
            <div className="kicker">Your private representative</div>
            <h2>
              Tell it once.
              <br />
              Keep it yours.
            </h2>
            <p>
              Set a budget, your favorite things and how far you’ll travel. Your
              browser can draft a ballot for you. Review it before you vote.
            </p>
            <div className="actions">
              <a className="btn" href="/agent">
                Set my preferences <ArrowRight />
              </a>
              <a className="textlink" href="/technology">
                Follow a ballot <ArrowUpRight />
              </a>
            </div>
          </div>
          <div className="pass">
            <div className="tag">✳ Veto Club · Member pass</div>
            <img src="/buddy.svg" alt="" />
            <h3>My ground rules</h3>
            <div>
              <Wallet /> Spending limit
            </div>
            <div>
              <Heart /> Favorite activities
            </div>
            <div>
              <LockKeyhole /> Private deal breakers
            </div>
            <b>Stored on this device</b>
          </div>
        </div>
      </section>
      <section id="faq">
        <div className="wrap section split">
          <div>
            <div className="kicker">FAQ</div>
            <h2>
              Good
              <br />
              questions.
            </h2>
          </div>
          <div>
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section className="end section">
        <h2>Get out of the group chat.</h2>
        <a className="btn" href="/new">
          Start a room <ArrowRight />
        </a>
      </section>
    </main>
  );
}
