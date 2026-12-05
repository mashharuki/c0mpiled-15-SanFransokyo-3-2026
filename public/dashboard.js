// Converge dashboard: EV battery-degradation storyline.
// Everything here is a self-contained, client-side simulation with fictional
// data. Participants are illustrative; no real arrangement is implied.

const $ = (id) => document.getElementById(id);
const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });
const percent = (value) => `${(value * 100).toFixed(1)}%`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const me = "toyota"; // Logged-in demo account.
const trainingMs = 16_000; // Demo length; the simulated clock runs faster.
const minutesPerRound = 14;
const usdPerMillionTokens = 20;
const packs = [250, 500, 1_000];

// ---------- participants (fictional data) ----------

const members = [
  {
    id: "toyota",
    name: "Toyota",
    role: "Vehicle manufacturer",
    color: "#f08a8a",
    file: "fleet_operating_data.parquet",
    records: 4_800_000,
    bytes: 1_200_000_000,
    signals: [
      "Driving & charging patterns",
      "Vehicle battery performance",
      "Warranty claims",
    ],
    question:
      "Which vehicles in our fleet are most at risk of accelerated battery degradation, and what should we change?",
    answer:
      "Vehicles combining sustained high-load driving with repeated DC fast charging above 35 °C ambient show elevated degradation risk (est. 2.8× fleet average). Review charging-management parameters for that profile and prioritise monitoring of the 1,240 matching vehicles.",
    actions: [
      "Flag at-risk vehicles",
      "Update charging software",
      "Prioritise inspections",
    ],
  },
  {
    id: "bosch",
    name: "Bosch",
    role: "Electronics supplier",
    color: "#83a9f3",
    file: "bms_sensor_diagnostics.parquet",
    records: 12_400_000,
    bytes: 2_100_000_000,
    uploaded: "2 days ago",
    signals: ["Sensor calibration", "BMS diagnostics", "Sensor fault patterns"],
    question:
      "Could sensor inaccuracies be contributing to the degradation? Which sensor behaviours should we investigate?",
    answer:
      "Temperature-sensor drift above 1.5 °C under high load correlates with elevated degradation risk: the BMS under-reports cell temperature and delays thermal derating. Investigate calibration stability under that operating profile.",
    actions: [
      "Re-check calibration",
      "Update diagnostic firmware",
      "Improve sensor design",
    ],
  },
  {
    id: "catl",
    name: "CATL",
    role: "Battery manufacturer",
    color: "#68e4c2",
    file: "cell_degradation_curves.parquet",
    records: 860_000,
    bytes: 640_000_000,
    uploaded: "yesterday",
    signals: [
      "Degradation curves",
      "Charge/discharge profiles",
      "Thermal sensitivity",
    ],
    question:
      "Which operating conditions are associated with accelerated degradation, and how can we improve our cells?",
    answer:
      "Capacity fade accelerates when cells cycle above 45 °C during fast charging, a condition made more frequent by delayed derating. Review cell thermal tolerance and charging-cycle limits for this profile.",
    actions: [
      "Revise thermal tolerance",
      "Optimise charge curves",
      "Update lifetime models",
    ],
  },
  {
    id: "infineon",
    name: "Infineon",
    role: "Semiconductor supplier",
    color: "#efbd82",
    file: "power_semis_thermal.parquet",
    records: 2_300_000,
    bytes: 410_000_000,
    uploaded: "3 hours ago",
    signals: [
      "Semiconductor thermals",
      "Conversion efficiency",
      "Electrical stress",
    ],
    question:
      "Could power-electronics behaviour contribute to the thermal and degradation patterns? How should we improve?",
    answer:
      "Inverter conversion losses rise under peak load near the battery pack, adding measurable thermal stress during the same high-risk profile. Investigate conversion efficiency and semiconductor thermal performance at peak load.",
    actions: [
      "Analyse peak-load losses",
      "Improve thermal design",
      "Optimise switching efficiency",
    ],
  },
];
const memberById = Object.fromEntries(members.map((m) => [m.id, m]));

const factors = [
  ["High cell temperature", "catl"],
  ["Fast charging under high load", "toyota"],
  ["Temperature-sensor drift", "bosch"],
  ["Peak-load conversion losses", "infineon"],
];

// ---------- synthetic evaluation + exact Shapley attribution ----------

// Each company's own signal, plus extra value when signals are combined.
const ownSignal = [0.17, 0.12, 0.19, 0.1];
const interactions = [
  [0, 2, 0.06], // vehicle usage × cell behaviour
  [1, 2, 0.05], // sensor drift × cell temperature
  [2, 3, 0.04], // cells × power electronics
  [0, 3, 0.03], // vehicle load × power electronics
  [0, 1, 0.02],
  [1, 3, 0.01],
];

function accuracy(mask) {
  if (!mask) return 0.5;
  let signal = 0;
  ownSignal.forEach((value, i) => {
    if (mask & (1 << i)) signal += value;
  });
  for (const [a, b, value] of interactions) {
    if (mask & (1 << a) && mask & (1 << b)) signal += value;
  }
  return 0.5 + 0.43 * (1 - Math.exp(-2.2 * signal));
}

