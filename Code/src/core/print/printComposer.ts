// Composes a complete print page as one vector SVG: title, clipped map frame, legend, scale bar, north arrow and colophon
import type { MessageKey, Translator } from "../i18n/i18n.ts";
import type { Box } from "../labels/collisionGrid.ts";
import { layoutLabels } from "../labels/layout.ts";
import type { TextMeasurer } from "../labels/textMeasure.ts";
import { compareCategories, categoryLabel } from "../lineCategories.ts";
import type { Bbox, CompiledNetwork, LineCategory, ProjectedBasemap } from "../model/types.ts";
import { assignmentNames, buildLegend } from "../render/legendModel.ts";
import { categoryAssignment } from "../scenarioResolver.ts";
import type { LegendSection } from "../render/legendModel.ts";
import { buildScene } from "../render/scene.ts";
import { arrowSvg, basemapSvg, escapeXml, labelsSvg, markersSvg, svgStyleRules, tracksSvg } from "../render/svgPainter.ts";
import { fontFamily, markerRadius, markerStroke, networkPalette, palette, tickDash, tickExtraWidth } from "../render/styles.ts";
import { convergenceAt, fitView, lodForScale, scaleDenominator, worldToScreen } from "../render/view.ts";
import type { LodThresholds, ViewState } from "../render/view.ts";
import { insetAspect, insetWidthShares, pageGeometry, printView, resolveInsetBbox, scaleBarSpec } from "./printJob.ts";
import type { InsetSpec, LegendCorner, PrintJob } from "./printJob.ts";

export interface PrintResult {
  svg: string;
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  trueScale: number;
  lod: number;
  droppedTimeCount: number;
  insetTitles: string[];
  skippedInsets: string[];
}

export interface PrintContext {
  network: CompiledNetwork;
  basemap: ProjectedBasemap | null;
  job: PrintJob;
  translator: Translator;
  measurer: TextMeasurer;
  lodThresholds: LodThresholds;
  kartoVersion: string;
}

const legendFontSize = 10.5;
const legendTitleSize = 9;
const noteFontSize = 9.5;
const colophonFontSize = 8.2;
const edge = 8;
const insetTitleHeight = 17;
const insetTitleKeys: Record<string, MessageKey> = { praha: "insetPraha", brno: "insetBrno", ostravsko: "insetOstravsko" };

interface PlacedInset {
  spec: InsetSpec;
  title: string;
  bbox: Bbox;
  box: Box;
}

// Compact number for SVG output
function n(value: number): string {
  return String(Math.round(value * 10) / 10);
}

// Text element with an inline font declaration
function textElement(x: number, y: number, content: string, size: number, weight: number, fill: string, anchor = "start", extra = ""): string {
  const anchorAttribute = anchor === "start" ? "" : ` text-anchor="${anchor}"`;
  return `<text x="${n(x)}" y="${n(y)}"${anchorAttribute} style="font-family:${fontFamily};font-size:${size}px;font-weight:${weight};font-feature-settings:'tnum' 1,'lnum' 1;font-variant-numeric:tabular-nums${extra}" fill="${fill}">${escapeXml(content)}</text>`;
}

// Approximate width of plain text at a font size using the measurer as a reference
function textWidth(measurer: TextMeasurer, content: string, size: number): number {
  return (measurer.measure(content, "nameSp").width * size) / 11.5;
}

// Title of an inset: the edited title or the translated default of its key
export function insetTitle(spec: InsetSpec, translator: Translator): string {
  return spec.title.trim() || translator.t(insetTitleKeys[spec.key] ?? "insetCustom");
}

// Default page title of the view mode
export function autoTitle(job: PrintJob, translator: Translator): string {
  return translator.t(job.display.viewMode === "network" ? "printTitleNetwork" : "printTitleDefault");
}

