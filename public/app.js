const element = (id) => document.getElementById(id);
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const count = new Intl.NumberFormat("en-US");
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});
const palette = ["#68e4c2", "#83a9f3", "#efbd82"];

let state;
let evaluationRequest = 0;
let currentReceipt;
let lastRequest;
let pendingRequest;

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function feedback(id, message, tone = "") {
  const target = element(id);
  target.textContent = message;
  target.dataset.tone = tone;
}

function chip(target, message, variant) {
  target.className = variant
    ? `status-chip status-chip--${variant}`
    : "status-chip";
  target.textContent = message;
}

function options(id, values, label = (item) => item.name) {
  const select = element(id);
  const previous = select.value;
  const entries = values.map((item) => {
    const option = node("option", label(item));
    option.value = item.id;
    return option;
  });
  select.replaceChildren(...entries);
  if (values.some((item) => item.id === previous)) select.value = previous;
}

async function api(path, body) {
  const result = await fetch(path, {
    cache: "no-store",
    ...(body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  if (!result.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      `The workspace returned an unexpected response (HTTP ${result.status}).`,
    );
  }
  const payload = await result.json();
  if (!result.ok) {
    const error = new Error(
      payload.error?.message || `The request failed (HTTP ${result.status}).`,
    );
    error.status = result.status;
    throw error;
  }
  return payload;
}

const capability = () =>
  state.capabilities.find((item) => item.id === element("capability").value);
const versionName = (id) =>
  state.versions.find((item) => item.id === id)?.name ?? id;
const organizationName = (id) =>
  state.organizations.find((item) => item.id === id)?.name ?? id;
const capabilityName = (id) =>
  state.capabilities.find((item) => item.id === id)?.name ?? id;
const customerName = (id) =>
  state.customers.find((item) => item.id === id)?.name ?? id;
const price = (cents) => money.format(cents / 100);
const percent = (ratio) => `${(ratio * 100).toFixed(1)}%`;
const share = (bps) => `${(bps / 100).toFixed(2)}%`;
const points = (number) => `${number > 0 ? "+" : ""}${number.toFixed(1)} pp`;

function organizationColor(target, id) {
  const index = state.organizations.findIndex((entry) => entry.id === id);
  const color = state.organizations[index]?.color;
  target.style.setProperty(
    "--organization-color",
    typeof color === "string" && /^#[\da-f]{6}$/i.test(color)
      ? color
      : (palette[index] ?? palette[0]),
  );
}

function renderSnapshot() {
  element("snapshot-version").textContent = versionName(state.activeVersionId);
  element("snapshot-organizations").textContent = count.format(
    state.organizations.length,
  );
  element("snapshot-receipts").textContent = count.format(
    state.receipts.length,
  );
  element("snapshot-volume").textContent = price(
    state.receipts.reduce((total, receipt) => total + receipt.grossCents, 0),
  );
}

function renderVersion() {
  const selected = state.versions.find(
    (item) => item.id === element("version").value,
  );
  const active = selected.id === state.activeVersionId;
  element("activate-version").disabled = active || !state.audit.valid;
  element("activate-version").textContent = active
    ? "Currently active"
    : `Activate ${selected.name}`;
  element("version-caption").textContent = active
    ? selected.description
    : `${selected.description} Activation applies to future predictions.`;
  chip(
    element("evaluation-version"),
    active ? `${selected.name} · Active` : `${selected.name} · Preview`,
    active ? "good" : "",
  );
}

function benchmarkRow(label, ratio, accent = false) {
  const row = node("div", undefined, "benchmark-row");
  const meter = node(
    "div",
    undefined,
    accent ? "meter meter--accent" : "meter",
  );
  meter.setAttribute("aria-hidden", "true");
  const bar = node("span");
  bar.style.setProperty("--bar-width", percent(ratio));
  meter.append(bar);
  row.append(node("span", label), meter, node("strong", percent(ratio)));
  return row;
}

function renderEvaluation(model) {
  const baseline = model.baselineCorrect / model.sampleCount;
  const full = model.fullCorrect / model.sampleCount;
  element("benchmark").textContent =
    `${model.benchmarkId} · ${count.format(model.sampleCount)} synthetic held-out cases`;
  element("full-accuracy").textContent = percent(full);
  const gain = element("accuracy-gain");
  gain.textContent = `${points((full - baseline) * 100)} vs. baseline`;
  gain.classList.toggle("loss", full < baseline);
  element("benchmark-bars").replaceChildren(
    benchmarkRow("Baseline", baseline),
    benchmarkRow("Shared model", full, true),
  );
  element("coalition-scores").replaceChildren(
    ...model.coalitions.map((coalition) => {
      const row = node("tr");
      const name = coalition.organizationIds.length
        ? coalition.organizationIds.map(organizationName).join(" + ")
        : "Baseline";
      row.append(
        node("td", name),
        node("td", `${coalition.correct} / ${model.sampleCount}`),
        node("td", percent(coalition.correct / model.sampleCount)),
      );
      return row;
    }),
  );
  element("allocation-bar").replaceChildren(
    ...model.allocations
      .filter((item) => item.shareBps > 0)
      .map((item) => {
        const segment = node("span", undefined, "allocation-segment");
        segment.style.setProperty("--weight", item.shareBps);
        organizationColor(segment, item.organizationId);
        return segment;
      }),
  );
  element("allocation-list").replaceChildren(
    ...model.allocations.map((item) => {
      const row = node("li");
      const dot = node("span", undefined, "org-dot");
      organizationColor(dot, item.organizationId);
      const text = node("div");
      const signedPoints = points(
        (100 * item.shapleyUnits) / (6 * model.sampleCount),
      );
      text.append(
        node("strong", organizationName(item.organizationId)),
        node(
          "small",
          `${signedPoints} technical · ${percent(item.withoutCorrect / model.sampleCount)} accuracy without`,
        ),
      );
      row.append(
        dot,
        text,
        node("span", share(item.shareBps), "allocation-share"),
      );
      return row;
    }),
  );
}

async function loadEvaluation() {
  const request = ++evaluationRequest;
  const params = new URLSearchParams({
    capabilityId: capability().id,
    versionId: element("version").value,
  });
  const panels = element("evaluation-panels");
  panels.setAttribute("aria-busy", "true");
  feedback("evaluation-feedback", "Loading evaluation…");
  try {
    const result = await api(`/api/evaluations?${params}`);
    if (request !== evaluationRequest) return;
    panels.hidden = false;
    renderEvaluation(result);
    feedback("evaluation-feedback", "");
  } catch (error) {
    if (request !== evaluationRequest) return;
    panels.hidden = true;
    feedback("evaluation-feedback", error.message, "bad");
  } finally {
    if (request === evaluationRequest) panels.removeAttribute("aria-busy");
  }
}

function appendField(list, label, value, asCode = true) {
  const content = node("dd");
  content.append(asCode ? node("code", value) : value);
  list.append(node("dt", label), content);
}

function renderContributions() {
  const cards = state.contributions.map((contribution) => {
    const organization = state.organizations.find(
      (entry) => entry.id === contribution.organizationId,
    );
    const card = node("article", undefined, "panel contribution-card");
    const heading = node("div", undefined, "contribution-heading");
    const mark = node("span", organization?.initials ?? "?", "org-mark");
    mark.setAttribute("aria-hidden", "true");
    organizationColor(mark, contribution.organizationId);
    const identity = node("div");
    identity.append(
      node("strong", organization?.name ?? contribution.organizationId),
      node("small", organization?.role ?? contribution.type),
    );
    heading.append(mark, identity);
    const details = node("details", undefined, "details-block");
    const proof = node("dl", undefined, "proof-fields");
    const badge = node("span");
    chip(
      badge,
      contribution.verified ? "Signature verified" : "Signature invalid",
      contribution.verified ? "good" : "bad",
    );
    appendField(proof, "Artifact digest", contribution.artifactDigest);
    appendField(proof, "Commitment", contribution.commitment);
    appendField(proof, "Ed25519 signature", contribution.signature);
    appendField(proof, "Public key", contribution.publicKey);
    details.append(node("summary", "View contribution proof"), badge, proof);
    card.append(
      heading,
      node("h3", contribution.title),
      node("p", contribution.description),
      node(
        "p",
        `${contribution.capabilityIds.map(capabilityName).join(" · ")} · ${contribution.versionIds.map(versionName).join(", ")}`,
      ),
      details,
    );
    return card;
  });
  element("contribution-list").replaceChildren(...cards);
}

function renderUsageContext(updateScenarios = false) {
  const task = capability();
  const scenarioField = element("scenario");
  const customer = state.customers.find(
    (item) => item.id === element("customer").value,
  );
  if (updateScenarios) options("scenario", task.scenarios);
  const scenario = task.scenarios.find(
    (item) => item.id === scenarioField.value,
  );
  element("usage-context").textContent =
    `${task.name} · Active ${versionName(state.activeVersionId)}`;
  element("scenario-description").textContent = scenario?.description ?? "";
  const permitted = customer?.licenses.includes(task.id);
  const status = element("license-status");
  status.textContent = permitted
    ? "License allows this capability."
    : "License denies this capability.";
  status.dataset.tone = permitted ? "" : "warning";
  const quantity = element("quantity");
  element("usage-estimate").textContent =
    quantity.value && quantity.validity.valid
      ? price(task.unitPriceCents * Number(quantity.value))
      : "—";
}

function payoutRow(label, cents, className) {
  const row = node("li", undefined, className);
  row.append(node("span", label), node("strong", price(cents)));
  return row;
}

function renderInferenceEvidence(evidence) {
  const section = node("section", undefined, "receipt-evidence");
  section.setAttribute("aria-label", "Inference evidence");
  if (!evidence?.matchReceipt?.matched || !evidence.inferenceProof) {
    section.append(node("p", "Historical receipt · ledger evidence only"));
    return section;
  }

  const { context, matchReceipt, inferenceProof } = evidence;
  const steps = node("ul", undefined, "receipt-evidence-steps");
  for (const label of ["PSI match verified", "ZK inference verified"]) {
    steps.append(node("li", label, "status-chip status-chip--good"));
  }
  const details = node("details", undefined, "details-block");
  const publicInputs = node("dl", undefined, "receipt-proof");
  for (const [label, value] of [
    ["Matching", matchReceipt.protocol],
    ["Proof", inferenceProof.scheme],
    ["Request context", context],
    ["Input commitment", matchReceipt.inputCommitment],
  ]) {
    if (value) appendField(publicInputs, label, value);
  }
  const download = node(
    "a",
    "Download full audit evidence",
    "receipt-evidence-link",
  );
  download.href = "/api/audit/export";
  details.append(
    node("summary", "View verification details"),
    publicInputs,
    node(
      "p",
      "The designated receiver signs the match. The proof checks the risk class from the committed features and published model.",
      "panel-note",
    ),
    download,
  );
  section.append(steps, details);
  return section;
}

function renderReceipt(receipt) {
  currentReceipt = receipt;
  element("receipt-subtitle").textContent =
    `${capabilityName(receipt.capabilityId)} · ${versionName(receipt.versionId)}`;
  const content = element("receipt-content");
  content.className = "";
  const result = node("div", undefined, "receipt-result");
  const prediction = node("div");
  const risk = receipt.prediction.risk === "high" ? "High risk" : "Low risk";
  prediction.append(node("strong", risk));
  if (
    !receipt.privateEvidence &&
    Number.isFinite(receipt.prediction.probability)
  ) {
    prediction.append(
      node(
        "small",
        `${percent(receipt.prediction.probability)} estimated probability of an adverse outcome`,
      ),
    );
  }
  result.append(
    prediction,
    node("span", price(receipt.grossCents), "receipt-total"),
  );
  const payouts = node("ul", undefined, "receipt-payouts");
  const contributors = receipt.payouts.filter(
    (item) => item.kind === "contributor",
  );
  const fixed = receipt.payouts.filter((item) => item.kind !== "contributor");
  payouts.append(
    ...fixed.map((item) => {
      const label =
        item.kind === "compute" ? "Compute & hosting" : "Platform fee";
      return payoutRow(`${label} · ${item.name}`, item.cents);
    }),
  );
  payouts.append(
    payoutRow(
      "Contributor pool",
      contributors.reduce((total, item) => total + item.cents, 0),
      "payout-subtotal",
    ),
  );
  payouts.append(
    ...contributors.map((item) =>
      payoutRow(
        `${item.name} · ${share(item.shareBps)}`,
        item.cents,
        "payout-contributor",
      ),
    ),
  );
  const details = node("details", undefined, "details-block");
  const proof = node("dl", undefined, "receipt-proof");
  const task = state.capabilities.find(
    (item) => item.id === receipt.capabilityId,
  );
  const scenario =
    task?.scenarios.find((item) => item.id === receipt.scenarioId)?.name ??
    receipt.scenarioId;
  for (const [label, value] of [
    ["Receipt", receipt.id],
    ["Customer", customerName(receipt.customerId)],
    ["Scenario", scenario],
    ["Quantity", `${receipt.quantity} × ${price(receipt.unitPriceCents)}`],
    ["Benchmark", receipt.benchmarkId],
    ["Evaluation", receipt.evaluationId],
    ["Policy", receipt.policyId],
    ["Recorded", date.format(new Date(receipt.createdAt))],
  ]) {
    appendField(proof, label, value);
  }
  details.append(node("summary", "Receipt references"), proof);
  content.replaceChildren(
    result,
    renderInferenceEvidence(receipt.privateEvidence),
    payouts,
    details,
  );
}

function renderHistory() {
  element("history-empty").hidden = state.receipts.length > 0;
  element("receipt-history").replaceChildren(
    ...state.receipts.map((receipt) => {
      const row = node("li");
      const button = node("button", undefined, "history-button");
      button.type = "button";
      const text = node("span");
      text.append(
        node(
          "strong",
          `${capabilityName(receipt.capabilityId)} · ${versionName(receipt.versionId)}`,
        ),
        node(
          "small",
          `${customerName(receipt.customerId)} · ${date.format(new Date(receipt.createdAt))}`,
        ),
      );
      button.append(text, node("span", price(receipt.grossCents)));
      button.addEventListener("click", () => {
        renderReceipt(receipt);
        element("receipt").focus({ preventScroll: true });
        element("receipt").scrollIntoView({ block: "center" });
      });
      row.append(button);
      return row;
    }),
  );
}

function renderLedgerSummary(result) {
  state.audit = { valid: result.valid, count: result.count, head: result.head };
  element("ledger-summary").textContent =
    `${count.format(result.count)} ${result.count === 1 ? "event" : "events"} in the local ledger`;
  element("audit-head").textContent = result.head || "No checkpoint";
  chip(
    element("audit-chip"),
    result.valid ? "Chain valid" : "Integrity error",
    result.valid ? "good" : "bad",
  );
  renderVersion();
}

function renderAuditProof(result) {
  const signatureList = node("ul", undefined, "proof-list");
  for (const signature of result.signatures) {
    const contribution = state.contributions.find(
      (entry) => entry.id === signature.contributionId,
    );
    const name = contribution?.title ?? signature.contributionId;
    signatureList.append(
      node(
        "li",
        `${name} · ${signature.valid ? "Signature valid" : "Signature invalid"}`,
        signature.valid ? "proof-good" : "proof-bad",
      ),
    );
  }
  const details = node("details", undefined, "details-block");
  const events = node("ol", undefined, "audit-events");
  for (const event of result.events) {
    const summary =
      event.type === "version.activated"
        ? "Version activated"
        : "Usage settled";
    const row = node(
      "li",
      `${summary} · ${date.format(new Date(event.timestamp))} · `,
    );
    row.append(node("code", event.hash));
    events.append(row);
  }
  details.append(node("summary", "View event hashes"), events);
  element("audit-proof").replaceChildren(signatureList, details);
}

function clearAuditProof() {
  element("audit-proof").replaceChildren();
  feedback("audit-feedback", "");
}

async function refreshState() {
  const updated = await api("/api/state");
  state = updated;
  renderSnapshot();
  renderUsageContext();
  renderLedgerSummary(updated.audit);
  renderHistory();
  renderContributions();
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const parts = crypto.getRandomValues(new Uint8Array(16));
  parts[6] = (parts[6] & 15) | 64;
  parts[8] = (parts[8] & 63) | 128;
  const bytes = [...parts].map((byte) => byte.toString(16).padStart(2, "0"));
  return [
    bytes.slice(0, 4),
    bytes.slice(4, 6),
    bytes.slice(6, 8),
    bytes.slice(8, 10),
    bytes.slice(10),
  ]
    .map((part) => part.join(""))
    .join("-");
}

function usageBody() {
  const body = {
    customerId: element("customer").value,
    capabilityId: capability().id,
    expectedVersionId: state.activeVersionId,
    scenarioId: element("scenario").value,
    quantity: Number(element("quantity").value),
  };
  const key = JSON.stringify(body);
  if (pendingRequest?.key !== key)
    pendingRequest = { key, body: { requestId: uuid(), ...body } };
  return pendingRequest.body;
}

async function submitUsage(body) {
  const submit = element("usage-form").querySelector("button[type=submit]");
  if (submit.disabled) return;
  const replay = element("replay-usage");
  submit.disabled = true;
  replay.disabled = true;
  feedback(
    "usage-feedback",
    "Checking the license, matching private records, and verifying the inference proof. This may take a moment…",
  );
  try {
    const { receipt, replayed, audit } = await api("/api/usage", body);
    lastRequest = body;
    pendingRequest = undefined;
    if (!state.receipts.some((entry) => entry.id === receipt.id))
      state.receipts.unshift(receipt);
    if (audit.head !== state.audit.head) clearAuditProof();
    renderLedgerSummary(audit);
    renderReceipt(receipt);
    renderSnapshot();
    renderHistory();
    feedback(
      "usage-feedback",
      replayed
        ? "Request replayed. No new settlement was recorded."
        : "Verified prediction and settlement recorded.",
      "good",
    );
  } catch (error) {
    if (error.status && error.status < 500) pendingRequest = undefined;
    feedback(
      "usage-feedback",
      error.status === 422
        ? `${error.message} No settlement was recorded.`
        : error.message,
      "bad",
    );
    if (error.status === 409) {
      try {
        await refreshState();
      } catch {
        feedback(
          "usage-feedback",
          `${error.message} Reload to refresh the workspace.`,
          "bad",
        );
      }
    }
  } finally {
    submit.disabled = false;
    replay.disabled = false;
    replay.hidden = lastRequest === undefined;
  }
}

async function activateVersion() {
  const button = element("activate-version");
  button.disabled = true;
  feedback("version-feedback", "Activating version…");
  try {
    const result = await api("/api/versions/activate", {
      versionId: element("version").value,
      expectedVersionId: state.activeVersionId,
    });
    state.activeVersionId = result.activeVersionId;
    clearAuditProof();
    renderLedgerSummary(result.audit);
    renderSnapshot();
    renderUsageContext();
    feedback(
      "version-feedback",
      `${versionName(result.activeVersionId)} is active for new predictions.`,
      "good",
    );
  } catch (error) {
    feedback("version-feedback", error.message, "bad");
    if (error.status === 409) {
      try {
        await refreshState();
      } catch {
        feedback(
          "version-feedback",
          `${error.message} Reload to refresh the workspace.`,
          "bad",
        );
      }
    }
  } finally {
    renderVersion();
  }
}

async function verifyAudit() {
  const button = element("verify-audit");
  button.disabled = true;
  feedback(
    "audit-feedback",
    "Verifying signatures, inference proofs, and ledger hashes…",
  );
  try {
    const result = await api("/api/audit");
    renderLedgerSummary(result);
    renderAuditProof(result);
    const proof = result.privateProofs;
    const valid =
      result.valid &&
      result.signatures.every((signature) => signature.valid) &&
      !proof?.failed;
    const summary = proof
      ? ` Verified inference proofs: ${count.format(proof.verified)}.${proof.legacy ? ` Historical receipts checked against the ledger: ${count.format(proof.legacy)}.` : ""}`
      : "";
    const message = valid
      ? `Audit verified. Event hashes and signatures match.${summary}`
      : result.errors.join(" ") ||
        "A signature or inference proof failed verification.";
    feedback("audit-feedback", message, valid ? "good" : "bad");
  } catch (error) {
    feedback("audit-feedback", error.message, "bad");
  } finally {
    button.disabled = false;
  }
}

async function boot() {
  const load = element("load-feedback");
  const retry = element("reload-workspace");
  load.hidden = false;
  retry.hidden = true;
  feedback("load-feedback", "Loading consortium workspace…");
  try {
    state = await api("/api/state");
    element("consortium-name").textContent = state.consortium.name;
    options("capability", state.capabilities);
    options("version", state.versions);
    element("version").value = state.activeVersionId;
    options("customer", state.customers);
    const permitted = state.customers.find((item) =>
      item.licenses.includes(capability().id),
    );
    if (permitted) element("customer").value = permitted.id;
    renderUsageContext(true);
    renderLedgerSummary(state.audit);
    renderSnapshot();
    renderContributions();
    renderHistory();
    if (!currentReceipt && state.receipts[0]) renderReceipt(state.receipts[0]);
    element("workspace").hidden = false;
    load.hidden = true;
    await loadEvaluation();
    if (window.location.hash)
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  } catch (error) {
    feedback("load-feedback", error.message, "bad");
    retry.hidden = false;
  }
}

function updateCurrentLink() {
  const current = window.location.hash;
  for (const link of document.querySelectorAll(".primary-nav a")) {
    if (link.getAttribute("href") === current)
      link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

element("capability").addEventListener("change", () => {
  renderUsageContext(true);
  feedback("usage-feedback", "");
  void loadEvaluation();
});
element("version").addEventListener("change", () => {
  feedback("version-feedback", "");
  renderVersion();
  void loadEvaluation();
});
element("activate-version").addEventListener("click", activateVersion);
element("usage-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void submitUsage(usageBody());
});
element("customer").addEventListener("change", () => {
  renderUsageContext();
  feedback("usage-feedback", "");
});
element("scenario").addEventListener("change", () => renderUsageContext());
element("quantity").addEventListener("input", () => renderUsageContext());
element("replay-usage").addEventListener("click", () => {
  if (lastRequest) void submitUsage(lastRequest);
});
element("verify-audit").addEventListener("click", verifyAudit);
element("reload-workspace").addEventListener("click", boot);
window.addEventListener("hashchange", updateCurrentLink);
updateCurrentLink();
void boot();
