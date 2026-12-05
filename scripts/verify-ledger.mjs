import { readFileSync } from "node:fs";
import { inspectLedger } from "../src/server/ledger.mjs";
import { verifyAuditProofs } from "../src/server/private-evidence.mjs";

const [file, expectedHead] = process.argv.slice(2);

if (!file) {
  console.error("Usage: node scripts/verify-ledger.mjs FILE [EXPECTED_HEAD]");
  process.exitCode = 2;
} else {
  try {
    const input = JSON.parse(readFileSync(file, "utf8"));
    const { valid, count, head, errors, signatures, privateProofs } =
      await verifyAuditProofs(
        inspectLedger(input.ledger ?? input, expectedHead),
      );
    console.log(
      JSON.stringify(
        { valid, count, head, errors, signatures, privateProofs },
        null,
        2,
      ),
    );
    if (!valid) process.exitCode = 1;
  } catch {
    console.error("The file could not be read as ledger JSON.");
    process.exitCode = 2;
  }
}
