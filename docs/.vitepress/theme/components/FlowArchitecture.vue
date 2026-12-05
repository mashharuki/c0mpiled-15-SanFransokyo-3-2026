<script>
import { withBase } from "vitepress";

export default {
  data() {
    return {
      playing: null,
      flows: [
        {
          id: "data",
          title: "How the data flows",
          caption:
            "Four suppliers and manufacturers keep their operational records private. When an EV overheats, the shared model helps each company decide whether it needs to act.",
          alt: "The carmaker adjusts charging limits and the sensor supplier recalibrates a sensor. The battery cells and chips are within spec.",
        },
        {
          id: "payments",
          title: "How the money flows",
          caption:
            "A member pays $100 for a prediction. Compute receives $20 and the platform receives $15. The remaining $65 goes to contributors according to how much each improved the model.",
          alt: "The contributor pool pays Toyota $16.25, Bosch $13, CATL $22.75, and Infineon $13. A member can earn a share even when it pays for the prediction.",
        },
      ],
    };
  },
  methods: { withBase },
};
</script>

<template>
  <figure v-for="flow in flows" :key="flow.id" class="flow-figure">
    <h3>{{ flow.title }}</h3>
    <figcaption>{{ flow.caption }}</figcaption>
    <img
      :src="withBase('/flows/' + flow.id + (playing === flow.id ? '.gif' : '.png'))"
      :alt="flow.alt"
      width="1280"
      height="720"
      loading="lazy"
    />
    <button
      type="button"
      :aria-label="(playing === flow.id ? 'Stop' : 'Play') + ' animation: ' + flow.title"
      @click="playing = playing === flow.id ? null : flow.id"
    >{{ playing === flow.id ? 'Stop animation' : 'Play animation' }}</button>
  </figure>
</template>

<style scoped>
.flow-figure { margin: 1.5rem 0 2rem; }
.flow-figure figcaption { margin: .5rem 0 .75rem; }
.flow-figure img { display: block; width: 100%; height: auto; border-radius: .5rem; }
.flow-figure button { margin-top: .5rem; padding: .25rem .75rem; border: 1px solid var(--vp-c-divider); border-radius: .4rem; color: var(--vp-c-brand-1); }
</style>
