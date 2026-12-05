// Meridian training page: real candidate training on the backend
// (specs/003-training-runs). Only the credits are a browser-side mock.

const byId = (id) => document.getElementById(id);
const pct = (value) => `${(value * 100).toFixed(1)}%`;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const colors = ["#83a9f3", "#68e4c2", "#efbd82", "#c58bf0"];
const creditsKey = "meridian-train-credits";
const freeCredits = 500;
const examplesPerDollar = 64; // Mock price: $1 per 64 example-sources.

let options;
let activeEvaluation;
let runs = [];
let busy = false;
const form = { capabilityId: "", sources: {}, trainingSize: 0, prior: 0 };

function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function api(path, body) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error?.message ?? `Request failed (${response.status})`,
    );
  }
  return data;
}

// ---------- credits (mocked) ----------

function credits() {
  const saved = Number(sessionStorage.getItem(creditsKey));
  return Number.isFinite(saved) && sessionStorage.getItem(creditsKey) !== null
    ? saved
    : freeCredits;
}

function setCredits(value) {
  sessionStorage.setItem(creditsKey, String(value));
}

function selectedSources() {
  return Object.entries(form.sources)
    .filter(([, source]) => source.included)
    .map(([organizationId, { dataVersionId }]) => ({
      organizationId,
      dataVersionId,
    }));
}

function cost() {
  return Math.ceil(
    (form.trainingSize * selectedSources().length) / examplesPerDollar,
  );
}

// ---------- setup ----------

function radios(target, name, items, current, onPick) {
  target.replaceChildren(
    ...items.map(({ value, title, detail }) => {
      const label = el("label", undefined, "choice");
      const input = el("input");
      input.type = "radio";
      input.name = name;
      input.checked = value === current;
      input.disabled = busy;
      input.addEventListener("change", () => onPick(value));
      const text = el("span");
      text.append(el("strong", title));
      if (detail) text.append(el("small", detail));
      label.append(input, text);
      return label;
    }),
  );
}

function capability() {
  return options.capabilities.find(({ id }) => id === form.capabilityId);
}

function resetSources() {
  const { dataVersions } = capability();
  form.sources = Object.fromEntries(
    options.organizations.map(({ id }) => [
      id,
      { included: true, dataVersionId: dataVersions[id].at(-1) },
    ]),
  );
}

function renderSources() {
  const { signals, dataVersions } = capability();
  byId("sources").replaceChildren(
    ...options.organizations.map((organization, index) => {
      const source = form.sources[organization.id];
      const row = el("div", undefined, "tr__source");
      row.style.setProperty("--tone", colors[index % colors.length]);
      row.classList.toggle("is-off", !source.included);

      const toggle = el("label", undefined, "tr__source-main");
      const box = el("input");
      box.type = "checkbox";
      box.checked = source.included;
      box.disabled = busy;
      box.addEventListener("change", () => {
        source.included = box.checked;
        render();
      });
      const text = el("span");
      text.append(
        el("strong", organization.name),
        el("small", `${organization.role} · ${signals[index]}`),
      );
      toggle.append(box, el("i", undefined, "tr__dot"), text);

      const picker = el("div", undefined, "tr__versions");
      for (const versionId of dataVersions[organization.id]) {
        const version = options.versions.find(({ id }) => id === versionId);
        const button = el("button", version.name.replace("Model ", "Data "));
        button.type = "button";
        button.title = version.description;
        button.disabled = busy || !source.included;
        button.setAttribute(
          "aria-pressed",
          String(source.dataVersionId === versionId),
        );
        button.addEventListener("click", () => {
          source.dataVersionId = versionId;
          render();
        });
        picker.append(button);
      }
      row.append(toggle, picker);
      return row;
    }),
  );
}

function render() {
  if (!options) return;
  radios(
    byId("capabilities"),
    "capability",
    options.capabilities.map(({ id, name, description }) => ({
      value: id,
      title: name,
      detail: description,
    })),
    form.capabilityId,
    (value) => {
      form.capabilityId = value;
      resetSources();
      loadActive();
      render();
    },
  );
  renderSources();
  radios(
    byId("sizes"),
    "size",
    options.sampleSizes.map((size) => ({
      value: size,
      title: size.toLocaleString("en-US"),
      detail: size === options.defaultSampleSize ? "Published" : undefined,
    })),
    form.trainingSize,
    (value) => {
      form.trainingSize = value;
      render();
    },
  );
  const priorNotes = { 0.5: "Sharper", 1: "Published", 2: "Smoother" };
  radios(
    byId("priors"),
    "prior",
    options.priors.map((prior) => ({
      value: prior,
      title: String(prior),
      detail: priorNotes[prior],
    })),
    form.prior,
    (value) => {
      form.prior = value;
      render();
    },
  );

  const sources = selectedSources().length;
  const price = cost();
  const balance = credits();
  byId("cost-sources").textContent =
    `${sources} / ${options.organizations.length}`;
  byId("cost-units").textContent = (form.trainingSize * sources).toLocaleString(
    "en-US",
  );
  byId("cost-benchmark").textContent = `${options.benchmarkSize} cases`;
  byId("cost-total").textContent = usd.format(price);
  byId("cost-balance").textContent = usd.format(balance);
  byId("credits").textContent = usd.format(balance);
  const problem = !sources
    ? "Include at least one data source."
    : price > balance
      ? "Not enough free credits for this run."
      : "";
  byId("hint").textContent = busy ? "" : problem;
  byId("start").disabled = busy || Boolean(problem);
  byId("start").textContent = busy ? "Training…" : "Start training";
}

