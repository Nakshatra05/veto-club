import { Wllama } from "@wllama/wllama/esm/index.js";
import wasm from "@wllama/wllama/esm/single-thread/wllama.wasm?url";
const model =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf";
let runtime: Wllama | undefined;
const silent = () => {};
export async function loadLocal(
  report: (s: string) => void,
  signal: AbortSignal,
) {
  if (runtime) return;
  const llm = new Wllama(
    { "single-thread/wllama.wasm": new URL(wasm, location.origin).href },
    { logger: { debug: silent, warn: silent, log: silent, error: silent } },
  );
  try {
    await llm.loadModelFromUrl(model, {
      n_ctx: 1024,
      n_threads: 1,
      useCache: true,
      signal,
      progressCallback: ({ loaded, total }) =>
        report(
          loaded >= total
            ? "Starting local model…"
            : "Loading model · " + Math.round((100 * loaded) / total) + "%",
        ),
    });
    runtime = llm;
  } catch (e) {
    await llm.exit().catch(() => {});
    throw e;
  }
}
export type Line = { role: "user" | "assistant"; content: string };
export async function chatLocal(
  lines: Line[],
  signal: AbortSignal,
  update: (v: string) => void,
) {
  if (!runtime) throw Error();
  const answer = await runtime.createChatCompletion(
    [
      {
        role: "system",
        content:
          "You are a helpful outing planner. Give concise, concrete ideas for friends. Respect the latest constraints. Never claim live availability, venue facts or bookings. Answer in under 55 words.",
      },
      ...lines
        .slice(-5)
        .map((x) => ({ ...x, content: x.content.slice(0, 250) })),
    ],
    {
      nPredict: 110,
      sampling: { temp: 0.4 },
      abortSignal: signal,
      onNewToken: (_, __, t) => update(t),
    },
  );
  return answer.trim();
}
export async function unload() {
  const old = runtime;
  runtime = undefined;
  await old?.exit();
}
