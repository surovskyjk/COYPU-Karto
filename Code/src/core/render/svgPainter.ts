// SVG markup of basemap, tracks, station markers, labels and direction arrows, shared by screen overlay and print
import type { LabelLayout, PlacedMarker, PlacedText } from "../labels/layout.ts";
import type { Box } from "../labels/collisionGrid.ts";
import type { Scene } from "./scene.ts";
import { basemapStyleOf, fontFamily, markerStroke, numericFeatures, palette, textStyles, tickDash, tickExtraWidth } from "./styles.ts";
import type { LayerStroke, TextStyleKey } from "./styles.ts";
import { worldToScreen } from "./view.ts";
import type { ViewState } from "./view.ts";

// Escape text for XML content and attributes
export function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Compact number for SVG coordinates
function n(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

// SVG path data of screen coordinates
export function pathData(xs: readonly number[], ys: readonly number[], isClosed: boolean): string {
  if (xs.length === 0) return "";
  let data = `M${n(xs[0] as number)} ${n(ys[0] as number)}`;
  for (let index = 1; index < xs.length; index += 1) data += `L${n(xs[index] as number)} ${n(ys[index] as number)}`;
  return isClosed ? `${data}Z` : data;
}

// SVG path data of world coordinates interleaved in one array
function worldPartData(view: ViewState, part: readonly number[], isClosed: boolean): string {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let index = 0; index < part.length; index += 2) {
    const [sx, sy] = worldToScreen(view, part[index] as number, part[index + 1] as number);
    xs.push(sx);
    ys.push(sy);
  }
  return pathData(xs, ys, isClosed);
}

// CSS class name of a text style
export function textClassOf(styleKey: TextStyleKey): string {
  return `t${styleKey.charAt(0).toUpperCase()}${styleKey.slice(1)}`;
}

// CSS rules of every text style with its halo painted under the fill, embedded once per SVG document
export function svgStyleRules(scale = 1): string {
  const rules = (Object.keys(textStyles) as TextStyleKey[]).map((styleKey) => {
    const style = textStyles[styleKey];
    const stretch = style.condensed ? "font-stretch:87.5%;" : "";
    return `.${textClassOf(styleKey)}{font-family:${fontFamily};font-size:${(style.fontSize * scale).toFixed(2)}px;font-weight:${style.fontWeight};${stretch}fill:${style.fill};stroke:${palette.halo};stroke-width:${(style.haloWidth * scale).toFixed(2)}px;stroke-linejoin:round;paint-order:stroke fill;font-feature-settings:${numericFeatures};font-variant-numeric:tabular-nums lining-nums;dominant-baseline:central}`;
  });
  return rules.join("");
}

// Basemap layers drawn in a fixed cartographic order with the symbology of the view mode
export function basemapSvg(scene: Scene, view: ViewState, frame: Box): string {
  const style = basemapStyleOf(scene.viewMode);
  const frameRect = (fill: string) => `<rect x="${n(frame.x0)}" y="${n(frame.y0)}" width="${n(frame.x1 - frame.x0)}" height="${n(frame.y1 - frame.y0)}" fill="${fill}"/>`;
  const byKey = new Map(scene.basemapLayers.map((entry) => [entry.layer.key, entry]));
  const border = byKey.get("border");
  const parts: string[] = [frameRect(border ? style.outside : style.inside)];
  const layerData = (key: string, isClosed: boolean) => (byKey.get(key as never)?.features ?? []).flatMap((feature) => feature.parts.map((part) => worldPartData(view, part, isClosed))).join("");
  if (border && style.outside !== style.inside) parts.push(`<path d="${layerData("border", true)}" fill="${style.inside}" fill-rule="evenodd" stroke="none"/>`);
  const strokePath = (data: string, stroke: LayerStroke) => {
    if (!data) return;
    const dash = stroke.dash.length > 0 ? ` stroke-dasharray="${stroke.dash.join(" ")}"` : "";
    parts.push(`<path d="${data}" fill="none" stroke="${stroke.color}" stroke-width="${stroke.width}" stroke-linejoin="round" stroke-linecap="round"${dash}/>`);
  };
  if (border && style.borderBand) strokePath(layerData("border", true), style.borderBand);
  strokePath(layerData("municipalities", true), style.layers.municipalities);
  strokePath(layerData("rivers", false), style.layers.rivers);
  strokePath(layerData("regions", true), style.layers.regions);
  strokePath(layerData("highways", false), style.layers.highways);
  if (border) strokePath(layerData("border", true), style.layers.border);
  return `<g class="basemap">${parts.join("")}</g>`;
}

