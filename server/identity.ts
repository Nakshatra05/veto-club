import {
  T3nClient,
  loadWasmComponent,
  createEthAuthInput,
  eth_get_address,
  metamask_sign,
  fetchTrustedManifest,
  setEnvironment,
} from "@terminal3/t3n-sdk";
import { digest } from "./store.js";
setEnvironment("sandbox");
export async function authenticate(key: string) {
  const address = eth_get_address(key);
  const client = new T3nClient({
    wasmComponent: await loadWasmComponent(),
    trustAnchor: await fetchTrustedManifest("sandbox"),
    handlers: { EthSign: metamask_sign(address, undefined, key) },
  });
  await client.handshake();
  const did = (await client.authenticate(createEthAuthInput(address))).value;
  if (!did.startsWith("did:t3n:")) throw Error("Identity unavailable");
  return { client, did };
}
export async function identify(token: string) {
  const { did } = await authenticate("0x" + digest("device:" + token));
  return did;
}
