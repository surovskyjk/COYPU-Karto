// Measures label text with the real font and OpenType features through a hidden SVG text element
import type { TextMeasurer, TextSize } from "../core/labels/textMeasure.ts";
import { textClassOf } from "../core/render/svgPainter.ts";
import { textStyles } from "../core/render/styles.ts";
import type { TextStyleKey } from "../core/render/styles.ts";

const svgNamespace = "http://www.w3.org/2000/svg";

export class DomTextMeasurer implements TextMeasurer {
  private readonly textElement: SVGTextElement;

  constructor(host: HTMLElement | ShadowRoot, styleRules: string) {
    const svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";
    svg.style.visibility = "hidden";
    svg.style.pointerEvents = "none";
    const style = document.createElementNS(svgNamespace, "style");
    style.textContent = styleRules;
    this.textElement = document.createElementNS(svgNamespace, "text");
    svg.append(style, this.textElement);
    host.appendChild(svg);
  }

  measure(text: string, styleKey: TextStyleKey): TextSize {
    this.textElement.setAttribute("class", textClassOf(styleKey));
    this.textElement.textContent = text;
    const width = this.textElement.getComputedTextLength();
    const fontSize = textStyles[styleKey].fontSize;
    return { width: width > 0 ? width : text.length * fontSize * 0.55, height: fontSize * 1.15 };
  }
}