// Automatic subtitle: the data date of a network map, otherwise the scenario, the vehicles and patterns of every category on the map and the metric
export function autoSubtitle(job: PrintJob, translator: Translator, dataDate = "", categories: readonly LineCategory[] = ["national", "regional"]): string {
  if (job.display.viewMode === "network" && !job.display.showTimesInNetwork) {
    const parsed = new Date(dataDate);
    const date = dataDate && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleDateString(translator.locale, { day: "numeric", month: "numeric", year: "numeric" }) : job.createdDate;
    return translator.t("printSubtitleNetwork", { date });
  }
  const metric = translator.t(job.scenario.metric === "raw" ? "metricRaw" : "metricScheduled");
  const isClassical = job.scenario.source === "classical";
  if (job.scenario.mode === "uniform") {
    if (isClassical) return translator.t("printSubtitleClassical", { vehicle: assignmentNames(job.scenario.uniform, translator).vehicle, metric });
    return translator.t("printSubtitleUniform", { ...assignmentNames(job.scenario.uniform, translator), metric });
  }
  const parts = [...categories].sort(compareCategories).map((category) => {
    const assignment = categoryAssignment(job.scenario, category);
    const names = { category: categoryLabel(category, translator), vehicle: assignmentNames(assignment, translator).vehicle, pattern: translator.t(`patternShort${assignment.pattern}` as MessageKey) };
    return translator.t(isClassical ? "printSubtitleCompositeClassicalPart" : "printSubtitleCompositePart", names);
  });
  return translator.t(isClassical ? "printSubtitleCompositeClassical" : "printSubtitleComposite", { parts: parts.join(" · "), metric });
}

// Legend block size and markup at its top left corner
function legendBlock(sections: readonly LegendSection[], translator: Translator, measurer: TextMeasurer, x: number, y: number, measureOnly: boolean): { width: number; height: number; markup: string } {
  const padding = 9;
  const symbolWidth = 38;
  let cursorY = padding + 4;
  const rows: string[] = [];
  let maxWidth = textWidth(measurer, translator.t("panelLegend"), legendTitleSize + 2) + 10;
  rows.push(textElement(padding, cursorY + 6, translator.t("panelLegend").toUpperCase(), legendTitleSize + 1.5, 600, palette.ink, "start", ";letter-spacing:.08em"));
  cursorY += 18;
  for (const section of sections) {
    rows.push(textElement(padding, cursorY + 5, section.title.toUpperCase(), legendTitleSize, 600, palette.inkSoft, "start", ";letter-spacing:.06em"));
    maxWidth = Math.max(maxWidth, textWidth(measurer, section.title, legendTitleSize) * 1.1);
    cursorY += 14;
    for (const item of section.items) {
      if (item.kind === "note") {
        rows.push(textElement(padding, cursorY + 5, item.label, noteFontSize, 400, palette.inkSoft));
        maxWidth = Math.max(maxWidth, textWidth(measurer, item.label, noteFontSize));
        cursorY += 13;
        continue;
      }
      const centerY = cursorY + 6;
      if (item.kind === "track") {
        const dash = item.dash ? ` stroke-dasharray="${item.dash.join(" ")}"` : item.isDashed ? ` stroke-dasharray="${n(item.width * 2.2)} ${n(item.width * 1.6)}"` : "";
        const sample = `M${n(padding + 2)} ${n(centerY)}L${n(padding + symbolWidth - 8)} ${n(centerY)}`;
        rows.push(`<path d="${sample}" stroke="${item.color}" stroke-width="${n(item.width)}" stroke-linecap="round"${dash}/>`);
        if (item.decoration === "ticks") rows.push(`<path d="M${n(padding + 3)} ${n(centerY)}L${n(padding + symbolWidth - 9)} ${n(centerY)}" stroke="${item.color}" stroke-width="${n(item.width + tickExtraWidth)}" stroke-dasharray="${tickDash.join(" ")}"/>`);
      } else if (item.kind === "marker" && item.markerKind) {
        rows.push(`<path d="M${n(padding + 2)} ${n(centerY)}L${n(padding + symbolWidth - 8)} ${n(centerY)}" stroke="${item.trackColor}" stroke-width="1.8"/><circle cx="${n(padding + (symbolWidth - 6) / 2)}" cy="${n(centerY)}" r="${markerRadius[item.markerKind]}" fill="#fff" stroke="${item.color}" stroke-width="${markerStroke[item.markerKind]}"/>`);
      } else if (item.kind === "lineNumber") {
        rows.push(textElement(padding + (symbolWidth - 6) / 2, centerY + 3.6, item.sampleText, 11, 700, item.color, "middle", ";font-stretch:87.5%"));
      } else if (item.kind === "time") {
        rows.push(arrowSvg(padding + 5, centerY, 0, 8, palette.ink));
        rows.push(textElement(padding + 11, centerY + 3.6, item.sampleText, 10.5, 600, palette.ink));
      }
      rows.push(textElement(padding + symbolWidth, centerY + 3.6, item.label, legendFontSize, 400, palette.ink));
      maxWidth = Math.max(maxWidth, symbolWidth + textWidth(measurer, item.label, legendFontSize));
      cursorY += 16;
    }
    cursorY += 4;
  }
  const width = maxWidth + padding * 2;
  const height = cursorY + padding - 4;
  if (measureOnly) return { width, height, markup: "" };
  const markup = `<g transform="translate(${n(x)} ${n(y)})"><rect x="0" y="0" width="${n(width)}" height="${n(height)}" fill="#fff" stroke="${palette.ink}" stroke-width="0.8"/>${rows.join("")}</g>`;
  return { width, height, markup };
}

