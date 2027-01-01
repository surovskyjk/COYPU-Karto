// Interface values of the viewer as CSS variables: the studio fills them from the COYPU design manual, the exported map keeps its paper look
import { fontFamily, palette } from "../core/render/styles.ts";

// Fixed values of the paper look, used by the exported map and by the scale bar and notes drawn on every map
export const paperValues = {
  panel: "#F3F1EB",
  rule: "#D6D1C6",
  control: "#FFFFFF",
  controlRule: "#B9B3A6",
  muted: "#6A727D",
  warning: "#9A5B00",
  error: "#A3261B",
} as const;

// References to the interface variables for the stylesheets
export const uiTokens = {
  font: "var(--kartoFont)",
  ink: "var(--kartoInk)",
  panel: "var(--kartoPanel)",
  panelRule: "var(--kartoRule)",
  control: "var(--kartoControl)",
  controlRule: "var(--kartoControlRule)",
  hover: "var(--kartoHoverGround)",
  frame: "var(--kartoFrame)",
  accent: "var(--kartoAccent)",
  active: "var(--kartoActive)",
  activeInk: "var(--kartoActiveInk)",
  activeEdge: "var(--kartoActiveEdge)",
  choice: "var(--kartoChoice)",
  badge: "var(--kartoBadge)",
  badgeInk: "var(--kartoBadgeInk)",
  groupRule: "var(--kartoGroupRule)",
  legendGround: "var(--kartoLegendGround)",
  muted: "var(--kartoMuted)",
  off: "var(--kartoOff)",
  warning: "var(--kartoWarning)",
  error: "var(--kartoError)",
  radius: "var(--kartoRadius)",
} as const;

type UiVariable = keyof typeof uiTokens;

// Declarations that give every interface variable a value
function declarations(values: Record<UiVariable, string>): string {
  return (Object.keys(uiTokens) as UiVariable[]).map((key) => `${uiTokens[key].slice(4, -1)}:${values[key]}`).join(";");
}

// Values of the exported map, which is an output and does not follow the interface theme
export const paperUiVariables = declarations({
  font: fontFamily,
  ink: palette.ink,
  panel: paperValues.panel,
  panelRule: paperValues.rule,
  control: paperValues.control,
  controlRule: paperValues.controlRule,
  hover: paperValues.panel,
  frame: palette.ink,
  accent: palette.trackBlue,
  active: palette.trackBlue,
  activeInk: "#FFFFFF",
  activeEdge: "transparent",
  choice: palette.trackBlue,
  badge: palette.ink,
  badgeInk: "#FFFFFF",
  groupRule: palette.trackBlue,
  legendGround: "transparent",
  muted: paperValues.muted,
  off: paperValues.rule,
  warning: paperValues.warning,
  error: paperValues.error,
  radius: "0",
});

// Values of the studio, taken from the variables of assets/coypu/coypu.css so themes and accents follow without other code
export const studioUiVariables = declarations({
  font: "var(--font-ui)",
  ink: "var(--ink)",
  panel: "var(--sunken)",
  panelRule: "var(--line)",
  control: "var(--surface)",
  controlRule: "var(--line-strong)",
  hover: "var(--hover)",
  frame: "var(--line-strong)",
  accent: "var(--accent)",
  active: "var(--soft)",
  activeInk: "var(--ink)",
  activeEdge: "var(--accent)",
  choice: "var(--fill)",
  badge: "var(--soft)",
  badgeInk: "var(--ink)",
  groupRule: "var(--line)",
  legendGround: palette.paper,
  muted: "var(--ink-soft)",
  off: "var(--ink-off)",
  warning: "var(--warning)",
  error: "var(--error)",
  radius: "var(--radius-control)",
});
