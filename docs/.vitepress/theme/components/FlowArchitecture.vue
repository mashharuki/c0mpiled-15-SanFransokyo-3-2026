<script>
const iconPaths = {
  nodes: [
    "M6 7a2.5 2.5 0 1 0 0 .01",
    "M18 7a2.5 2.5 0 1 0 0 .01",
    "M12 17a2.5 2.5 0 1 0 0 .01",
    "M8.2 8.2 10.6 14.8",
    "M15.8 8.2 13.4 14.8",
    "M8.5 7h7",
  ],
  psi: [
    "M9.5 12a4.5 4.5 0 1 1 0-.01",
    "M14.5 12a4.5 4.5 0 1 1 0-.01",
    "M12 9.2v5.6",
  ],
  zk: [
    "M12 3 4.5 6.5v5.2c0 4.5 3.1 7.9 7.5 9.3 4.4-1.4 7.5-4.8 7.5-9.3V6.5L12 3Z",
    "m9 12 2.1 2.1L15.3 9.9",
  ],
  consumer: [
    "M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 13.5v-7Z",
    "M8 20h8",
    "M12 16v4",
    "M7.5 10.5h2.2l1.3-2.5 2 4 1.3-1.5h2.2",
  ],
  meter: [
    "M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5V3Z",
    "M9.5 9h5",
    "M9.5 13h3.5",
  ],
  split: [
    "M4 12h6",
    "M10 12c2.5 0 2.5-5 5-5h5",
    "M10 12h10",
    "M10 12c2.5 0 2.5 5 5 5h5",
    "m17.5 4.5 2.5 2.5-2.5 2.5",
    "m17.5 14.5 2.5 2.5-2.5 2.5",
  ],
  shapley: ["M5 19V11", "M10.5 19V6", "M16 19V9", "M20 19H4", "M16 9l2.5-2.5"],
  ledger: [
    "M9.5 14.5 6.8 17.2a2.8 2.8 0 0 1-4-4l2.7-2.7a2.8 2.8 0 0 1 4 0",
    "M14.5 9.5l2.7-2.7a2.8 2.8 0 0 1 4 4l-2.7 2.7a2.8 2.8 0 0 1-4 0",
    "M9.2 14.8 14.8 9.2",
  ],
};

const lanes = [
  {
    id: "data",
    badge: "Flow of Data",
    title: "Private matching & verifiable inference",
    caption:
      "Raw records stay isolated with each party; only commitments and proofs cross the boundary.",
    steps: [
      {
        step: "01",
        icon: "nodes",
        title: "Contributor Signals",
        detail:
          "Three organizations keep raw datasets private and register Ed25519-signed metadata.",
        tag: "3 orgs · private",
      },
      {
        step: "02",
        icon: "psi",
        title: "Private Match (PSI)",
        detail:
          "RFC 9497 VOPRF joins matching records across isolated processes into a salted commitment.",
        tag: "Ristretto255",
      },
      {
        step: "03",
        icon: "zk",
        title: "ZK Inference Proof",
        detail:
          "Noir UltraHonk proves the risk class under pinned model weights without exposing inputs.",
        tag: "BN254 UltraHonk",
      },
      {
        step: "04",
        icon: "consumer",
        title: "Licensed Output",
        detail:
          "Permitted customer receives the verified risk prediction and cryptographic receipt.",
        tag: "Zero raw leakage",
      },
    ],
  },
  {
    id: "money",
    badge: "Flow of Money",
    title: "Programmable royalty settlement & audit",
    caption:
      "Verified usage triggers an exact-cent split governed by each model version's Shapley score.",
    steps: [
      {
        step: "01",
        icon: "meter",
        title: "Metered Usage Fee",
        detail:
          "Simulated charge ($100.00 / unit) records only after license, PSI, and ZK checks succeed.",
        tag: "Idempotent UUID",
      },
      {
        step: "02",
        icon: "split",
        title: "Policy Split",
        detail:
          "Fixed commercial terms route 20% to compute, 15% to platform, and 65% to contributors.",
        tag: "20 / 15 / 65%",
      },
      {
        step: "03",
        icon: "shapley",
        title: "Exact Shapley Pool",
        detail:
          "Contributor pool allocates every cent by held-out marginal accuracy across 8 coalitions.",
        tag: "10,000 bps",
      },
      {
        step: "04",
        icon: "ledger",
        title: "Audit Ledger",
        detail:
          "SHA-256 hash chain pins version, evaluation, and proof bundle for offline verification.",
        tag: "Tamper-evident",
      },
    ],
  },
];

const fixedRows = [
  { name: "Compute", share: "20%", amount: "$20.00", pct: 20, tone: "compute" },
  {
    name: "Platform",
    share: "15%",
    amount: "$15.00",
    pct: 15,
    tone: "platform",
  },
];

function makeSchedule(label, accuracy, note, contributors) {
  return {
    label,
    accuracy,
    note,
    rows: [
      ...fixedRows,
      ...contributors.map(([name, share, amount, pct, tone]) => ({
        name,
        share,
        amount,
        pct,
        tone,
      })),
    ],
  };
}