// Graphic scale bar with alternating segments and the numerical scale above it
function scaleBarBlock(trueScale: number, translator: Translator, right: number, bottom: number): { box: Box; markup: string } {
  const spec = scaleBarSpec(trueScale, 150);
  const height = 6;
  const x0 = right - spec.widthPx - 24;
  const barY = bottom - 18;
  const parts: string[] = [];
  const segment = spec.widthPx / spec.divisions;
  for (let index = 0; index < spec.divisions; index += 1) {
    parts.push(`<rect x="${n(x0 + index * segment)}" y="${n(barY)}" width="${n(segment)}" height="${height}" fill="${index % 2 === 0 ? palette.ink : "#fff"}" stroke="${palette.ink}" stroke-width="0.6"/>`);
  }
  const lengthText = spec.lengthM >= 1000 ? `${translator.formatInteger(spec.lengthM / 1000)} km` : `${translator.formatInteger(spec.lengthM)} m`;
  parts.push(textElement(x0, barY + height + 10, "0", 9, 400, palette.ink, "middle"));
  parts.push(textElement(x0 + spec.widthPx, barY + height + 10, lengthText, 9, 400, palette.ink, "middle"));
  parts.push(textElement(x0 + spec.widthPx / 2, barY - 6, `${translator.t("printScale")} ${translator.t("scaleLabel", { scale: translator.formatInteger(Math.round(trueScale)) })}`, 10.5, 600, palette.ink, "middle"));
  const box = { x0: x0 - 30, y0: barY - 20, x1: right, y1: bottom };
  return { box, markup: `<rect x="${n(box.x0)}" y="${n(box.y0)}" width="${n(box.x1 - box.x0)}" height="${n(box.y1 - box.y0)}" fill="#fff" fill-opacity="0.9"/>${parts.join("")}` };
}