function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((item) =>
    permutations(items.filter((other) => other !== item)).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

const full = (1 << members.length) - 1;
const shapley = (() => {
  const orders = permutations(members.map((_, i) => i));
  const totals = members.map(() => 0);
  for (const order of orders) {
    let mask = 0;
    for (const i of order) {
      totals[i] += accuracy(mask | (1 << i)) - accuracy(mask);
      mask |= 1 << i;
    }
  }
  const sum = totals.reduce((a, b) => a + b, 0);
  return totals.map((value) => value / sum);
})();
const sharedAccuracy = accuracy(full);
const aloneAccuracy = members.map((_, i) => accuracy(1 << i));
const bestAlone = Math.max(...aloneAccuracy);
const bestAloneName = members[aloneAccuracy.indexOf(bestAlone)].name;

// ---------- training options (mocked) ----------

// Plain names for the video; the technical name shows on hover.
const models = [
  {
    id: "gbm",
    name: "Decision trees",
    tech: "Gradient-boosted trees",
    note: "Fast and low cost · good for tables of sensor data",
    tokensPerRound: 0.8e6,
  },
  {
    id: "transformer",
    name: "Time-series AI",
    tech: "Temporal Transformer",
    note: "Recommended · learns how batteries change over time",
    tokensPerRound: 2.4e6,
  },
  {
    id: "foundation",
    name: "Large pre-trained AI",
    tech: "Foundation model fine-tune",
    note: "Most accurate · highest cost",
    tokensPerRound: 6e6,
  },
];
const builtInModels = models.length;
const methods = [
  {
    id: "federated",
    name: "Private training",
    note: "Data never leaves each company",
    multiplier: 1,
  },
  {
    id: "federated-dp",
    name: "Extra privacy",
    note: "Adds noise so no record can be traced · +20% cost",
    multiplier: 1.2,
  },
];
const roundOptions = [5, 10, 20].map((value) => ({
  id: String(value),
  name: `${value} rounds`,
  value,
}));

// ---------- utilities ----------

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function randomHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const size = (bytes) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} GB`
    : bytes >= 1e6
      ? `${(bytes / 1e6).toFixed(0)} MB`
      : `${Math.ceil(bytes / 1e3)} KB`;

const pick = (list, id) => list.find((item) => item.id === id);

async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const label = button.textContent;
    button.textContent = "Copied";
    setTimeout(() => {
      button.textContent = label;
    }, 1200);
  } catch {
    button.textContent = "Copy failed";
  }
}

// ---------- demo state (resets on reload) ----------

const initial = () => ({
  project: "battery",
  step: "projects",
  reached: "data",
  uploaded: false,
  uploading: false,
  credits: 0,
  model: "transformer",
  method: "federated",
  rounds: "10",
  training: false,
  trained: false,
  apiKey: null,
  spent: 0,
  invites: [],
  projects: [],
});
let demo = initial();

const order = ["data", "train", "results", "use"];

function go(view) {
  demo.step = view;
  $("app").dataset.view = view;
  $("app").dataset.project = demo.project;
  const step = view === "training" ? "train" : view;
  // Only the battery project has steps; the completed project opens on Use AI.
  if (
    demo.project === "battery" &&
    order.indexOf(step) > order.indexOf(demo.reached)
  )
    demo.reached = step;
  for (const section of document.querySelectorAll(".view")) {
    section.hidden = section.dataset.view !== view;
  }
  for (const item of document.querySelectorAll(".stepper li")) {
    const position = order.indexOf(item.dataset.step);
    item.dataset.state =
      item.dataset.step === step
        ? "current"
        : position <= order.indexOf(demo.reached)
          ? "done"
          : "";
    item.querySelector("button").disabled =
      position > order.indexOf(demo.reached);
  }
}

// ---------- 0 · projects ----------

const projectName = "EV Battery Health";
const projectAbout = "Predict EV battery degradation across the supply chain";

// A finished project Toyota already uses (fictional data). It opens straight
// into its trained model's chat; training is complete, so no steps to run.
const reliabilityMembers = [
  ["Toyota", "Plant maintenance logs", "#f08a8a", 0.221],
  ["MaterialWorks", "Material properties", "#83a9f3", 0.273],
  ["Forge Industries", "Bearing fault labels", "#68e4c2", 0.506],
];

function reliabilityProject() {
  return {
    name: "Industrial Reliability",
    about: "Predict equipment failures on production lines",
    status: ["Completed · in use", "live"],
    tag: "Published model",
    members: reliabilityMembers,
    stats: [
      ["Accuracy", "85.8%"],
      ["Data sources", "3 / 3"],
      ["Model", "Model V2"],
    ],
  };
}

function thermalSentinel() {
  const status = demo.trained
    ? ["Trained · in use", "live"]
    : demo.training
      ? ["Training", "training"]
      : demo.uploaded
        ? ["Ready to train", "training"]
        : ["Collecting data · 3 / 4", "draft"];
  return {
    name: projectName,
    about: projectAbout,
    status,
    tag: "Current project",
    members: members.map(({ name, role, color }, i) => [
      name,
      role,
      color,
      shapley[i],
    ]),
    stats: [
      ["Accuracy", demo.trained ? percent(sharedAccuracy) : "—"],
      ["Data sources", `${demo.uploaded ? 4 : 3} / 4`],
      [
        "Model",
        demo.trained ? "Model V1" : demo.training ? "Training…" : "Not trained",
      ],
    ],
  };
}

function projectCard(project, { featured, onOpen, openLabel }) {
  // Cards without an action are read-only summaries, not buttons.
  const card = node(
    onOpen ? "button" : "article",
    undefined,
    featured ? "project project--featured" : "project",
  );
  if (onOpen) card.type = "button";
  const head = node("div", undefined, "project__head");
  const title = node("div");
  title.append(
    node("span", project.tag, "project__tag"),
    node("strong", project.name),
  );
  head.append(
    title,
    node("span", project.status[0], `status status--${project.status[1]}`),
  );
  const avatars = node("div", undefined, "avatars");
  for (const [name, , color] of project.members) {
    const mark = node("span", name[0], "mark");
    mark.title = name;
    mark.style.setProperty("--tone", color);
    avatars.append(mark);
  }
  avatars.append(
    node(
      "span",
      project.members.map(([name]) => name).join(" · "),
      "avatars__names",
    ),
  );
  const stats = node("dl", undefined, "project__stats");
  for (const [term, value] of project.stats) {
    const cell = node("div");
    cell.append(node("dt", term), node("dd", value));
    stats.append(cell);
  }
  card.append(head, node("p", project.about, "muted"), avatars, stats);
  if (onOpen) {
    card.append(node("span", openLabel ?? "Open project →", "project__open"));
    card.addEventListener("click", onOpen);
  }
  return card;
}

const draftPalette = ["#83a9f3", "#68e4c2", "#efbd82", "#c58bf0", "#8ad8f0"];

// Projects the user creates: Toyota plus invited partners, waiting for data.
function draftProject({ name, goal, partners }) {
  return {
    name,
    about: goal,
    status: partners.length
      ? [`Draft · ${partners.length} invited`, "draft"]
      : ["Draft · no partners yet", "draft"],
    tag: "New project",
    members: [
      ["Toyota", "Vehicle manufacturer", "#f08a8a"],
      ...partners.map((partner, i) => [
        partner,
        "Invited",
        draftPalette[i % draftPalette.length],
      ]),
    ],
    stats: [
      ["Accuracy", "—"],
      ["Data sources", `1 / ${partners.length + 1}`],
      ["Model", "Not trained"],
    ],
  };
}

function createProject(event) {
  event.preventDefault();
  const partners = [
    ...new Set(
      $("project-partners")
        .value.split(",")
        .map((partner) => partner.trim())
        .filter((partner) => partner && partner.toLowerCase() !== "toyota"),
    ),
  ].slice(0, 8);
  demo.projects.push({
    name: $("project-name").value.trim(),
    goal: $("project-goal").value.trim(),
    partners,
  });
  closeProjectForm();
  render();
}

function closeProjectForm() {
  $("project-form").reset();
  $("project-form").hidden = true;
  $("new-project").setAttribute("aria-expanded", "false");
}

function openProject(id, view) {
  if (demo.project !== id) {
    demo.project = id;
    $("chat").replaceChildren();
    $("ask").value = "";
  }
  renderSuggestions();
  renderAccess();
  go(view);
  render();
}

function renderProjects() {
  const current = thermalSentinel();
  const completed = reliabilityProject();
  const drafts = demo.projects.map(draftProject);
  $("project-list").replaceChildren(
    projectCard(current, {
      featured: true,
      onOpen: () => {
        openProject("battery", demo.training ? "training" : demo.reached);
      },
    }),
    projectCard(completed, {
      openLabel: "Use the model →",
      onOpen: () => openProject("reliability", "use"),
    }),
    ...drafts.map((project) =>
      projectCard(project, {
        openLabel: "Waiting for partners",
        onOpen: () => {
          $("project-note").textContent =
            `${project.name} starts collecting data once invited partners accept.`;
        },
      }),
    ),
  );
  const live = [current, completed].filter(
    ({ status }) => status[1] === "live",
  );
  $("sum-projects").textContent = String(2 + drafts.length);
  $("sum-live").textContent = String(live.length);
  const partners = new Set(
    [
      ...members.map(({ name }) => name),
      ...completed.members.map(([name]) => name),
      ...drafts.flatMap(({ members }) => members.map(([name]) => name)),
    ].filter((name) => name !== "Toyota"),
  );
  $("sum-partners").textContent = String(partners.size);
  $("sum-credits").textContent = whole.format(demo.credits);
}

// ---------- 1 · data ----------

function renderMembers() {
  $("members").replaceChildren(
    ...members.map((member) => {
      const mine = member.id === me;
      const done = mine ? demo.uploaded : true;
      const row = node("li", undefined, mine ? "row row--me" : "row");
      row.id = `row-${member.id}`;
      row.style.setProperty("--tone", member.color);
      row.dataset.state = done ? "done" : demo.uploading && mine ? "busy" : "";

      const who = node("span", undefined, "row__who");
      who.append(
        node("strong", mine ? `${member.name} · you` : member.name),
        node("small", member.role),
      );
      const signals = node("span", undefined, "row__signals");
      signals.append(...member.signals.map((signal) => node("span", signal)));

      const status = node("span", undefined, "row__status");
      if (done) {
        status.append(
          node("code", member.file),
          node(
            "small",
            `${compact.format(member.records)} rows · ${size(member.bytes)} · ${mine ? "just now" : member.uploaded} ✓`,
            "row__meta",
          ),
        );
      } else if (demo.uploading) {
        status.append(node("small", "Encrypting & uploading…", "row__meta"));
      } else {
        const picker = node("label", "Select file", "button button--quiet");
        const input = node("input");
        input.type = "file";
        input.hidden = true;
        input.addEventListener("change", () => {
          if (input.files[0]) upload(input.files[0]);
        });
        picker.append(input);
        const mocked = node(
          "button",
          "Upload mocked data",
          "button button--primary",
        );
        mocked.type = "button";
        mocked.addEventListener("click", () => upload());
        status.append(picker, mocked);
      }

      row.append(node("span", member.name[0], "mark"), who, signals, status);
      return row;
    }),
  );
}

async function upload(file) {
  if (demo.uploading || demo.uploaded) return;
  if (file) {
    memberById[me].file = file.name;
    memberById[me].bytes = file.size;
  }
  demo.uploading = true;
  renderMembers();
  for (const value of [20, 45, 70, 90, 100]) {
    $(`row-${me}`).style.setProperty("--progress", `${value}%`);
    await wait(300);
  }
  demo.uploading = false;
  demo.uploaded = true;
  render();
  await wait(700);
  go("train");
}

// Invitations are simulated: nothing is sent. Accepted members queue for the
// next training round, so this round's attribution stays over 4 members.
const inviteColors = ["#c58bf0", "#f0d58a", "#8ad8f0", "#a6e08a"];

function renderInvites() {
  const active =
    members.length + demo.invites.filter((i) => i.status === "joined").length;
  $("member-count").textContent =
    `${active} active${demo.invites.some((i) => i.status === "invited") ? ` · ${demo.invites.filter((i) => i.status === "invited").length} invited` : ""}`;
  $("invites").replaceChildren(
    ...demo.invites.map((invite, index) => {
      const row = node("li", undefined, "row row--invite");
      row.style.setProperty(
        "--tone",
        inviteColors[index % inviteColors.length],
      );
      row.dataset.state = invite.status;
      const who = node("span", undefined, "row__who");
      who.append(node("strong", invite.company), node("small", invite.role));
      const signals = node("span", undefined, "row__signals");
      if (invite.data) signals.append(node("span", invite.data));
      const status = node("span", undefined, "row__status");
      const joined = invite.status === "joined";
      status.append(
        node(
          "small",
          joined
            ? "Joined · data in next training round"
            : `Invitation sent to ${invite.email}`,
          "row__meta",
        ),
      );
      const actions = joined
        ? []
        : [
            [
              "Simulate accept",
              () => {
                invite.status = "joined";
                render();
              },
            ],
            [
              "Resend",
              (button) => {
                button.textContent = "Sent ✓";
              },
            ],
            [
              "Revoke",
              () => {
                demo.invites.splice(index, 1);
                render();
              },
            ],
          ];
      for (const [label, action] of actions) {
        const button = node("button", label, "button button--quiet button--sm");
        button.type = "button";
        button.addEventListener("click", () => action(button));
        status.append(button);
      }
      row.append(
        node("span", invite.company[0].toUpperCase(), "mark"),
        who,
        signals,
        status,
      );
      return row;
    }),
  );
}

function sendInvite(event) {
  event.preventDefault();
  demo.invites.push({
    company: $("invite-company").value.trim(),
    role: $("invite-role").value,
    email: $("invite-email").value.trim(),
    data: $("invite-data").value.trim(),
    status: "invited",
  });
  $("invite-form").reset();
  $("invite-form").hidden = true;
  render();
}

// ---------- 2 · training setup ----------

// Bring-your-own model: the weights file is never read or sent; only its name
// and size feed the (mocked) cost estimate.
function addCustomModel(name, framework, bytes) {
  const id = `custom-${models.length}`;
  models.push({
    id,
    name: name.trim() || "Custom model",
    note: `Yours · ${framework} · ${size(bytes)}`,
    tokensPerRound: Math.min(8e6, Math.max(0.5e6, bytes / 50)),
  });
  demo.model = id;
  $("byo").hidden = true;
  render();
}

function estimate() {
  const model = pick(models, demo.model);
  const method = pick(methods, demo.method);
  const rounds = pick(roundOptions, demo.rounds).value;
  const tokens = model.tokensPerRound * method.multiplier * rounds;
  return { tokens, cost: Math.ceil((tokens / 1e6) * usdPerMillionTokens) };
}

function choices(target, list, key, detail, locked) {
  target.replaceChildren(
    ...list.map((item) => {
      const label = node("label", undefined, "choice");
      const input = node("input");
      input.type = "radio";
      input.name = key;
      input.value = item.id;
      input.checked = demo[key] === item.id;
      input.disabled = Boolean(locked);
      input.addEventListener("change", () => {
        demo[key] = item.id;
        render();
      });
      const text = node("span");
      if (item.tech) label.title = item.tech;
      text.append(node("strong", item.name));
      const extra = detail?.(item);
      if (extra) text.append(node("small", extra));
      label.append(input, text);
      return label;
    }),
  );
}

function renderSetup() {
  const locked = demo.training || demo.trained;
  const records = members.reduce((sum, { records }) => sum + records, 0);
  choices(
    $("models"),
    models,
    "model",
    (model) =>
      `${model.note} · ${compact.format(model.tokensPerRound)} tokens/round`,
    locked,
  );
  choices($("methods"), methods, "method", (method) => method.note, locked);
  choices($("rounds"), roundOptions, "rounds", undefined, locked);
  $("byo-toggle").hidden = locked;
  if (locked) $("byo").hidden = true;

  const { tokens, cost } = estimate();
  $("cost-records").textContent = `${compact.format(records)} rows · 4 sources`;
  $("cost-tokens").textContent = compact.format(tokens);
  $("cost-total").textContent = whole.format(cost);
  $("cost-balance").textContent = whole.format(demo.credits);
  $("cost-balance").className = locked || demo.credits >= cost ? "good" : "bad";
  $("packs").replaceChildren(
    ...packs.map((amount) => {
      const button = node(
        "button",
        `+${whole.format(amount)}`,
        "button button--secondary",
      );
      button.type = "button";
      button.disabled = locked;
      button.addEventListener("click", () => {
        demo.credits += amount;
        render();
      });
      return button;
    }),
  );
  const short = cost - demo.credits;
  $("start").disabled = short > 0 || locked;
  $("start").textContent = demo.trained
    ? "Trained ✓"
    : demo.training
      ? "Training…"
      : `Start training · ${whole.format(cost)}`;
  $("cost-hint").textContent =
    short > 0 && !locked
      ? `Add ${whole.format(short)} more credits to start.`
      : "";
}

// ---------- 2b · training run ----------

const svgNs = "http://www.w3.org/2000/svg";
function svg(tag, attrs, parent) {
  const element = document.createElementNS(svgNs, tag);
  for (const [key, value] of Object.entries(attrs)) {
    element.setAttribute(key, value);
  }
  parent?.append(element);
  return element;
}

const hub = { x: 240, y: 170 };
const nodeAt = [
  { x: 70, y: 62, label: -44 },
  { x: 410, y: 62, label: -44 },
  { x: 70, y: 278, label: 50 },
  { x: 410, y: 278, label: 50 },
];

function drawGraph() {
  const root = $("graph");
  root.replaceChildren();
  root.classList.remove("is-done");
  const defs = svg("defs", {}, root);
  const glow = svg("radialGradient", { id: "hub-glow" }, defs);
  svg(
    "stop",
    { offset: "0%", "stop-color": "#68e4c2", "stop-opacity": "0.3" },
    glow,
  );
  svg(
    "stop",
    { offset: "100%", "stop-color": "#68e4c2", "stop-opacity": "0" },
    glow,
  );
  svg("circle", { cx: hub.x, cy: hub.y, r: 140, fill: "url(#hub-glow)" }, root);

  members.forEach(({ name, color }, index) => {
    const at = nodeAt[index];
    const up = `M${at.x} ${at.y} L${hub.x} ${hub.y}`;
    const down = `M${hub.x} ${hub.y} L${at.x} ${at.y}`;
    svg("path", { d: up, class: "edge", stroke: color }, root);
    for (const offset of [0, 0.8]) {
      const packet = svg(
        "circle",
        { r: 4.5, fill: color, class: "packet" },
        root,
      );
      svg(
        "animateMotion",
        {
          dur: "1.6s",
          repeatCount: "indefinite",
          begin: `${offset + index * 0.21}s`,
          path: up,
        },
        packet,
      );
    }
    const update = svg("circle", { r: 3, class: "packet packet--down" }, root);
    svg(
      "animateMotion",
      {
        dur: "1.6s",
        repeatCount: "indefinite",
        begin: `${0.4 + index * 0.21}s`,
        path: down,
      },
      update,
    );
    const group = svg("g", { transform: `translate(${at.x} ${at.y})` }, root);
    svg("circle", { r: 31, class: "node__ring", stroke: color }, group);
    svg(
      "text",
      {
        class: "node__initial",
        fill: color,
        "text-anchor": "middle",
        dy: "0.35em",
      },
      group,
    ).textContent = name[0];
    svg(
      "text",
      { class: "node__label", "text-anchor": "middle", y: at.label },
      group,
    ).textContent = name;
  });

  const center = svg("g", { transform: `translate(${hub.x} ${hub.y})` }, root);
  svg("circle", { r: 62, class: "hub__pulse" }, center);
  svg("circle", { r: 50, class: "hub__core" }, center);
  svg(
    "text",
    {
      id: "hub-value",
      class: "hub__value",
      "text-anchor": "middle",
      dy: "0.15em",
    },
    center,
  ).textContent = "—";
  svg(
    "text",
    { class: "hub__label", "text-anchor": "middle", y: 22 },
    center,
  ).textContent = "Shared model";
}

function drawChart(points, rounds) {
  const width = 400;
  const height = 170;
  const [min, max] = [0.45, 0.96];
  const x = (round) => (round / rounds) * width;
  const y = (value) => height - ((value - min) / (max - min)) * height;
  const root = $("chart");
  root.replaceChildren();
  const defs = svg("defs", {}, root);
  const fade = svg(
    "linearGradient",
    { id: "area-fade", x1: 0, y1: 0, x2: 0, y2: 1 },
    defs,
  );
  svg(
    "stop",
    { offset: "0%", "stop-color": "#68e4c2", "stop-opacity": "0.35" },
    fade,
  );
  svg(
    "stop",
    { offset: "100%", "stop-color": "#68e4c2", "stop-opacity": "0" },
    fade,
  );
  for (const value of [0.5, 0.9]) {
    svg(
      "line",
      { x1: 0, x2: width, y1: y(value), y2: y(value), class: "chart__grid" },
      root,
    );
    svg(
      "text",
      // The curve starts at 50%, so that label sits below the line.
      {
        x: 4,
        y: value === 0.5 ? y(value) + 13 : y(value) - 4,
        class: "chart__tick",
      },
      root,
    ).textContent =
      value === 0.5 ? "50% · coin flip" : `${Math.round(value * 100)}%`;
  }
  svg(
    "line",
    {
      x1: 0,
      x2: width,
      y1: y(bestAlone),
      y2: y(bestAlone),
      class: "chart__best",
    },
    root,
  );
  const line = points
    .map(([round, value]) => `${x(round)},${y(value)}`)
    .join(" ");
  const [lastRound, lastValue] = points.at(-1);
  svg(
    "polygon",
    {
      points: `0,${height} ${line} ${x(lastRound)},${height}`,
      fill: "url(#area-fade)",
    },
    root,
  );
  svg("polyline", { points: line, class: "chart__line" }, root);
  svg(
    "circle",
    { cx: x(lastRound), cy: y(lastValue), r: 5, class: "chart__dot" },
    root,
  );
}

const duration = (minutes) => {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  return hours
    ? `${hours}h ${String(total % 60).padStart(2, "0")}m`
    : `${total}m`;
};

function runLog(text) {
  $("run-log").prepend(node("li", text));
  while ($("run-log").children.length > 5) $("run-log").lastChild.remove();
}

const roundNotes = [
  "vehicle load × cell temperature",
  "sensor drift × thermal derating",
  "charging profile × capacity fade",
  "inverter losses × pack temperature",
];

async function train() {
  const { tokens, cost } = estimate();
  if (demo.credits < cost || demo.training) return;
  const model = pick(models, demo.model);
  const method = pick(methods, demo.method);
  const rounds = pick(roundOptions, demo.rounds).value;
  demo.credits -= cost;
  demo.spent += cost;
  demo.training = true;

  // Synthetic learning curve that ends exactly at the evaluated accuracy.
  const accuracyAt = (fraction, jitter = 0) =>
    0.5 +
    (sharedAccuracy - 0.5) * (1 - (1 - fraction) ** 2.2) +
    jitter * 0.014 * (1 - fraction);
  const totalMinutes = rounds * minutesPerRound;

  $("run-model").textContent = model.name;
  $("run-config").textContent =
    `${method.name} · ${rounds} rounds · 4 companies · ${compact.format(tokens)} tokens`;
  $("run-status").dataset.state = "running";
  $("run-status").lastChild.textContent = "Training";
  $("run-done").hidden = true;
  $("run-gain").hidden = true;
  $("run-log").replaceChildren();
  $("legend-shared").textContent = `All ${members.length} companies together`;
  $("legend-best").textContent =
    `Best company alone (${bestAloneName}) · ${percent(bestAlone)}`;
  drawGraph();
  go("training");
  render();

  const points = [[0, 0.5]];
  let logged = 0;
  const started = performance.now();
  for (;;) {
    const progress = Math.min(1, (performance.now() - started) / trainingMs);
    const completed = Math.floor(progress * rounds);
    while (logged < completed) {
      logged += 1;
      const value = accuracyAt(
        logged / rounds,
        logged === rounds ? 0 : Math.sin(logged * 2.7),
      );
      points.push([logged, value]);
      runLog(
        `Round ${logged} · 4 encrypted updates · learned ${roundNotes[logged % roundNotes.length]} · ${percent(value)}`,
      );
    }
    const current = progress >= 1 ? sharedAccuracy : accuracyAt(progress);
    drawChart(
      progress >= 1 ? points : [...points, [progress * rounds, current]],
      rounds,
    );
    $("run-bar").style.width = `${progress * 100}%`;
    $("run-round").textContent =
      `${Math.min(rounds, completed + 1)} / ${rounds}`;
    $("run-acc").textContent = percent(current);
    $("hub-value").textContent = percent(current);
    $("run-tokens").textContent =
      `${compact.format(tokens * progress)} / ${compact.format(tokens)}`;
    $("run-credits").textContent =
      `${whole.format(cost * progress)} / ${whole.format(cost)}`;
    $("run-elapsed").textContent = duration(totalMinutes * progress);
    $("run-eta").textContent =
      progress >= 1 ? "Done" : duration(totalMinutes * (1 - progress));
    if (progress >= 1) break;
    await wait(100);
  }

  demo.training = false;
  demo.trained = true;
  $("graph").classList.add("is-done");
  $("run-status").dataset.state = "done";
  $("run-status").lastChild.textContent = "Complete";
  runLog(
    `Model ready · ${percent(sharedAccuracy)} vs ${percent(bestAlone)} best single company`,
  );
  $("run-gain").textContent =
    `+${((sharedAccuracy - bestAlone) * 100).toFixed(1)} points from sharing data`;
  $("run-gain").hidden = false;
  $("run-done").hidden = false;
  render();
}

// ---------- 3 · results ----------

function splitBar(target, parts) {
  const total = parts.reduce((sum, { value }) => sum + value, 0) || 1;
  target.replaceChildren(
    ...parts.map(({ value, color }) => {
      const segment = node("span");
      segment.style.width = `${(value / total) * 100}%`;
      segment.style.background = color;
      return segment;
    }),
  );
}

function legendRow(color, label, value, highlight) {
  const item = node("li", undefined, highlight ? "is-me" : undefined);
  const dot = node("i");
  dot.style.background = color;
  item.append(dot, node("span", label), node("b", value));
  return item;
}

function renderResults() {
  $("factors").replaceChildren(
    ...factors.flatMap(([label, source], index) => {
      const chip = node("span", undefined, "factor");
      chip.style.setProperty("--tone", memberById[source].color);
      chip.append(
        node("strong", label),
        node("small", memberById[source].name),
      );
      return index ? [node("span", "+", "factor__plus"), chip] : [chip];
    }),
    node("span", "→", "factor__plus"),
    node("span", "Accelerated degradation", "factor factor--outcome"),
  );

  const rows = [
    ...members.map(({ name, color }, i) => ({
      label: `${name} alone`,
      value: aloneAccuracy[i],
      color,
    })),
    { label: "Shared model", value: sharedAccuracy, shared: true },
  ];
  $("result-bars").replaceChildren(
    ...rows.map(({ label, value, color, shared }) => {
      const row = node(
        "div",
        undefined,
        shared ? "acc-row acc-row--shared" : "acc-row",
      );
      const track = node("div", undefined, "acc-track");
      const fill = node("div", undefined, "acc-fill");
      if (color) fill.style.background = color;
      fill.style.width = `${value * 100}%`;
      track.append(fill);
      row.append(node("span", label), track, node("strong", percent(value)));
      return row;
    }),
  );

  splitBar(
    $("share-bar"),
    members.map(({ color }, i) => ({ value: shapley[i], color })),
  );
  $("share-list").replaceChildren(
    ...members.map(({ id, name, color }, i) =>
      legendRow(color, name, percent(shapley[i]), id === me),
    ),
  );
}

// ---------- 4 · use the AI ----------

// One shared model per project: Toyota can ask about any part of the supply
// chain. Each answer notes which member's contribution it draws on.
const chatProfiles = {
  battery: {
    hint: "What would you like to know about your batteries?",
    placeholder: "Ask about battery degradation across the supply chain…",
    who: "Shared battery intelligence",
    slug: "battery-intel",
    members: () => members.map(({ name }) => name),
    insight: () => factors.map(([label]) => label.toLowerCase()).join(", "),
    // Listed in suggestion order; `rank` sets keyword-matching priority.
    entries: () =>
      [
        [
          "toyota",
          memberById.toyota.question,
          4,
          /risk|degrad|fleet|vehicle|charg|what should|improve/,
        ],
        [
          "bosch",
          "Could sensor inaccuracies be contributing to the degradation?",
          1,
          /sensor|calibrat|bms|diagnos/,
        ],
        [
          "catl",
          "Which operating conditions accelerate cell degradation?",
          2,
          /cell|condition|temperat|thermal toler|charge curve|capacity/,
        ],
        [
          "infineon",
          "Could power electronics be adding thermal stress to the pack?",
          3,
          /power|inverter|semiconductor|switching|conversion/,
        ],
      ].map(([id, question, rank, pattern]) => ({
        question,
        rank,
        pattern,
        answer: memberById[id].answer,
        actions: memberById[id].actions,
        source: id === me ? undefined : memberById[id].name,
      })),
  },
  reliability: {
    hint: "Which production line should you check first?",
    placeholder: "Ask about equipment failures across your plants…",
    who: "Shared reliability intelligence",
    slug: "equipment-reliability",
    members: () => reliabilityMembers.map(([name]) => name),
    insight: () =>
      "spindle vibration, housing porosity and recent maintenance history",
    entries: () => [
      {
        question:
          "Which production lines are most at risk of a mechanical failure this month?",
        rank: 4,
        pattern: /line|risk|plant|failure|month|first/,
        answer:
          "Press line 4 at Plant B has the highest risk (est. 3.1× baseline): rising spindle vibration on housings from casting batch MW-2291. Schedule a bearing inspection within 7 days and hold the remaining parts from that batch.",
        actions: [
          "Schedule inspection",
          "Hold batch MW-2291",
          "Notify maintenance",
        ],
      },
      {
        question: "Are material properties linked to the bearing failures?",
        rank: 1,
        pattern: /material|porosity|casting|batch|alloy/,
        answer:
          "Housings with porosity above 0.8% fail 2.4× more often at high spindle speed. The pattern traces to two casting batches. Tighten the porosity acceptance limit and re-test those batches.",
        actions: ["Tighten acceptance limit", "Re-test batches"],
        source: "MaterialWorks",
      },
      {
        question: "Which vibration patterns come before a bearing failure?",
        rank: 2,
        pattern: /vibration|bearing|signal|label|pattern|warning/,
        answer:
          "A sustained rise of 15% or more in 2–4 kHz vibration over 48 hours precedes 78% of labelled bearing failures, 5–9 days ahead. Use it as an early-warning threshold.",
        actions: ["Set alert threshold", "Label new events"],
        source: "Forge Industries",
      },
      {
        question: "How much downtime could we avoid with earlier maintenance?",
        rank: 3,
        pattern: /downtime|maintenance|cost|save|avoid|stop/,
        answer:
          "Acting on the top 5% of risk alerts would have prevented an estimated 11 of 14 unplanned stops last quarter, about 62 hours of line downtime.",
        actions: ["Plan maintenance window"],
      },
    ],
  },
};
const profile = () => chatProfiles[demo.project] ?? chatProfiles.battery;

function renderSuggestions() {
  const current = profile();
  $("ask").placeholder = current.placeholder;
  $("suggestion").replaceChildren(
    ...current.entries().map(({ question }) => {
      const chip = node("button", question, "suggestion");
      chip.type = "button";
      chip.addEventListener("click", () => ask(question));
      return chip;
    }),
  );
  const empty = !$("chat").querySelector(".msg");
  $("suggestion").hidden = !empty;
  if (empty && !$("chat").children.length) {
    $("chat").append(node("p", current.hint, "chat__hint"));
  }
}

const possessive = (name) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

function answerFor(question) {
  const current = profile();
  const entries = current.entries();
  const text = question.toLowerCase();
  const byRank = [...entries].sort((a, b) => a.rank - b.rank);
  const topic = byRank.find(({ pattern }) => pattern.test(text));
  const named = current
    .members()
    .find((name) => name !== "Toyota" && text.includes(name.toLowerCase()));
  if (named && !topic) {
    return {
      text: `${possessive(named)} raw data stays private. Shared insight: the strongest predictor is the combination of ${current.insight()}.`,
    };
  }
  const match =
    entries.find((entry) => entry.question.toLowerCase() === text) ?? topic;
  if (match) {
    return { text: match.answer, actions: match.actions, source: match.source };
  }
  return {
    text: `I answer questions using intelligence shared by all ${current.members().length} companies. Try: "${entries[0].question}"`,
  };
}

async function ask(question) {
  const chat = $("chat");
  chat.querySelector(".chat__hint")?.remove();
  $("suggestion").hidden = true;
  asking = true;
  syncSend();
  chat.append(node("div", question, "msg msg--user"));
  const reply = node("div", undefined, "msg msg--ai");
  const body = node("p", "", "msg__text");
  reply.append(node("span", profile().who, "msg__who"), body);
  chat.append(reply);
  chat.scrollTop = chat.scrollHeight;

  const { text, actions, source } = answerFor(question);
  const started = performance.now();
  const words = text.split(" ");
  for (let i = 1; i <= words.length; i += 1) {
    body.textContent = words.slice(0, i).join(" ");
    chat.scrollTop = chat.scrollHeight;
    await wait(28);
  }
  if (actions) {
    const list = node("ul", undefined, "msg__actions");
    list.append(...actions.map((action) => node("li", action)));
    reply.append(list);
  }
  const tokens = Math.round((question.length + text.length) / 3.6);
  reply.append(
    node(
      "small",
      `${source ? `Draws on ${possessive(source)} contribution · ` : ""}${tokens} tokens · ${((performance.now() - started) / 1000).toFixed(1)}s · illustrative output`,
      "msg__meta",
    ),
  );
  chat.scrollTop = chat.scrollHeight;
  asking = false;
  syncSend();
}

let asking = false;

// The composer grows with its text, like a chat app.
function syncSend() {
  const input = $("ask");
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
  $("ask-send").disabled = asking || !input.value.trim();
}

function submitQuestion() {
  const question = $("ask").value.trim();
  if (!question || asking) return;
  $("ask").value = "";
  ask(question);
}

const apiBase = "https://api.converge.example/v1";

function renderAccess() {
  const { slug } = profile();
  const mcpUrl = `https://mcp.converge.example/${slug}/sse`;
  const endpoints = [
    ["Predict", `POST ${apiBase}/models/${slug}/predict`],
    ["Chat", `POST ${apiBase}/chat`],
    ["MCP", mcpUrl],
  ];
  const key = demo.apiKey;
  $("api-key").textContent = key ?? "No key yet";
  $("key-copy").hidden = !key;
  $("key-new").textContent = key ? "Regenerate key" : "Generate key";
  $("endpoints").replaceChildren(
    ...endpoints.map(([label, value]) => {
      const item = node("li");
      const button = node("button", "Copy", "button button--quiet button--sm");
      button.type = "button";
      button.addEventListener("click", () =>
        copy(value.replace(/^POST /, ""), button),
      );
      item.append(
        node("span", label, "endpoint__label"),
        node("code", value),
        button,
      );
      return item;
    }),
  );
  $("mcp-config").textContent = JSON.stringify(
    {
      mcpServers: {
        [`converge-${slug}`]: {
          url: mcpUrl,
          headers: { Authorization: `Bearer ${key ?? "<API_KEY>"}` },
        },
      },
    },
    null,
    2,
  );
}