// ---------- results ----------

function orgName(id) {
  return options.organizations.find((organization) => organization.id === id)
    ?.name;
}

function drawCurve(curve, sampleCount, reference) {
  const svg = byId("r-curve");
  const ns = "http://www.w3.org/2000/svg";
  const make = (tag, attributes, text) => {
    const shape = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes))
      shape.setAttribute(key, value);
    if (text) shape.textContent = text;
    return shape;
  };
  const left = 40;
  const right = 404;
  const top = 12;
  const bottom = 150;
  const low = 0.4;
  const high = 1;
  const steps = Math.max(1, curve.length - 1);
  const x = (index) => left + (index / steps) * (right - left);
  const y = (value) => bottom - ((value - low) / (high - low)) * (bottom - top);
  const shapes = [];
  for (const tick of [0.5, 0.7, 0.9]) {
    shapes.push(
      make("line", {
        x1: left,
        x2: right,
        y1: y(tick),
        y2: y(tick),
        class: "tr__grid",
      }),
      make(
        "text",
        {
          x: left - 6,
          y: y(tick) + 3,
          class: "tr__tick",
          "text-anchor": "end",
        },
        pct(tick).replace(".0", ""),
      ),
    );
  }
  if (reference !== undefined) {
    shapes.push(
      make("line", {
        x1: left,
        x2: right,
        y1: y(reference),
        y2: y(reference),
        class: "tr__ref",
      }),
      make(
        "text",
        {
          x: left + 6,
          y: y(reference) + 13,
          class: "tr__tick tr__tick--ref",
        },
        `Active published model ${pct(reference)}`,
      ),
    );
  }
  const points = curve.map(({ correct }, index) => [
    x(index),
    y(correct / sampleCount),
  ]);
  shapes.push(
    make("polyline", {
      points: points.map((point) => point.join(",")).join(" "),
      class: "tr__line",
    }),
  );
  curve.forEach(({ examples }, index) => {
    const [cx, cy] = points[index];
    shapes.push(
      make("circle", {
        cx,
        cy,
        r: index === curve.length - 1 ? 4.5 : 3,
        class: "tr__point",
      }),
      make(
        "text",
        { x: cx, y: 168, class: "tr__tick", "text-anchor": "middle" },
        examples >= 1000 ? `${examples / 1000}k` : String(examples),
      ),
    );
  });
  svg.replaceChildren(...shapes);
}

function showRun(run) {
  const { evaluation } = run;
  const total = evaluation.sampleCount;
  const accuracy = evaluation.fullCorrect / total;
  const capabilityName = options.capabilities.find(
    ({ id }) => id === run.capabilityId,
  )?.name;
  byId("result").hidden = false;
  byId("r-title").textContent = `${capabilityName} · candidate`;
  byId("r-config").textContent = [
    run.sources
      .map(
        ({ organizationId, dataVersionId }) =>
          `${orgName(organizationId)} (data ${dataVersionId.toUpperCase()})`,
      )
      .join(", "),
    `${run.trainingSize.toLocaleString("en-US")} examples`,
    `prior ${run.prior}`,
  ].join(" · ");
  byId("r-model").textContent = run.modelId.slice(0, 12);
  byId("r-model").title = run.modelId;
  byId("r-benchmark").textContent = evaluation.benchmarkId;
  byId("r-acc").textContent = pct(accuracy);
  byId("r-acc-sub").textContent =
    `${evaluation.fullCorrect} / ${total} correct`;
  byId("r-base").textContent = pct(evaluation.baselineCorrect / total);
  byId("r-time").textContent = `${run.durationMs} ms`;

  const active =
    activeEvaluation?.capabilityId === run.capabilityId
      ? activeEvaluation.fullCorrect / activeEvaluation.sampleCount
      : undefined;
  byId("r-active").textContent = active === undefined ? "—" : pct(active);
  byId("r-active-sub").textContent =
    active === undefined
      ? ""
      : `${accuracy >= active ? "+" : ""}${((accuracy - active) * 100).toFixed(1)} pts for this run`;

  drawCurve(run.curve, total, active);

  byId("r-method").textContent = evaluation.method;
  const shares = evaluation.allocations.map((allocation, index) => ({
    ...allocation,
    color: colors[index % colors.length],
  }));
  const split = byId("r-split");
  split.replaceChildren(
    ...shares
      .filter(({ shareBps }) => shareBps > 0)
      .map(({ shareBps, color }) => {
        const part = el("span");
        part.style.width = `${shareBps / 100}%`;
        part.style.background = color;
        return part;
      }),
  );
  byId("r-shares").replaceChildren(
    ...shares.map(({ organizationId, shareBps, withoutCorrect, color }) => {
      const item = el("li");
      const dot = el("i");
      dot.style.background = color;
      const included = run.sources.some(
        (source) => source.organizationId === organizationId,
      );
      item.append(
        dot,
        el(
          "span",
          included
            ? `${orgName(organizationId)} · without them ${pct(withoutCorrect / total)}`
            : `${orgName(organizationId)} · not included`,
        ),
        el("b", `${(shareBps / 100).toFixed(2)}%`),
      );
      return item;
    }),
  );

  // Only coalitions of the sources this run actually trained on.
  const included = new Set(
    run.sources.map(({ organizationId }) => organizationId),
  );
  const coalitions = evaluation.coalitions.filter(({ organizationIds }) =>
    organizationIds.every((id) => included.has(id)),
  );
  const best = Math.max(...coalitions.map(({ correct }) => correct));
  byId("r-coalitions").replaceChildren(
    ...coalitions
      .sort(
        (a, b) =>
          b.correct - a.correct ||
          b.organizationIds.length - a.organizationIds.length,
      )
      .map(({ organizationIds, correct }) => {
        const row = el("div", undefined, "tr__coalition");
        const bar = el("div", undefined, "tr__bar");
        const fill = el("span");
        fill.style.width = `${(correct / total) * 100}%`;
        if (correct === best) fill.classList.add("is-best");
        bar.append(fill);
        row.append(
          el(
            "span",
            organizationIds.map(orgName).join(" + ") || "No data (baseline)",
          ),
          bar,
          el("b", `${pct(correct / total)}`),
        );
        return row;
      }),
  );
  renderRuns(run.id);
}

