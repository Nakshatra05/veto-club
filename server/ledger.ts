import { TenantClient, getNodeUrl } from "@terminal3/t3n-sdk";
import { authenticate } from "./identity.js";
import { digest } from "./store.js";
const tail = "veto_receipts";
export async function ledger() {
  const key = process.env.T3N_API_KEY;
  if (!key) throw Error("Missing tenant credential");
  const { client, did } = await authenticate(key);
  const tenant = new TenantClient({
    environment: "sandbox",
    baseUrl: getNodeUrl(),
    tenantDid: did,
    t3n: client,
  });
  return { client, did, tenant };
}
export async function prepare() {
  const { client, did, tenant } = await ledger();
  const balance = await client.getBalance();
  let stage = "tenant";
  try {
    await tenant.tenant.me().catch(async () => {
      await tenant.tenant.claim();
    });
    stage = "map";
    try {
      await tenant.maps.create({
        tail,
        visibility: "private",
        writers: { only: [] },
        readers: { only: [] },
      });
    } catch (e) {
      if (
        !/already exists|already in use|duplicate|already registered/i.test(
          String(e),
        )
      )
        throw e;
    }
    stage = "write";
    const value = digest("club-version:1");
    await tenant.maps.entrySet(tail, "version", value);
    stage = "read";
    const matched = (await tenant.maps.entryGet(tail, "version")) === value;
    return { did, matched, stage, balance: balance.available };
  } catch (e) {
    return {
      did,
      stage,
      balance: balance.available,
      error: String(e)
        .replace(/[0-9a-zA-Z_-]{40,}/g, "…")
        .slice(0, 330),
    };
  }
}
export async function commit(receipt: string, write: boolean) {
  const { tenant } = await ledger();
  const key = digest("key:" + receipt),
    value = digest("value:" + receipt);
  if (write) await tenant.maps.entrySet(tail, key, value);
  return (await tenant.maps.entryGet(tail, key)) === value;
}
// Only expose accounting quantities to authenticated operators. Omit notes,
// counterparties, private keys and SDK session details.
export async function usage() {
  const { client, did } = await ledger();
  const { balance, entries, next_cursor } = await client.getUsage({
    limit: 200,
    kinds: ["charge"],
  });
  return {
    did,
    network: "sandbox",
    asOf: new Date().toISOString(),
    availableBaseUnits: balance.available,
    morePages: next_cursor != null,
    charges: entries.map(({ seq_no, amount, timestamp_ms, direction }) => ({
      seq_no,
      amount,
      timestamp_ms,
      direction,
    })),
  };
}