// Progress survives a reload (per tab). In-flight uploads/training are not
// saved, so a reload mid-run returns to the last settled state.
const stateKey = "converge-demo-state";

function saveState() {
  if (demo.training || demo.uploading) return;
  sessionStorage.setItem(
    stateKey,
    JSON.stringify({
      demo,
      customModels: models.slice(builtInModels),
      upload: { file: memberById[me].file, bytes: memberById[me].bytes },
    }),
  );
}

function loadState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(stateKey));
    if (!saved?.demo) return;
    demo = { ...initial(), ...saved.demo, training: false, uploading: false };
    // The live training view isn't restorable; land on the next stable step.
    if (demo.step === "training")
      demo.step = demo.trained ? "results" : "train";
    // Older saved sessions may point at the removed licensing step.
    if (demo.step === "settle") demo.step = "use";
    if (demo.reached === "settle") demo.reached = "use";
    models.push(...(saved.customModels ?? []));
    if (!pick(models, demo.model)) demo.model = "transformer";
    Object.assign(memberById[me], saved.upload);
  } catch {
    sessionStorage.removeItem(stateKey);
  }
}

function renderParticipantKpis() {
  const joined = demo.invites.filter(({ status }) => status === "joined");
  const invited = demo.invites.length - joined.length;
  const open =
    demo.project === "reliability" ? reliabilityProject() : thermalSentinel();
  $("pb-name").textContent = open.name;
  $("pb-about").textContent = open.about;
  $("kpi-participants").textContent = String(members.length + joined.length);
  $("kpi-participants-sub").textContent = invited
    ? `${invited} invitation${invited === 1 ? "" : "s"} pending`
    : members.map(({ name }) => name).join(" · ");

  const contributing = members.filter(({ id }) => id !== me || demo.uploaded);
  const rows = contributing.reduce((sum, { records }) => sum + records, 0);
  const bytes = contributing.reduce((sum, { bytes }) => sum + bytes, 0);
  $("kpi-data").textContent = `${contributing.length} / ${members.length}`;
  $("kpi-data-sub").textContent = demo.uploaded
    ? `${compact.format(rows)} rows · ${size(bytes)}`
    : "Waiting for Toyota";

  const mine = shapley[members.findIndex(({ id }) => id === me)];
  $("kpi-share").textContent = demo.trained ? percent(mine) : "—";
  $("kpi-share-sub").textContent = demo.trained
    ? "Exact Shapley on held-out accuracy"
    : "Set after training";

  $("kpi-spent").textContent = whole.format(demo.spent);
  $("kpi-spent-sub").textContent = demo.spent
    ? `${whole.format(demo.credits)} credits left`
    : "Training not started";
}

