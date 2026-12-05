import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const path = process.argv[2];
mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
try {
  const { privateKey } = generateKeyPairSync("ed25519");
  writeFileSync(path, privateKey.export({ type: "pkcs8", format: "pem" }), {
    flag: "wx",
    mode: 0o600,
    flush: true,
  });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
const key = createPrivateKey(readFileSync(path));
process.stdout.write(
  createPublicKey(key).export({ type: "spki", format: "pem" }),
);
