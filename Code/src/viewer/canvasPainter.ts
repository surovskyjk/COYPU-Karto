// Paints basemap layers and track pieces of a scene onto a Canvas 2D context in screen pixels
import type { Scene } from "../core/render/scene.ts";
import { palette } from "../core/render/styles.ts";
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
  context.save();
  context.lineJoin = "round";
  context.lineCap = "round";
  const byKey = new Map(scene.basemapLayers.map((entry) => [entry.layer.key, entry]));
  const border = byKey.get("border");
  context.fillStyle = border ? palette.outside : palette.paper;
  context.fillRect(0, 0, view.width, view.height);
  if (border) {
    context.beginPath();
    for (const feature of border.features) for (const part of feature.parts) traceInterleaved(context, view, part, true);
    context.fillStyle = palette.paper;
    context.fill("evenodd");
  }
  const strokeLayer = (key: "municipalities" | "rivers" | "regions" | "highways" | "border", color: string, width: number, dash: number[], isClosed: boolean) => {
    const entry = byKey.get(key);
    if (!entry) return;
    context.beginPath();
    for (const feature of entry.features) for (const part of feature.parts) traceInterleaved(context, view, part, isClosed);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.setLineDash(dash);
    context.stroke();
  };
  strokeLayer("municipalities", palette.municipalityBorder, 0.45, [], true);
  strokeLayer("rivers", palette.river, 1.1, [], false);
  strokeLayer("regions", palette.regionBorder, 0.8, [4, 2.5], true);
  strokeLayer("highways", palette.highway, 1.4, [], false);
  strokeLayer("border", palette.stateBorder, 1.3, [], true);
  for (const track of scene.tracks) {
    if (track.bbox.maxX < box.minX || track.bbox.minX > box.maxX || track.bbox.maxY < box.minY || track.bbox.minY > box.maxY) continue;
    context.beginPath();
    for (let index = 0; index < track.xs.length; index += 1) {
      const [sx, sy] = worldToScreen(view, track.xs[index] as number, track.ys[index] as number);
      if (index === 0) context.moveTo(sx, sy);
      else context.lineTo(sx, sy);
    }
    context.strokeStyle = track.color;
    context.lineWidth = track.width;
    context.setLineDash(track.isDashed ? [track.width * 2.2, track.width * 1.6] : []);
    context.stroke();
  }
  context.restore();
}
