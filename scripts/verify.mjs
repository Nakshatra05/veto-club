import { createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
const cert = JSON.parse(readFileSync(process.argv[2], "utf8"));
// Independently pinned public signing key of the hosted service.
const pin =
  process.argv[3] ||
  "MCowBQYDK2VwAyEA6xo8MqdREYE/6qkAFm35bfGOo77MQsX4oe/uY+NRxAU=";
const pub = createPublicKey({
  key: Buffer.from(pin, "base64"),
  format: "der",
  type: "spki",
});
if (
  cert.key !== pin ||
  !verify(
    null,
    Buffer.from(cert.payload),
    pub,
    Buffer.from(cert.signature, "base64"),
  )
)
  throw Error("Invalid signature");
console.log("Valid signed application record", JSON.parse(cert.payload));