function render() {
  $("credits").textContent = whole.format(demo.credits);
  renderProjects();
  renderParticipantKpis();
  if (!demo.uploading) renderMembers();
  renderInvites();
  renderSetup();
  if (demo.trained) renderResults();
  go(demo.step);
  saveState();
}

function restart() {
  sessionStorage.removeItem(stateKey);
  demo = initial();
  memberById[me].file = "fleet_operating_data.parquet";
  memberById[me].bytes = 1_200_000_000;
  models.length = builtInModels;
  $("chat").replaceChildren();
  $("menu-list").hidden = true;
  renderSuggestions();
  renderAccess();
  render();
}

function showApp() {
  sessionStorage.setItem("converge-demo-login", "1");
  $("login").hidden = true;
  $("app").hidden = false;
  render();
}

function boot() {
  $("login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    showApp();
  });
  $("logout").addEventListener("click", () => {
    sessionStorage.removeItem("converge-demo-login");
    restart();
    $("login").hidden = false;
    $("app").hidden = true;
  });
  $("reset").addEventListener("click", restart);
  $("back").addEventListener("click", (event) => {
    event.preventDefault();
    go("projects");
    render();
  });
  $("home").addEventListener("click", (event) => {
    event.preventDefault();
    $("project-note").textContent = "";
    go("projects");
    render();
  });

  $("menu").addEventListener("click", () => {
    const open = $("menu-list").hidden;
    $("menu-list").hidden = !open;
    $("menu").setAttribute("aria-expanded", String(open));
  });
  for (const item of document.querySelectorAll(".stepper li")) {
    item.querySelector("button").addEventListener("click", () => {
      const step = item.dataset.step;
      // The run page only has content if training happened in this visit.
      const ran = demo.training || $("run-log").children.length > 0;
      go(step === "train" && ran ? "training" : step);
    });
  }
  $("start").addEventListener("click", train);
  $("to-results").addEventListener("click", () => go("results"));
  $("to-use").addEventListener("click", () => go("use"));
  $("byo-toggle").addEventListener("click", () => {
    $("byo").hidden = !$("byo").hidden;
  });
  $("byo-mock").addEventListener("click", () =>
    addCustomModel($("byo-name").value, $("byo-framework").value, 180e6),
  );
  $("byo-file").addEventListener("change", () => {
    const file = $("byo-file").files[0];
    if (file) {
      addCustomModel(
        $("byo-name").value || file.name,
        $("byo-framework").value,
        file.size,
      );
    }
  });
  $("ask-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submitQuestion();
  });
  $("ask").addEventListener("input", syncSend);
  $("ask").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submitQuestion();
    }
  });
  $("access-open").addEventListener("click", () => $("access").showModal());
  $("access-close").addEventListener("click", () => $("access").close());
  $("access").addEventListener("click", (event) => {
    if (event.target === $("access")) $("access").close();
  });
  $("key-new").addEventListener("click", () => {
    demo.apiKey = `cvg_test_${randomHex(16)}`;
    renderAccess();
  });
  $("key-copy").addEventListener("click", () =>
    copy(demo.apiKey, $("key-copy")),
  );
  $("mcp-copy").addEventListener("click", () =>
    copy($("mcp-config").textContent, $("mcp-copy")),
  );
  $("new-project").addEventListener("click", () => {
    if (!$("project-form").hidden) return closeProjectForm();
    $("project-form").hidden = false;
    $("new-project").setAttribute("aria-expanded", "true");
    $("project-name").focus();
  });
  $("project-cancel").addEventListener("click", closeProjectForm);
  $("project-form").addEventListener("submit", createProject);
  $("invite-toggle").addEventListener("click", () => {
    $("invite-form").hidden = !$("invite-form").hidden;
    if (!$("invite-form").hidden) $("invite-company").focus();
  });
  $("invite-cancel").addEventListener("click", () => {
    $("invite-form").reset();
    $("invite-form").hidden = true;
  });
  $("invite-form").addEventListener("submit", sendInvite);

  loadState();
  renderSuggestions();
  renderAccess();
  const liveWorkspace =
    !document.querySelector('meta[name="converge-api"][content="none"]') &&
    location.protocol !== "file:";
  $("live-tools").hidden = !liveWorkspace;
  $("logout").hidden = liveWorkspace;
  if (liveWorkspace || sessionStorage.getItem("converge-demo-login")) showApp();
  else {
    $("login").hidden = false;
    $("app").hidden = true;
  }
}

boot();
