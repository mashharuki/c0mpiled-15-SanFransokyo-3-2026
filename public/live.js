const byId = (id) => document.getElementById(id);
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
async function load(path) {
  const response = await fetch(path, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Workspace request failed");
  return response.json();
}
function item(target, text) {
  const li = document.createElement("li");
  li.textContent = text;
  byId(target).append(li);
}
async function loadState() {
  try {
    const state = await load("/api/state");
    if (!state.audit.valid) throw new Error("Invalid ledger");
    byId("version").textContent = `Active model · ${state.activeVersionId}`;
    for (const capability of state.capabilities)
      item(
        "capabilities",
        `${capability.name} · ${dollars.format(capability.unitPriceCents / 100)} per prediction`,
      );
    const latest = state.receipts[0];
    byId("receipt").textContent = latest
      ? `${dollars.format(latest.grossCents / 100)} simulated USD · ${latest.capabilityId} · receipt ${latest.id}`
      : "No settlements recorded.";
    byId("workspace").hidden = false;
    byId("status").textContent =
      `${state.receipts.length} recorded receipts · ${state.audit.count} ledger events`;
  } catch {
    byId("status").textContent =
      "Published model and settlement data are unavailable. Reload to retry.";
  }
}
async function loadHistory() {
  try {
    const { runs } = await load("/api/training-runs");
    for (const run of runs.slice(0, 5))
      item(
        "runs",
        `${run.capabilityId} · ${run.trainingSize} examples · ${run.modelId.slice(0, 12)}`,
      );
    byId("history").textContent = runs.length
      ? `Showing ${Math.min(5, runs.length)} of ${runs.length} saved runs.`
      : "No candidate runs yet.";
  } catch {
    byId("history").textContent =
      "Training history is unavailable. Reload to retry.";
  }
}
loadState();
loadHistory();