function renderRuns(selectedId) {
  byId("run-count").textContent = runs.length
    ? `${runs.length} this session (kept in server memory)`
    : "";
  byId("runs").replaceChildren(
    ...(runs.length
      ? runs.map((run) => {
          const item = el("li");
          const button = el("button", undefined, "tr__run");
          button.type = "button";
          button.setAttribute("aria-current", String(run.id === selectedId));
          const capabilityName = options.capabilities.find(
            ({ id }) => id === run.capabilityId,
          )?.name;
          button.append(
            el(
              "strong",
              pct(run.evaluation.fullCorrect / run.evaluation.sampleCount),
            ),
            el("span", capabilityName),
            el(
              "small",
              `${run.sources.length} sources · ${run.trainingSize.toLocaleString("en-US")} examples · prior ${run.prior}`,
            ),
            el("time", new Date(run.createdAt).toLocaleTimeString()),
          );
          button.addEventListener("click", () => showRun(run));
          item.append(button);
          return item;
        })
      : [
          el(
            "li",
            "No runs yet. Configure a run and start training.",
            "muted small",
          ),
        ]),
  );
}

// ---------- backend ----------

function setError(message) {
  byId("error").hidden = !message;
  byId("error").textContent = message ?? "";
}

async function loadActive() {
  try {
    const state = await api("/api/state");
    const version = state.versions.find(
      ({ id }) => id === state.activeVersionId,
    );
    activeEvaluation = await api(
      `/api/evaluations?${new URLSearchParams({ capabilityId: form.capabilityId, versionId: state.activeVersionId })}`,
    );
    byId("active").textContent =
      `Active published model: ${version?.name ?? state.activeVersionId} · ${pct(activeEvaluation.fullCorrect / activeEvaluation.sampleCount)}`;
  } catch {
    activeEvaluation = undefined;
  }
}

async function start(event) {
  event.preventDefault();
  if (busy) return;
  const price = cost();
  busy = true;
  render();
  setError();
  try {
    const run = await api("/api/training-runs", {
      capabilityId: form.capabilityId,
      sources: selectedSources(),
      trainingSize: form.trainingSize,
      prior: form.prior,
    });
    setCredits(credits() - price);
    runs = [run, ...runs.filter(({ id }) => id !== run.id)];
    showRun(run);
  } catch (error) {
    setError(`Training failed: ${error.message}`);
  } finally {
    busy = false;
    render();
  }
}

async function boot() {
  byId("setup").addEventListener("submit", start);
  try {
    options = await api("/api/training/options");
    form.capabilityId = options.capabilities[0].id;
    form.trainingSize = options.defaultSampleSize;
    form.prior = options.defaultPrior;
    resetSources();
    byId("backend").textContent = "Live backend";
    byId("backend").classList.add("pill--live");
    await loadActive();
    runs = (await api("/api/training-runs")).runs;
    render();
    renderRuns(runs[0]?.id);
    if (runs[0]) showRun(runs[0]);
  } catch (error) {
    byId("backend").textContent = "Backend offline";
    byId("backend").classList.add("pill--warn");
    setError(
      `The Meridian backend is not reachable (${error.message}). Start it with npm start and reload.`,
    );
  }
}

boot();
