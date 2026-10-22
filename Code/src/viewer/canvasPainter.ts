// Paints basemap layers and track pieces of a scene onto a Canvas 2D context in screen pixels
import type { Scene } from "../core/render/scene.ts";
import { basemapStyleOf, tickDash, tickExtraWidth } from "../core/render/styles.ts";
import type { LayerStroke } from "../core/render/styles.ts";
import { viewBbox, worldToScreen } from "../core/render/view.ts";
import type { ViewState } from "../core/render/view.ts";

// Trace an interleaved world coordinate part as a sub-path
function traceInterleaved(context: CanvasRenderingContext2D, view: ViewState, part: readonly number[], isClosed: boolean): void {
  for (let index = 0; index < part.length; index += 2) {
    const [sx, sy] = worldToScreen(view, part[index] as number, part[index + 1] as number);
    if (index === 0) context.moveTo(sx, sy);
    else context.lineTo(sx, sy);
  }
  if (isClosed) context.closePath();
}

// Paint the whole scene below the SVG label overlay
export function paintScene(context: CanvasRenderingContext2D, scene: Scene, view: ViewState): void {
  const visible = viewBbox(view);
  const margin = (visible.maxX - visible.minX) * 0.1;
  const box = { minX: visible.minX - margin, minY: visible.minY - margin, maxX: visible.maxX + margin, maxY: visible.maxY + margin };
  const style = basemapStyleOf(scene.viewMode);
  context.save();
  context.lineJoin = "round";
  context.lineCap = "round";
  const byKey = new Map(scene.basemapLayers.map((entry) => [entry.layer.key, entry]));
  const border = byKey.get("border");
  context.fillStyle = border ? style.outside : style.inside;
  context.fillRect(0, 0, view.width, view.height);
  const traceLayer = (key: "municipalities" | "rivers" | "regions" | "highways" | "border", isClosed: boolean): boolean => {
    const entry = byKey.get(key);
    if (!entry) return false;
    context.beginPath();
    for (const feature of entry.features) for (const part of feature.parts) traceInterleaved(context, view, part, isClosed);
    return true;
  };
  const strokeCurrent = (stroke: LayerStroke) => {
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.setLineDash([...stroke.dash]);
    context.stroke();
  };
  if (border && style.outside !== style.inside && traceLayer("border", true)) {
    context.fillStyle = style.inside;
    context.fill("evenodd");
  }
  if (border && style.borderBand && traceLayer("border", true)) strokeCurrent(style.borderBand);
  if (traceLayer("municipalities", true)) strokeCurrent(style.layers.municipalities);
  if (traceLayer("rivers", false)) strokeCurrent(style.layers.rivers);
  if (traceLayer("regions", true)) strokeCurrent(style.layers.regions);
  if (traceLayer("highways", false)) strokeCurrent(style.layers.highways);
  if (traceLayer("border", true)) strokeCurrent(style.layers.border);
  for (const track of scene.tracks) {
    if (track.isHidden) continue;
    if (track.bbox.maxX < box.minX || track.bbox.minX > box.maxX || track.bbox.maxY < box.minY || track.bbox.minY > box.maxY) continue;
    context.beginPath();
    for (let index = 0; index < track.xs.length; index += 1) {
      const [sx, sy] = worldToScreen(view, track.xs[index] as number, track.ys[index] as number);
      if (index === 0) context.moveTo(sx, sy);
      else context.lineTo(sx, sy);
    }
    context.strokeStyle = track.color;
    context.lineWidth = track.width;
    context.lineCap = "round";
    context.setLineDash(track.isDashed ? [track.width * 2.2, track.width * 1.6] : []);
    context.stroke();
    if (track.decoration === "ticks") {
      context.lineWidth = track.width + tickExtraWidth;
      context.lineCap = "butt";
      context.setLineDash([...tickDash]);
      context.stroke();
    }
  }
  context.restore();
}
