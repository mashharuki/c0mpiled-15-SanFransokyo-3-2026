import { fork, spawnSync } from "node:child_process";
import { createHash, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyPrivateMatchReceipt } from "../psi/index.mjs";
import { verifyInference } from "../zk/inference.mjs";

const protocolVersion = "converge-private-usage-v1";

export function configurePrivateEvidence(ledgerPath) {
  const configuredPrivate = process.env.PSI_RECEIPT_PRIVATE_KEY_PATH;
  const configuredPublic = process.env.PSI_RECEIPT_PUBLIC_KEY_PATH;
  if (Boolean(configuredPrivate) !== Boolean(configuredPublic)) {
    throw new Error(
      "Configure both the PSI receiver private-key path and the trusted public-key path.",
    );
  }

  const receiverPrivateKeyPath = resolve(
    configuredPrivate ?? `${ledgerPath}.psi-signer.pem`,
  );
  const receiverPublicKey = configuredPublic
    ? readFileSync(resolve(configuredPublic), "utf8")
    : spawnSync(
        process.execPath,
        [
          fileURLToPath(new URL("./psi-keygen.mjs", import.meta.url)),
          receiverPrivateKeyPath,
        ],
        { encoding: "utf8", timeout: 5_000 },
      );
  if (typeof receiverPublicKey !== "string" && receiverPublicKey.status !== 0) {
    throw new Error("Could not initialize the local PSI receiver key.");
  }
  const key = createPublicKey(
    typeof receiverPublicKey === "string"
      ? receiverPublicKey
      : receiverPublicKey.stdout,
  );
  if (key.asymmetricKeyType !== "ed25519")
    throw new Error("Invalid PSI receiver public key.");

  return {
    receiverPrivateKeyPath,
    proofPolicy: {
      id: protocolVersion,
      receiverPublicKey: key.export({ type: "spki", format: "pem" }),
    },
  };
}

export function contextForUsage(usage, release, published) {
  const fields = [
    release.proofPolicy.id,
    usage.requestId,
    usage.customerId,
    usage.capabilityId,
    usage.scenarioId,
    usage.quantity,
    release.versionId,
    release.policy.id,
    published.unitPriceCents,
    published.evaluation.id,
    published.modelFingerprint,
    release.proofPolicy.receiverPublicKey,
  ];
  return createHash("sha256")
    .update(JSON.stringify(fields))
    .digest("hex")
    .slice(0, 60);
}

export function runProofWorker(payload) {
  const worker = fork(new URL("./private-worker.mjs", import.meta.url), [], {
    execArgv: [],
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });

  return new Promise((resolveResult, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("The private computation timed out."));
      worker.kill();
    }, 35_000);
    worker.once("message", (result) => {
      clearTimeout(timer);
      worker.kill();
      if (result?.error) reject(new Error(result.error));
      else resolveResult(result);
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once("exit", () => {
      clearTimeout(timer);
      reject(new Error("The private computation ended prematurely."));
    });
    worker.send(payload, (error) => {
      if (!error) return;
      clearTimeout(timer);
      worker.kill();
      reject(error);
    });
  });
}

export async function inspectPrivateResult(
  result,
  context,
  release,
  published,
) {
  const proofPolicy = release?.proofPolicy;
  if (
    ![protocolVersion, "meridian-private-usage-v1"].includes(proofPolicy?.id) ||
    typeof proofPolicy.receiverPublicKey !== "string" ||
    proofPolicy.receiverPublicKey.length === 0
  ) {
    return { valid: false };
  }
  const options = { weights: published.weights, context };
  const { matchReceipt, inferenceProof } = result ?? {};
  const matchValid = await verifyPrivateMatchReceipt(
    matchReceipt,
    context,
    proofPolicy.receiverPublicKey,
  );
  if (!matchValid) return { valid: false };
  if (matchReceipt.matched === false && inferenceProof === null) {
    return { valid: true, matched: false };
  }
  if (
    matchReceipt.matched !== true ||
    !["high", "low"].includes(inferenceProof?.risk) ||
    !(await verifyInference(inferenceProof, {
      ...options,
      inputCommitment: matchReceipt.inputCommitment,
    }))
  ) {
    return { valid: false };
  }
  return { valid: true, matched: true, risk: inferenceProof.risk };
}

export async function verifyAuditProofs(audit) {
  const privateProofs = { verified: 0, legacy: 0, failed: 0 };
  if (!audit.valid) return { ...audit, privateProofs };

  const errors = [...audit.errors];
  let release;
  for (const event of audit.events) {
    if (event.type === "version.activated") {
      release = event.payload;
      continue;
    }

    const receipt = event.payload;
    if (!release?.proofPolicy && !receipt.privateEvidence) {
      privateProofs.legacy += 1;
      continue;
    }
    try {
      const evidence = receipt.privateEvidence;
      const published = release.assessments.find(
        ({ capabilityId }) => capabilityId === receipt.capabilityId,
      );
      const context = contextForUsage(receipt, release, published);
      const result = await inspectPrivateResult(
        evidence,
        context,
        release,
        published,
      );
      if (
        context !== evidence.context ||
        !result.matched ||
        result.risk !== receipt.prediction.risk
      ) {
        throw new Error("Invalid private inference.");
      }
      privateProofs.verified += 1;
    } catch {
      privateProofs.failed += 1;
      errors.push(
        `Event ${event.index} failed private inference verification.`,
      );
    }
  }

  return { ...audit, valid: errors.length === 0, errors, privateProofs };
}
