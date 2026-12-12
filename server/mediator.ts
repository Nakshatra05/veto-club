import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import {
  invoke,
  fanOutGrant,
  getNodeUrl,
  toBaseUnits,
  type BoundGrant,
} from "@terminal3/t3n-sdk";
import { ledger } from "./ledger.js";
import { change, read } from "./store.js";

const path = "mediator-v1";
const tail = "consensus";
const version = "1.0.0";
type State = {
  owner: string;
  org?: string;
  agent?: string;
  credential?: string;
  funded?: boolean;
  granted?: number;
  contract?: number;
  hash?: string;
};
export type Inputs = {
  prices: number[];
  order: number[];
  voters: { scores: number[]; free: boolean[]; budget: number | null }[];
  times: number;
};
export const contractName = (owner: string) =>
  "z:" + owner.slice(8) + ":" + tail;
export async function evaluate(inputs: Inputs) {
  const d = (await read<State>(path))?.data;
  if (!d?.credential || !d.agent || !d.granted || !d.hash)
    throw Error("Agent not configured");
  const id = contractName(d.owner);
  const result = await invoke({
    baseUrl: getNodeUrl(),
    apiKey: d.credential,
    request: {
      contract_id: id,
      contract_version: version,
      function_name: "decide",
      pii_did: d.owner,
      input: { ...inputs },
    },
  });
  return { result, agent: d.agent, id, version, hash: d.hash };
}

// Operator-only, checkpointed provisioning. A lost HTTP response does not
// require issuing another organization, funding grant, or signing key.
export async function configure() {
  let stage = "session";
  try {
    const { client, tenant, did } = await ledger();
    let d = (await read<State>(path))?.data || { owner: did };
    if (d.owner !== did) throw Error("Tenant changed");
    async function persist(patch: Partial<State>) {
      d = await change<State>(path, (prev) => ({ ...d, ...prev, ...patch }));
    }
    stage = "organization";
    if (!d.org)
      await persist({
        org: (await client.createOrganisation("Veto Club")).value,
      });
    stage = "agent";
    if (!d.agent) {
      const a = await client.createAgent(d.org!, "Veto Club Mediator");
      await persist({ agent: a.agentDid.value, credential: a.apiKey });
    }
    stage = "register";
    const wasm = await readFile(process.cwd() + "/contract/consensus.wasm");
    const hash = createHash("sha256").update(wasm).digest("hex");
    if (!d.contract) {
      const res = await tenant.contracts.register({ tail, version, wasm });
      await persist({ contract: res.contract_id, hash });
    }
    if (d.hash !== hash) throw Error("Version mismatch");
    stage = "fund";
    if (!d.funded) {
      await client.fundAgent(d.agent!, toBaseUnits(50));
      await persist({ funded: true });
    }
    stage = "grant";
    if (!d.granted || Date.now() - d.granted > 75 * 86400000) {
      await client.updateMemberDelegation(
        fanOutGrant<BoundGrant>(
          {
            grantee: d.agent!,
            contract_id: contractName(did),
            scopes: [],
            allowed_hosts: [],
          },
          ["decide"],
        ),
      );
      await persist({ granted: Date.now() });
    }
    stage = "verify";
    const roundtrip = await evaluate({
      prices: [2400, 800],
      order: [0, 1],
      times: 2,
      voters: [
        { scores: [3, 2], budget: null, free: [true, true] },
        { scores: [3, 2], budget: 900, free: [false, true] },
      ],
    });
    return { stage, contract: d.contract, org: d.org, ...roundtrip };
  } catch (e) {
    return {
      stage,
      error: (e instanceof Error ? e.message : "Request failed")
        .replace(/(?:t3n_key_|0x)[^\s]+|[A-Za-z0-9_=-]{35,}/g, "[redacted]")
        .slice(0, 270),
    };
  }
}