// North arrow pointing to true north, rotated by the meridian convergence of the CRS
function northArrowBlock(convergenceDeg: number, translator: Translator, right: number, top: number): { box: Box; markup: string } {
  const centerX = right - 22;
  const centerY = top + 30;
  const markup = `<g transform="translate(${n(centerX)} ${n(centerY)}) rotate(${convergenceDeg.toFixed(2)})"><circle r="16" fill="#fff" fill-opacity="0.9" stroke="${palette.inkSoft}" stroke-width="0.6"/>${arrowSvg(0, -2, -Math.PI / 2, 22, palette.ink)}${textElement(0, 13, translator.t("printNorth"), 9, 600, palette.ink, "middle")}</g>`;
  return { box: { x0: centerX - 20, y0: centerY - 22, x1: centerX + 20, y1: centerY + 22 }, markup };
}

// Colophon lines: author, sources, coordinate system, dates and generator
function colophonText(context: PrintContext): string {
  const { network, basemap, job, translator } = context;
  const coypu = network.coypuVersions.length > 0 ? `COYPU ${network.coypuVersions.join(", ")}` : "COYPU";
  const sources = [coypu, "COYPU Feeder", "© OpenStreetMap contributors (ODbL)", ...(basemap?.sources ?? []), "SŽ (TTP)"].join(", ");
  const parts = [
    job.author ? `${translator.t("printAuthor")}: ${job.author}` : "",
    `${translator.t("printSources")}: ${sources}`,
    `${translator.t("printCrs")}: ${network.crs.name} (${network.crs.code})`,
    `${translator.t("printCreated")}: ${job.createdDate}`,
    network.dataDate ? `${translator.t("printDataDate")}: ${network.dataDate.slice(0, 10)}` : "",
    translator.t("printGenerator", { version: context.kartoVersion, hash: network.contentHash.slice(0, 8) }),
  ];
  return parts.filter((part) => part.length > 0).join("  ·  ");
}

// Split a colophon into at most two lines that fit the width
function wrapColophon(text: string, maxWidth: number, measurer: TextMeasurer): string[] {
  if (textWidth(measurer, text, colophonFontSize) <= maxWidth * 0.94) return [text];
  const pieces = text.split("  ·  ");
  const first: string[] = [];
  while (pieces.length > 0 && textWidth(measurer, [...first, pieces[0]].join("  ·  "), colophonFontSize) <= maxWidth * 0.94) first.push(pieces.shift() as string);
  return [first.join("  ·  "), pieces.join("  ·  ")];
}

// Corner stacks of legend and insets, filled from each corner of the map frame inwards
class CornerStacks {
  private readonly offsets: Record<LegendCorner, number> = { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 };
  private readonly widths: Record<LegendCorner, number> = { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 };
  private readonly width: number;
  private readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  // Whether a block still fits between the stacks above and below it on its side of the frame
  fits(corner: LegendCorner, height: number): boolean {
    const isLeft = corner.endsWith("Left");
    const used = isLeft ? this.offsets.topLeft + this.offsets.bottomLeft : this.offsets.topRight + this.offsets.bottomRight;
    return used + height + edge * 2 <= this.height;
  }

  // Box of the next block in a corner
  place(corner: LegendCorner, width: number, height: number): Box {
    const isLeft = corner.endsWith("Left");
    const isTop = corner.startsWith("top");
    const x0 = isLeft ? edge : this.width - edge - width;
    const y0 = isTop ? edge + this.offsets[corner] : this.height - edge - this.offsets[corner] - height;
    this.offsets[corner] += height + edge;
    this.widths[corner] = Math.max(this.widths[corner], width);
    return { x0, y0, x1: x0 + width, y1: y0 + height };
  }

  // Width taken by the stack of a corner including its gap, zero when empty
  occupiedWidth(corner: LegendCorner): number {
    return this.widths[corner] > 0 ? this.widths[corner] + edge : 0;
  }
}