const schedules = {
  v1: makeSchedule(
    "Model V1",
    "80.8% held-out (194 / 240)",
    "Initial consortium signals for Equipment Failure ($100.00 simulated unit).",
    [
      ["MaterialWorks", "42.34% pool", "$27.52", 27.52, "mw"],
      ["Forge Industries", "27.48% pool", "$17.86", 17.86, "fi"],
      ["Meridian Logistics", "30.18% pool", "$19.62", 19.62, "ml"],
    ],
  ),
  v2: makeSchedule(
    "Model V2",
    "85.8% held-out (206 / 240)",
    "Forge Industries' updated bearing labels lift accuracy +5.0 pp and shift royalties automatically.",
    [
      ["MaterialWorks", "27.33% pool", "$17.76", 17.76, "mw"],
      ["Forge Industries", "50.58% pool", "$32.88", 32.88, "fi"],
      ["Meridian Logistics", "22.09% pool", "$14.36", 14.36, "ml"],
    ],
  ),
};

export default {
  name: "FlowArchitecture",
  data() {
    return {
      iconPaths,
      lanes,
      schedules,
      activeVersion: "v1",
    };
  },
  computed: {
    currentSchedule() {
      return this.schedules[this.activeVersion];
    },
  },
};
</script>

<template>
  <section class="meridian-flow" aria-labelledby="meridian-flow-heading">
    <div class="meridian-flow__intro">
      <p class="meridian-flow__eyebrow">System Architecture</p>
      <h2 id="meridian-flow-heading">How data and money move through Converge</h2>
      <p class="meridian-flow__lead">
        Private data stays with its owner; verified predictions trigger deterministic royalty payouts tied to the active model version.
      </p>
    </div>

    <div class="meridian-lanes">
      <template v-for="(lane, laneIndex) in lanes" :key="lane.id">
        <div class="meridian-lane" :class="`meridian-lane--${lane.id}`">
          <div class="meridian-lane__header">
            <span class="meridian-lane__badge">
              <span class="meridian-lane__dot" aria-hidden="true" />
              {{ lane.badge }}
            </span>
            <div class="meridian-lane__titles">
              <h3>{{ lane.title }}</h3>
              <p>{{ lane.caption }}</p>
            </div>
          </div>

          <ol class="meridian-steps">
            <li
              v-for="(item, index) in lane.steps"
              :key="item.title"
              class="meridian-step"
            >
              <div class="meridian-step__card">
                <div class="meridian-step__top">
                  <span class="meridian-step__icon" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      width="20"
                      height="20"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.65"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path
                        v-for="d in iconPaths[item.icon]"
                        :key="d"
                        :d="d"
                      />
                    </svg>
                  </span>
                  <span class="meridian-step__num">{{ item.step }}</span>
                </div>
                <h4>{{ item.title }}</h4>
                <p>{{ item.detail }}</p>
                <span class="meridian-step__tag">{{ item.tag }}</span>
              </div>

              <div
                v-if="index < lane.steps.length - 1"
                class="meridian-connector"
                aria-hidden="true"
              >
                <svg class="meridian-connector__h" viewBox="0 0 28 16" width="28" height="16">
                  <line x1="2" y1="8" x2="21" y2="8" class="meridian-connector__line" />
                  <path d="M17.5 4.5 23 8l-5.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <svg class="meridian-connector__v" viewBox="0 0 16 24" width="16" height="24">
                  <line x1="8" y1="2" x2="8" y2="17" class="meridian-connector__line" />
                  <path d="M4.5 14 8 19.5 11.5 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>
            </li>
          </ol>

          <div v-if="lane.id === 'money'" class="meridian-split">
            <div class="meridian-split__head">
              <div>
                <strong>Illustrative $100.00 settlement · Equipment Failure</strong>
                <span class="meridian-split__meta">{{ currentSchedule.accuracy }}</span>
              </div>
              <div class="meridian-toggle" role="group" aria-label="Compare model versions">
                <button
                  v-for="(schedule, key) in schedules"
                  :key="key"
                  type="button"
                  class="meridian-toggle__btn"
                  :class="{ 'is-active': activeVersion === key }"
                  :aria-pressed="activeVersion === key"
                  @click="activeVersion = key"
                >
                  {{ schedule.label }}
                </button>
              </div>
            </div>

            <div class="meridian-split__bar" aria-hidden="true">
              <span
                v-for="row in currentSchedule.rows"
                :key="row.name"
                class="meridian-split__seg"
                :class="`tone-${row.tone}`"
                :style="{ width: `${row.pct}%` }"
              />
            </div>

            <ul class="meridian-split__legend">
              <li v-for="row in currentSchedule.rows" :key="row.name">
                <span class="meridian-split__swatch" :class="`tone-${row.tone}`" aria-hidden="true" />
                <span class="meridian-split__name">{{ row.name }}</span>
                <span class="meridian-split__share">{{ row.share }}</span>
                <strong class="meridian-split__amt">{{ row.amount }}</strong>
              </li>
            </ul>
            <p class="meridian-split__note">{{ currentSchedule.note }}</p>
          </div>
        </div>

        <div v-if="laneIndex === 0" class="meridian-bridge" aria-hidden="true">
          <span class="meridian-bridge__line" />
          <span class="meridian-bridge__pill">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 2.5v10" />
              <path d="m4.5 9 3.5 3.5L11.5 9" />
            </svg>
            Verified proof unlocks metered settlement
          </span>
          <span class="meridian-bridge__line" />
        </div>
      </template>
    </div>
  </section>
</template>
