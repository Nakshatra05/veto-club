import { useState, useRef } from "react";
import { Cpu, Send, Plus } from "lucide-react";
import type { Line } from "./local-ai";
export function Brainstorm({ useIdea }: { useIdea: (s: string) => void }) {
  const [ready, set] = useState(false),
    [busy, pending] = useState(false),
    [msg, say] = useState(""),
    [lines, show] = useState<Line[]>([]),
    [question, write] = useState(""),
    [stream, print] = useState("");
  const task = useRef<AbortController | null>(null);
  async function run() {
    const c = (task.current = new AbortController());
    pending(true);
    say("");
    try {
      const ai = await import("./local-ai");
      if (!ready) {
        say("Connecting to Hugging Face…");
        await ai.loadLocal(say, c.signal);
        set(true);
        say("Qwen 2.5 · Ready on this device");
      } else {
        const context: Line[] = [
          ...lines,
          { role: "user", content: question.trim() },
        ];
        show(context);
        write("");
        const answer = await ai.chatLocal(context, c.signal, print);
        if (!answer || c.signal.aborted) throw Error();
        show([...context, { role: "assistant", content: answer }]);
      }
    } catch (e) {
      say(
        c.signal.aborted
          ? "Cancelled."
          : "Local AI unavailable. Check your connection and storage, or use the planner above.",
      );
    } finally {
      pending(false);
      print("");
    }
  }
  return (
    <details className="brain">
      <summary>
        <Cpu size={18} /> Brainstorm with local AI
      </summary>
      <div className="stack">
        {!ready ? (
          <>
            <p className="tiny">
              Optional · Qwen 2.5 0.5B runs on this device. The first download
              from Hugging Face is 491 MB. Use Wi-Fi and a recent desktop
              browser. The model is cached in site storage.
            </p>
            {!busy && (
              <button type="button" className="btn small" onClick={run}>
                Load local AI · 491 MB
              </button>
            )}
          </>
        ) : (
          <>
            <p className="tiny">
              Local AI · Ask for ideas or refine a suggestion. Verify details.
              The model can make mistakes.
            </p>
            {lines.map((x, i) => (
              <div className={"bubble " + x.role} key={i}>
                {x.content}
                {x.role === "assistant" && (
                  <button
                    type="button"
                    className="icon"
                    onClick={() => useIdea(x.content.slice(0, 300))}
                  >
                    <Plus size={16} /> Use as planning request
                  </button>
                )}
              </div>
            ))}
            {busy && <p role="status">{stream || "Thinking…"}</p>}
            <textarea
              aria-label="Talk to local AI"
              placeholder="How could four friends spend a rainy evening at home?"
              maxLength={250}
              value={question}
              onChange={(e) => write(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || !question.trim()}
              className="btn small"
              onClick={run}
            >
              <Send size={17} />
              Ask on device
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                await (await import("./local-ai")).unload();
                show([]);
                say("");
                set(false);
                write("");
              }}
            >
              Clear chat and unload
            </button>
          </>
        )}
        {msg && (
          <p className="tiny" role="status">
            {msg}
          </p>
        )}
        {busy && (
          <button type="button" onClick={() => task.current?.abort()}>
            Cancel
          </button>
        )}
      </div>
    </details>
  );
}