// One detail inset with its own view, level of detail, label layout and clip, framed with an orange title like the national network timetable map
function insetMarkup(context: PrintContext, placed: PlacedInset, index: number): string {
  const { network, basemap, job, measurer } = context;
  const width = placed.box.x1 - placed.box.x0;
  const height = placed.box.y1 - placed.box.y0;
  const contentWidth = width - 2;
  const contentHeight = height - insetTitleHeight - 1;
  const view = fitView(placed.bbox, contentWidth, contentHeight, 6);
  const lod = lodForScale(scaleDenominator(view), context.lodThresholds);
  const scene = buildScene(network, basemap, job.scenario, job.display, lod);
  const layout = layoutLabels(scene, view, measurer, { frame: { x0: 2, y0: 2, x1: contentWidth - 2, y1: contentHeight - 2 }, furniture: [], previous: null, allowLeaders: false, repairPasses: 2, directionMode: job.scenario.direction });
  const clipId = `kartoInsetClip${index}`;
  const titleColor = job.display.viewMode === "network" ? networkPalette.insetTitle : palette.ink;
  return [
    `<g class="inset" transform="translate(${n(placed.box.x0)} ${n(placed.box.y0)})">`,
    `<rect x="0" y="0" width="${n(width)}" height="${n(height)}" fill="#fff"/>`,
    `<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="${n(contentWidth)}" height="${n(contentHeight)}"/></clipPath>`,
    `<g transform="translate(1 ${insetTitleHeight})"><g clip-path="url(#${clipId})">${basemapSvg(scene, view, { x0: 0, y0: 0, x1: contentWidth, y1: contentHeight })}${tracksSvg(layout, scene)}${markersSvg(layout)}${labelsSvg(layout)}</g></g>`,
    `<path d="M0 ${insetTitleHeight}H${n(width)}" stroke="${palette.inkSoft}" stroke-width="0.5"/>`,
    textElement(7, 12.2, placed.title, 11.5, 700, titleColor, "start", ";letter-spacing:.03em"),
    `<rect x="0" y="0" width="${n(width)}" height="${n(height)}" fill="none" stroke="${palette.ink}" stroke-width="0.9"/>`,
    `</g>`,
  ].join("");
}

// Thin outline of an inset extent on the main map
function insetExtentMarkup(view: ViewState, bbox: Bbox, color: string): string {
  const [x0, y0] = worldToScreen(view, bbox.minX, bbox.maxY);
  const [x1, y1] = worldToScreen(view, bbox.maxX, bbox.minY);
  return `<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1 - x0)}" height="${n(y1 - y0)}" fill="none" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 2"/>`;
}

