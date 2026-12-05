import {
  createHash,
  generateKeyPairSync,
  randomUUID,
  sign,
  verify,
} from "node:crypto";
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { receiptMatchesRelease } from "./economics.mjs";

const schemaVersion = 1;
const eventTypes = new Set(["version.activated", "usage.settled"]);

function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

function digest(value) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function signContributions(manifests) {
  const keys = new Map();
  return manifests.map((manifest) => {
    if (!keys.has(manifest.organizationId)) {
      keys.set(manifest.organizationId, generateKeyPairSync("ed25519"));
    }
    const { privateKey, publicKey } = keys.get(manifest.organizationId);
    const commitment = digest(manifest);
    return {
      ...manifest,
      commitment,
      signature: sign(
        null,
        Buffer.from(commitment, "hex"),
        privateKey,
      ).toString("base64"),
      publicKey: publicKey.export({ type: "spki", format: "pem" }),
    };
  });
}

function signedManifestValid(record) {
  if (!record || typeof record !== "object") return false;
  const { commitment, signature, publicKey, ...manifest } = record;
  try {
    return (
      digest(manifest) === commitment &&
      verify(
        null,
        Buffer.from(commitment, "hex"),
        publicKey,
        Buffer.from(signature, "base64"),
      )
    );
  } catch {
    return false;
  }
}

function checkEvents(events, contributionRoot) {
  let previousHash = null;
  let release;
  const usedRequestIds = new Set();
  for (const [index, record] of events.entries()) {
    if (!record || typeof record !== "object") {
      return `Event ${index} is missing or malformed.`;
    }
    const { hash, ...event } = record;
    if (
      event.index !== index ||
      !eventTypes.has(event.type) ||
      typeof event.timestamp !== "string" ||
      typeof event.payload !== "object" ||
      event.payload === null ||
      event.previousHash !== previousHash ||
      digest(event) !== hash
    ) {
      return `Event ${index} failed hash or sequence verification.`;
    }
    if (
      index === 0 &&
      (event.type !== "version.activated" ||
        event.payload.contributionRoot !== contributionRoot)
    ) {
      return "Contribution records do not match the first event.";
    }
    if (event.type === "version.activated") {
      release = event.payload;
    } else {
      try {
        if (
          usedRequestIds.has(event.payload.requestId) ||
          !receiptMatchesRelease(event.payload, release)
        ) {
          return `Event ${index} failed settlement reconciliation.`;
        }
      } catch {
        return `Event ${index} refers to malformed settlement terms.`;
      }
      usedRequestIds.add(event.payload.requestId);
    }
    previousHash = hash;
  }
  return null;
}

export function inspectLedger(ledger, expectedHead) {
  const errors = [];
  if (
    ledger?.schemaVersion !== schemaVersion ||
    !Array.isArray(ledger.contributions) ||
    ledger.contributions.length === 0 ||
    !Array.isArray(ledger.events) ||
    ledger.events.length === 0
  ) {
    return {
      valid: false,
      count: 0,
      head: null,
      errors: ["Missing or unreadable ledger data."],
      signatures: [],
      events: [],
    };
  }

  const { contributions, events } = ledger;
  const signatures = contributions.map((record) => ({
    contributionId: typeof record?.id === "string" ? record.id : null,
    valid: signedManifestValid(record),
  }));
  if (signatures.some(({ valid }) => !valid)) {
    errors.push("At least one contribution signature is invalid.");
  }
  const chainError = checkEvents(events, digest(contributions));
  if (chainError) errors.push(chainError);
  const head = events.at(-1)?.hash ?? null;
  if (expectedHead !== undefined && head !== expectedHead) {
    errors.push("Ledger head differs from the trusted checkpoint.");
  }

  return {
    valid: errors.length === 0,
    count: events.length,
    head,
    errors,
    signatures,
    events,
  };
}

function appendEvent(ledger, type, payload) {
  const timestamp = new Date().toISOString();
  const event = {
    index: ledger.events.length,
    type,
    timestamp,
    previousHash: ledger.events.at(-1)?.hash ?? null,
    payload,
  };
  const record = { ...event, hash: digest(event) };
  return { ...ledger, events: [...ledger.events, record] };
}

function readLedger(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function replaceLedger(path, ledger) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(ledger, null, 2)}\n`, {
      mode: 0o600,
      flag: "wx",
      flush: true,
    });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

export function createLedger(path, initialActivation, manifests) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const lockPath = `${path}.lock`;
  let checkpoint;

  function withWriteLock(action) {
    const lock = openSync(lockPath, "wx", 0o600);
    try {
      return action();
    } finally {
      closeSync(lock);
      rmSync(lockPath);
    }
  }

  if (readLedger(path) === undefined) {
    withWriteLock(() => {
      if (readLedger(path) !== undefined) return;
      const contributions = signContributions(manifests);
      const initial = appendEvent(
        { schemaVersion, contributions, events: [] },
        "version.activated",
        { ...initialActivation, contributionRoot: digest(contributions) },
      );
      replaceLedger(path, initial);
    });
  }

  function read() {
    const ledger = readLedger(path);
    const audit = inspectLedger(ledger);
    if (
      audit.valid &&
      checkpoint &&
      !audit.events.some(({ hash }) => hash === checkpoint)
    ) {
      audit.valid = false;
      audit.errors.push("Ledger diverged from the running checkpoint.");
    }
    if (audit.valid) checkpoint = audit.head;
    return { ledger, audit };
  }

  function transact(action) {
    return withWriteLock(() => {
      const current = read();
      const result = action(current);
      if (!result.event) return { ...result, audit: current.audit };
      const { type, payload } = result.event;
      const ledger = appendEvent(current.ledger, type, payload);
      const audit = inspectLedger(ledger);
      if (!audit.valid)
        throw new Error("Failed to verify proposed ledger event.");
      replaceLedger(path, ledger);
      checkpoint = audit.head;
      return { ...result, audit };
    });
  }

  read();
  return { read, transact };
}
