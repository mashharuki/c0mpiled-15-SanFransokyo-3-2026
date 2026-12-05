import DefaultTheme from "vitepress/theme";
import FlowArchitecture from "./components/FlowArchitecture.vue";
import "./custom.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("FlowArchitecture", FlowArchitecture);
  },
};