// Compose the whole print page
export function composePrintPage(context: PrintContext): PrintResult {
  const { network, basemap, job, translator, measurer } = context;
  const geometry = pageGeometry(job);
  const frame = geometry.mapFrame;
  const { view, trueScale } = printView(job, geometry, network.bbox, network.crs.grid);
  const lod = job.lod === 0 ? lodForScale(scaleDenominator(view), context.lodThresholds) : job.lod;
  const scene = buildScene(network, basemap, job.scenario, job.display, lod);
  const localFrame = { x0: 0, y0: 0, x1: view.width, y1: view.height };
  const stacks = new CornerStacks(view.width, view.height);

  const sections = buildLegend(network, scene, job.scenario, job.display, translator);
  const legendSize = legendBlock(sections, translator, measurer, 0, 0, true);
  const legendPlace = stacks.place(job.legendCorner, legendSize.width, legendSize.height);
  const legend = legendBlock(sections, translator, measurer, legendPlace.x0, legendPlace.y0, false);
  const legendBox = { x0: legendPlace.x0 - 4, y0: legendPlace.y0 - 4, x1: legendPlace.x1 + 4, y1: legendPlace.y1 + 4 };

  const placedInsets: PlacedInset[] = [];
  const skippedInsets: string[] = [];
  for (const spec of job.insets ?? []) {
    if (!spec.enabled) continue;
    const title = insetTitle(spec, translator);
    const bbox = resolveInsetBbox(spec, network);
    const width = view.width * (insetWidthShares[spec.size] ?? insetWidthShares.M);
    const height = Math.min(width * insetAspect, view.height * 0.46);
    if (!bbox || !stacks.fits(spec.corner, height)) {
      skippedInsets.push(title);
      continue;
    }
    placedInsets.push({ spec, title, bbox, box: stacks.place(spec.corner, width, height) });
  }

  const scaleBar = scaleBarBlock(trueScale, translator, view.width - edge - stacks.occupiedWidth("bottomRight"), view.height - edge);
  const north = northArrowBlock(convergenceAt(network.crs.grid, view.centerX, view.centerY), translator, view.width - edge - stacks.occupiedWidth("topRight"), edge);
  const insetFurniture = placedInsets.map((placed) => ({ x0: placed.box.x0 - 3, y0: placed.box.y0 - 3, x1: placed.box.x1 + 3, y1: placed.box.y1 + 3 }));

  const layout = layoutLabels(scene, view, measurer, { frame: { x0: 3, y0: 3, x1: view.width - 3, y1: view.height - 3 }, furniture: [legendBox, scaleBar.box, north.box, ...insetFurniture], previous: null, allowLeaders: true, repairPasses: 3, directionMode: job.scenario.direction });

  const title = job.title.trim() || autoTitle(job, translator);
  const subtitle = job.subtitle.trim() || autoSubtitle(job, translator, network.dataDate, [...new Set(scene.resolved.map((entry) => entry.effectiveCategory))]);
  const titleSize = Math.min(30, geometry.titleHeightPx * 0.42);
  const subtitleSize = Math.max(11, titleSize * 0.5);
  const colophonLines = wrapColophon(colophonText(context), geometry.widthPx - 2 * geometry.marginPx, measurer);
  const extentColor = job.display.viewMode === "network" ? networkPalette.insetTitle : palette.inkSoft;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(geometry.widthMm)}mm" height="${n(geometry.heightMm)}mm" viewBox="0 0 ${n(geometry.widthPx)} ${n(geometry.heightPx)}">`,
    `<style>${svgStyleRules()}</style>`,
    `<defs><clipPath id="kartoMapClip" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="${n(view.width)}" height="${n(view.height)}"/></clipPath></defs>`,
    `<rect x="0" y="0" width="${n(geometry.widthPx)}" height="${n(geometry.heightPx)}" fill="#fff"/>`,
    textElement(geometry.marginPx, geometry.marginPx + titleSize, title, titleSize, 600, palette.ink),
    textElement(geometry.marginPx, geometry.marginPx + titleSize + subtitleSize + 7, subtitle, subtitleSize, 400, palette.inkSoft),
    `<g transform="translate(${n(frame.x0)} ${n(frame.y0)})">`,
    `<g clip-path="url(#kartoMapClip)">${basemapSvg(scene, view, localFrame)}${tracksSvg(layout, scene)}${placedInsets.map((placed) => insetExtentMarkup(view, placed.bbox, extentColor)).join("")}${markersSvg(layout)}${labelsSvg(layout)}</g>`,
    ...placedInsets.map((placed, index) => insetMarkup(context, placed, index)),
    legend.markup,
    scaleBar.markup,
    north.markup,
    `<rect x="0" y="0" width="${n(view.width)}" height="${n(view.height)}" fill="none" stroke="${palette.ink}" stroke-width="1.2"/>`,
    `</g>`,
    ...colophonLines.map((line, index) => textElement(geometry.marginPx, frame.y1 + 11 + index * 11, line, colophonFontSize, 400, palette.inkSoft)),
    `</svg>`,
  ].join("");
  return { svg, widthMm: geometry.widthMm, heightMm: geometry.heightMm, widthPx: geometry.widthPx, heightPx: geometry.heightPx, trueScale, lod, droppedTimeCount: layout.droppedTimeCount, insetTitles: placedInsets.map((placed) => placed.title), skippedInsets };
}
