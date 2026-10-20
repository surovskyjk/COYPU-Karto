// HTML rendering of the automatic legend with small SVG symbol samples
import type { LegendItem, LegendSection } from "../core/render/legendModel.ts";
import { arrowSvg, escapeXml } from "../core/render/svgPainter.ts";
import { markerRadius, markerStroke, palette, textStyles } from "../core/render/styles.ts";
import { h } from "./dom.ts";

// Inline SVG sample of one legend item
export function legendSymbolSvg(item: LegendItem): string {
  if (item.kind === "track") {
    const dash = item.isDashed ? ` stroke-dasharray="${(item.width * 2.2).toFixed(1)} ${(item.width * 1.6).toFixed(1)}"` : "";
    return `<svg width="34" height="12" viewBox="0 0 34 12"><path d="M2 6L32 6" stroke="${item.color}" stroke-width="${item.width.toFixed(1)}" stroke-linecap="round"${dash}/></svg>`;
  }
  if (item.kind === "marker" && item.markerKind) {
    const radius = markerRadius[item.markerKind];
    const stroke = item.markerKind === "pass" ? palette.passHalt : item.markerKind === "os" ? palette.inkSoft : palette.ink;
    return `<svg width="34" height="14" viewBox="0 0 34 14"><path d="M2 7L32 7" stroke="${palette.trackBlue}" stroke-width="2"/><circle cx="17" cy="7" r="${radius}" fill="#fff" stroke="${stroke}" stroke-width="${markerStroke[item.markerKind]}"/></svg>`;
  }
  if (item.kind === "time") {
    const style = textStyles.time;
    return `<svg width="46" height="16" viewBox="0 0 46 16">${arrowSvg(6, 8, 0, 8, palette.ink)}<text x="13" y="8" dominant-baseline="central" style="font-family:inherit;font-size:${style.fontSize}px;font-weight:600;font-feature-settings:'tnum' 1;font-variant-numeric:tabular-nums" fill="${palette.ink}">${escapeXml(item.sampleText)}</text></svg>`;
  }
  return "";
}

// Legend sections as DOM
export function buildLegendView(sections: readonly LegendSection[]): HTMLElement {
  const container = h("div", { className: "kartoLegend" });
  for (const section of sections) {
    container.append(h("div", { className: "kartoLegendTitle", text: section.title }));
    for (const item of section.items) {
      if (item.kind === "note") {
        container.append(h("div", { className: "kartoLegendNote", text: item.label }));
        continue;
      }
      const symbol = h("span");
      symbol.innerHTML = legendSymbolSvg(item);
      container.append(h("div", { className: "kartoLegendItem" }, [symbol, h("span", { text: item.label })]));
    }
  }
  return container;
}