// Track pieces in their scene order, base pieces first so coloured segments sit on top, electrified lines with ticks
export function tracksSvg(layout: LabelLayout, scene: Scene): string {
  const colorByKey = new Map(scene.tracks.map((track) => [track.key, track]));
  const parts = layout.screenTracks.map((screenTrack) => {
    const track = colorByKey.get(screenTrack.key);
    if (!track || track.isHidden) return "";
    const data = pathData(screenTrack.xs, screenTrack.ys, false);
    const dash = track.isDashed ? ` stroke-dasharray="${n(track.width * 2.2)} ${n(track.width * 1.6)}"` : "";
    let markup = `<path d="${data}" fill="none" stroke="${track.color}" stroke-width="${n(track.width)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
    if (track.decoration === "ticks") markup += `<path d="${data}" fill="none" stroke="${track.color}" stroke-width="${n(track.width + tickExtraWidth)}" stroke-linecap="butt" stroke-linejoin="round" stroke-dasharray="${tickDash.join(" ")}"/>`;
    return markup;
  });
  return `<g class="tracks">${parts.join("")}</g>`;
}

// One station marker: white disc with a ring coloured by importance and view mode
function markerSvg(marker: PlacedMarker): string {
  return `<circle cx="${n(marker.x)}" cy="${n(marker.y)}" r="${n(marker.radius)}" fill="${palette.markerFill}" stroke="${marker.stroke}" stroke-width="${markerStroke[marker.kind]}" data-station="${escapeXml(marker.stationId)}"/>`;
}

// Station markers ordered from the least to the most important
export function markersSvg(layout: LabelLayout): string {
  return `<g class="markers">${layout.markers.map(markerSvg).join("")}</g>`;
}

// Dart shaped direction arrow centred on a point and rotated to the travel direction
export function arrowSvg(x: number, y: number, angle: number, size: number, fill: string): string {
  const half = size / 2;
  const degrees = (angle * 180) / Math.PI;
  return `<path d="M${n(half)} 0L${n(-half)} ${n(-size * 0.4)}L${n(-half * 0.45)} 0L${n(-half)} ${n(size * 0.4)}Z" transform="translate(${n(x)} ${n(y)}) rotate(${n(degrees)})" fill="${fill}"/>`;
}

// One label with its halo, arrow and optional leader line
function textSvg(text: PlacedText): string {
  const anchor = text.anchor === "start" ? "" : ` text-anchor="${text.anchor}"`;
  const content = escapeXml(text.text);
  let markup = "";
  if (text.leader) markup += `<path d="M${n(text.leader.x0)} ${n(text.leader.y0)}L${n(text.leader.x1)} ${n(text.leader.y1)}" stroke="${palette.inkSoft}" stroke-width="0.6" fill="none"/>`;
  if (text.arrow) {
    markup += `<rect x="${n(text.box.x0)}" y="${n(text.box.y0)}" width="${n(text.box.x1 - text.box.x0)}" height="${n(text.box.y1 - text.box.y0)}" rx="1.5" fill="${palette.halo}" fill-opacity="0.82"/>`;
    markup += arrowSvg(text.arrow.x, text.arrow.y, text.arrow.angle, text.arrow.size, palette.ink);
  }
  markup += `<text x="${n(text.textX)}" y="${n(text.textY)}"${anchor} class="${textClassOf(text.styleKey)}">${content}</text>`;
  return markup;
}

// All placed labels, travel times first, then line numbers and station names on top
export function labelsSvg(layout: LabelLayout): string {
  return `<g class="labels">${layout.texts.map(textSvg).join("")}</g>`;
}
