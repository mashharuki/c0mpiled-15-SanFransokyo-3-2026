import { runPrivateMatch } from "../psi/index.mjs";
import { proveInference } from "../zk/inference.mjs";

process.once(
  "message",
  async ({
    capabilityId,
    scenarioId,
    context,
    weights,
    receiverPrivateKeyPath,
    expectedPublicKey,
  }) => {
    try {
      const match = await runPrivateMatch({
        capabilityId,
        scenarioId,
        context,
        receiverPrivateKeyPath,
        expectedPublicKey,
      });
      if (!match.matched) {
        process.send({ matchReceipt: match.receipt, inferenceProof: null });
        return;
      }
      const inferenceProof = await proveInference({
        weights,
        context,
        signals: match.signals,
        salt: match.salt,
      });
      process.send({ matchReceipt: match.receipt, inferenceProof });
    } catch {
      process.send({ error: "The matching or proving worker failed." });
    }
  },
);
