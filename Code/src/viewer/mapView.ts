// Interactive map: canvas geometry, SVG labels placed after gestures, pan, zoom, pinch, keyboard and hover inspection
import type { Translator } from "../core/i18n/i18n.ts";
import { layoutLabels } from "../core/labels/layout.ts";
import type { LabelLayout } from "../core/labels/layout.ts";
import { CachedTextMeasurer } from "../core/labels/textMeasure.ts";
import type { Bbox, CompiledNetwork, ProjectedBasemap } from "../core/model/types.ts";
import { buildScene } from "../core/render/scene.ts";
import type { DisplayState, Scene } from "../core/render/scene.ts";
import { arrowSvg, labelsSvg, markersSvg, svgStyleRules } from "../core/render/svgPainter.ts";
import { palette } from "../core/render/styles.ts";
import { convergenceAt, defaultLodThresholds, fitView, lodForScale, scaleDenominator, screenToWorld, screenUnitsPerMm, trueScaleDenominator } from "../core/render/view.ts";
import type { LodThresholds, ViewState } from "../core/render/view.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";
import type { TimedSegment } from "../core/travelTimes.ts";
import { paintScene } from "./canvasPainter.ts";
import { h } from "./dom.ts";
import { DomTextMeasurer } from "./domMeasurer.ts";
import { lineCard, segmentCard, stationCard } from "./hoverCard.ts";

export interface MapViewOptions {
  translator: Translator;
  lodThresholds?: LodThresholds;
  styleHost: HTMLElement | ShadowRoot;
}

type HoverTarget = { kind: "station"; stationId: string } | { kind: "segment"; segment: TimedSegment } | { kind: "line"; lineId: string } | null;

const labelDelayMs = 140;
const minMetresPerPixel = 4;

// Distance from a point to a polyline in screen units
function distanceToPolyline(x: number, y: number, xs: readonly number[], ys: readonly number[]): number {
  let best = Infinity;
  for (let index = 1; index < xs.length; index += 1) {
    const ax = xs[index - 1] as number;
    const ay = ys[index - 1] as number;
    const dx = (xs[index] as number) - ax;
    const dy = (ys[index] as number) - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

// Rounded scale bar length in metres not longer than the available width
function niceLength(maxMetres: number): number {
  const exponent = Math.pow(10, Math.floor(Math.log10(Math.max(maxMetres, 1))));
  for (const factor of [5, 2, 1]) if (factor * exponent <= maxMetres) return factor * exponent;
  return exponent;
}

export class MapView {
  readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: SVGSVGElement;
  private readonly hoverCard: HTMLDivElement;
  private readonly scaleBar: HTMLDivElement;
  private readonly northArrow: HTMLDivElement;
  private readonly lodBadge: HTMLDivElement;
  private readonly emptyNotice: HTMLDivElement;
  private readonly measurer: CachedTextMeasurer;
  private translator: Translator;
  private readonly lodThresholds: LodThresholds;
  private network: CompiledNetwork | null = null;
  private basemap: ProjectedBasemap | null = null;
  private scenario: ScenarioState | null = null;
  private display: DisplayState | null = null;
  private view: ViewState = { centerX: 0, centerY: 0, metresPerUnit: 1000, width: 1, height: 1, unitsPerMm: screenUnitsPerMm };
  private labelView: ViewState | null = null;
  private scene: Scene | null = null;
  private sceneKey = "";
  private dataVersion = 0;
  private stateVersion = 0;
  private layout: LabelLayout | null = null;
  private previousPlacement = new Map<string, number>();
  private paintFrame = 0;
  private labelTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; centerX: number; centerY: number } | null = null;
  private pinchStart: { distance: number; metresPerUnit: number; worldX: number; worldY: number } | null = null;
  private hovered: HoverTarget = null;
  private autoFitBbox: Bbox | null = null;
  private readonly sceneListeners: Array<(scene: Scene) => void> = [];
  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, options: MapViewOptions) {
    this.translator = options.translator;
    this.lodThresholds = options.lodThresholds ?? defaultLodThresholds;
    this.canvas = h("canvas", { className: "kartoCanvas" });
    this.overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.overlay.setAttribute("class", "kartoOverlay");
    this.hoverCard = h("div", { className: "kartoHover", attributes: { role: "tooltip" } });
    this.scaleBar = h("div", { className: "kartoScaleBar" });
    this.northArrow = h("div", { className: "kartoNorth", attributes: { "aria-hidden": "true" } });
    this.lodBadge = h("div", { className: "kartoLod" });
    this.emptyNotice = h("div", { className: "kartoEmpty", text: this.translator.t("noDataMap") });
    this.emptyNotice.hidden = true;
    const zoomControls = h("div", { className: "kartoZoom" }, [
      h("button", { text: "+", attributes: { type: "button", title: this.translator.t("zoomIn"), "aria-label": this.translator.t("zoomIn") }, onClick: () => this.zoomBy(1.6) }),
      h("button", { text: "−", attributes: { type: "button", title: this.translator.t("zoomOut"), "aria-label": this.translator.t("zoomOut") }, onClick: () => this.zoomBy(1 / 1.6) }),
      h("button", { text: "⤢", attributes: { type: "button", title: this.translator.t("zoomFit"), "aria-label": this.translator.t("zoomFit") }, onClick: () => this.fitAll() }),
      h("button", { className: "kartoZoomCountry", text: "CZ", attributes: { type: "button", title: this.translator.t("zoomCountry"), "aria-label": this.translator.t("zoomCountry") }, onClick: () => this.fitCountry() }),
    ]);
    this.root = h("div", { className: "kartoMap", attributes: { tabindex: "0", role: "application", "aria-label": this.translator.t("appSubtitle") } }, [this.canvas, this.overlay as unknown as Node, this.emptyNotice, zoomControls, this.northArrow, this.scaleBar, this.lodBadge, this.hoverCard]);
    container.append(this.root);
    this.measurer = new CachedTextMeasurer(new DomTextMeasurer(options.styleHost, svgStyleRules()));
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.root);
    this.handleResize();
    if ("fonts" in document) {
      document.fonts.ready.then(() => {
        this.measurer.clear();
        this.scheduleLabels(0);
      }).catch(() => undefined);
    }
  }

  // Replace the network and basemap, keeping the view unless asked to fit the new data
  setData(network: CompiledNetwork, basemap: ProjectedBasemap | null, shouldFit: boolean): void {
    this.network = network;
    this.basemap = basemap;
    this.dataVersion += 1;
    this.emptyNotice.hidden = network.lines.length > 0;
    this.previousPlacement.clear();
    if (shouldFit || this.view.width <= 1) this.fitAll();
    else this.invalidate(true);
  }

  // Apply a new scenario and display state
  setState(scenario: ScenarioState, display: DisplayState): void {
    this.scenario = scenario;
    this.display = display;
    this.stateVersion += 1;
    this.invalidate(true);
  }

  // Switch the interface language
  setTranslator(translator: Translator): void {
    this.translator = translator;
    this.stateVersion += 1;
    this.invalidate(true);
  }

  // Register a listener called whenever the scene is rebuilt
  onSceneChange(listener: (scene: Scene) => void): void {
    this.sceneListeners.push(listener);
  }

  // Current view state
  getView(): ViewState {
    return { ...this.view };
  }

  // Current scene, null before data and state are set
  getScene(): Scene | null {
    return this.scene;
  }

  // Fit the whole network into the map
  fitAll(): void {
    if (this.network) this.zoomToBbox(this.network.bbox);
  }

  // Fit the whole of Czechia into the map, whatever part of it the data covers
  fitCountry(): void {
    if (this.network) this.zoomToBbox(this.zoomLimitBbox(this.network));
  }

  // Union of the data and of Czechia, the widest extent the map lets the user zoom out to
  private zoomLimitBbox(network: CompiledNetwork): Bbox {
    const country = network.countryBbox ?? network.bbox;
    return { minX: Math.min(network.bbox.minX, country.minX), minY: Math.min(network.bbox.minY, country.minY), maxX: Math.max(network.bbox.maxX, country.maxX), maxY: Math.max(network.bbox.maxY, country.maxY) };
  }

  // Fit a world box into the map and keep it fitted on resizes until the user moves the map
  zoomToBbox(bbox: Bbox): void {
    this.autoFitBbox = bbox;
    this.applyFit(bbox);
  }

  // Fit a box into the current size
  private applyFit(bbox: Bbox): void {
    this.view = { ...fitView(bbox, this.view.width, this.view.height, Math.min(40, this.view.width * 0.06)) };
    this.clampView();
    this.invalidate(true);
  }

  // Stop observing and drop all elements
  destroy(): void {
    this.resizeObserver.disconnect();
    cancelAnimationFrame(this.paintFrame);
    if (this.labelTimer) clearTimeout(this.labelTimer);
    this.root.remove();
  }

  // Keep the zoom within useful limits: from street detail out to the whole of Czechia with some margin
  private clampView(): void {
    const limit = this.network ? this.zoomLimitBbox(this.network) : null;
    const maxMetres = limit ? (Math.max((limit.maxX - limit.minX) / Math.max(this.view.width, 1), (limit.maxY - limit.minY) / Math.max(this.view.height, 1))) * 2 : 5000;
    this.view.metresPerUnit = Math.max(minMetresPerPixel, Math.min(this.view.metresPerUnit, Math.max(maxMetres, minMetresPerPixel * 2)));
  }

  // Zoom around a screen point by a factor
  private zoomAround(screenX: number, screenY: number, factor: number): void {
    this.autoFitBbox = null;
    const [worldX, worldY] = screenToWorld(this.view, screenX, screenY);
    this.view.metresPerUnit /= factor;
    this.clampView();
    const [afterX, afterY] = screenToWorld(this.view, screenX, screenY);
    this.view.centerX += worldX - afterX;
    this.view.centerY += worldY - afterY;
    this.invalidate(false);
  }

  // Zoom around the map centre
  private zoomBy(factor: number): void {
    this.zoomAround(this.view.width / 2, this.view.height / 2, factor);
  }

  // Track the container size and the device pixel ratio
  private handleResize(): void {
    const rect = this.root.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 1);
    const height = Math.max(Math.round(rect.height), 1);
    const isFirst = this.view.width <= 1;
    this.view.width = width;
    this.view.height = height;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.overlay.setAttribute("width", String(width));
    this.overlay.setAttribute("height", String(height));
    this.overlay.setAttribute("viewBox", `0 0 ${width} ${height}`);
    if (isFirst && this.network) this.fitAll();
    else if (this.autoFitBbox) this.applyFit(this.autoFitBbox);
    else this.invalidate(true);
  }

  // Repaint now and place labels after the interaction settles
  private invalidate(isImmediateLabels: boolean): void {
    cancelAnimationFrame(this.paintFrame);
    this.paintFrame = requestAnimationFrame(() => this.paint());
    this.scheduleLabels(isImmediateLabels ? 0 : labelDelayMs);
  }

  // Debounced label placement
  private scheduleLabels(delayMs: number): void {
    if (this.labelTimer) clearTimeout(this.labelTimer);
    this.labelTimer = setTimeout(() => {
      this.labelTimer = null;
      this.placeLabels();
    }, delayMs);
  }

  // Current scene, rebuilt only when data, state or level of detail changed
  private currentScene(): Scene | null {
    if (!this.network || !this.scenario || !this.display) return null;
    const lod = lodForScale(scaleDenominator(this.view), this.lodThresholds);
    const key = `${this.dataVersion}|${this.stateVersion}|${lod}`;
    if (key !== this.sceneKey || !this.scene) {
      this.scene = buildScene(this.network, this.basemap, this.scenario, this.display, lod);
      this.sceneKey = key;
      for (const listener of this.sceneListeners) listener(this.scene);
    }
    return this.scene;
  }

  // Paint the canvas and move the stale label overlay along with the view
  private paint(): void {
    const scene = this.currentScene();
    const context = this.canvas.getContext("2d");
    if (!context) return;
    const ratio = this.canvas.width / Math.max(this.view.width, 1);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!scene) {
      context.fillStyle = palette.paper;
      context.fillRect(0, 0, this.view.width, this.view.height);
      return;
    }
    paintScene(context, scene, this.view);
    this.updateOverlayTransform();
    this.updateHud(scene);
  }

  // CSS transform that maps the last label placement onto the current view during gestures
  private updateOverlayTransform(): void {
    const labelView = this.labelView;
    if (!labelView) return;
    const k = labelView.metresPerUnit / this.view.metresPerUnit;
    const tx = (this.view.width / 2) * (1 - k) + (labelView.centerX - this.view.centerX) / this.view.metresPerUnit;
    const ty = (this.view.height / 2) * (1 - k) + (this.view.centerY - labelView.centerY) / this.view.metresPerUnit;
    const isIdentity = Math.abs(k - 1) < 1e-9 && Math.abs(tx) < 0.01 && Math.abs(ty) < 0.01;
    this.overlay.style.transform = isIdentity ? "" : `translate(${tx}px, ${ty}px) scale(${k})`;
    this.overlay.classList.toggle("isMoving", !isIdentity);
  }

  // Place labels for the current view and redraw the overlay
  private placeLabels(): void {
    const scene = this.currentScene();
    if (!scene || this.pointers.size > 0) {
      if (this.pointers.size > 0) this.scheduleLabels(labelDelayMs);
      return;
    }
    const frame = { x0: 2, y0: 2, x1: this.view.width - 2, y1: this.view.height - 2 };
    const furniture = [{ x0: this.view.width - 46, y0: 0, x1: this.view.width, y1: 190 }, { x0: 0, y0: this.view.height - 34, x1: 230, y1: this.view.height }];
    this.layout = layoutLabels(scene, this.view, this.measurer, { frame, furniture, previous: this.previousPlacement, allowLeaders: false, repairPasses: 1, directionMode: this.scenario?.direction ?? "forward" });
    this.previousPlacement = new Map(this.layout.texts.map((text) => [text.key, text.candidateIndex]));
    this.overlay.innerHTML = `<style>${svgStyleRules()}</style>${markersSvg(this.layout)}${labelsSvg(this.layout)}`;
    this.labelView = { ...this.view };
    this.overlay.style.transform = "";
    this.overlay.classList.remove("isMoving");
  }

  // Scale bar, true north arrow and level of detail badge
  private updateHud(scene: Scene): void {
    if (!this.network) return;
    const grid = this.network.crs.grid;
    const denominator = trueScaleDenominator(this.view, grid);
    const metresPerPixel = denominator / (screenUnitsPerMm * 1000);
    const lengthM = niceLength(metresPerPixel * 120);
    const barWidth = lengthM / metresPerPixel;
    const lengthText = lengthM >= 1000 ? `${this.translator.formatInteger(lengthM / 1000)} km` : `${this.translator.formatInteger(lengthM)} m`;
    const roundedDenominator = Math.round(denominator / 1000) * 1000;
    this.scaleBar.innerHTML = "";
    this.scaleBar.append(
      h("div", { className: "kartoScaleLine", attributes: { style: `width:${barWidth.toFixed(1)}px` } }),
      h("span", { text: `${lengthText} · ${this.translator.t("scaleLabel", { scale: this.translator.formatInteger(roundedDenominator) })}` }),
    );
    const convergence = convergenceAt(grid, this.view.centerX, this.view.centerY);
    this.northArrow.innerHTML = `<svg width="26" height="34" viewBox="-13 -17 26 34"><g transform="rotate(${convergence.toFixed(2)})">${arrowSvg(0, -2, -Math.PI / 2, 18, palette.ink)}<text x="0" y="13" text-anchor="middle" class="kartoNorthText">${this.translator.t("printNorth")}</text></g></svg>`;
    this.lodBadge.textContent = this.translator.t("lodLabel", { lod: scene.lod });
  }

  // Hit test stations, labels, track segments and whole lines at a screen point
  private hitTest(x: number, y: number): HoverTarget {
    const layout = this.layout;
    if (!layout || this.overlay.classList.contains("isMoving")) return null;
    let bestStation: { stationId: string; distance: number } | null = null;
    for (const marker of layout.markers) {
      const distance = Math.hypot(marker.x - x, marker.y - y);
      if (distance <= marker.radius + 5 && (!bestStation || distance < bestStation.distance)) bestStation = { stationId: marker.stationId, distance };
    }
    if (bestStation) return { kind: "station", stationId: bestStation.stationId };
    for (const text of layout.texts) {
      if (x >= text.box.x0 && x <= text.box.x1 && y >= text.box.y0 && y <= text.box.y1) {
        if (text.stationId) return { kind: "station", stationId: text.stationId };
        if (text.segment) return { kind: "segment", segment: text.segment };
        if (text.lineId) return { kind: "line", lineId: text.lineId };
      }
    }
    let bestSegment: { segment: TimedSegment; distance: number } | null = null;
    let bestLine: { lineId: string; distance: number } | null = null;
    for (const track of layout.screenTracks) {
      const distance = distanceToPolyline(x, y, track.xs, track.ys);
      if (distance > track.width / 2 + 5) continue;
      if (track.segment && (!bestSegment || distance < bestSegment.distance)) bestSegment = { segment: track.segment, distance };
      if (!track.segment && (!bestLine || distance < bestLine.distance)) bestLine = { lineId: track.lineId, distance };
    }
    if (bestSegment) return { kind: "segment", segment: bestSegment.segment };
    return bestLine ? { kind: "line", lineId: bestLine.lineId } : null;
  }

  // Show or hide the hover card for the target near the pointer
  private updateHover(x: number, y: number): void {
    const target = this.hitTest(x, y);
    const isSame = JSON.stringify(target) === JSON.stringify(this.hovered);
    this.hovered = target;
    if (!target || !this.network) {
      this.hoverCard.classList.remove("isVisible");
      this.root.style.cursor = "";
      return;
    }
    this.root.style.cursor = "pointer";
    if (!isSame) {
      this.hoverCard.innerHTML = "";
      if (target.kind === "station") {
        const station = this.network.stations.find((candidate) => candidate.stationId === target.stationId);
        if (station) this.hoverCard.append(stationCard(station, this.network, this.translator));
      } else if (target.kind === "line") {
        const line = this.network.lines.find((candidate) => candidate.lineId === target.lineId);
        if (line) this.hoverCard.append(lineCard(line, this.translator));
      } else {
        const resolved = this.scene?.resolved.find((entry) => entry.line.lineId === target.segment.lineId);
        this.hoverCard.append(segmentCard(target.segment, resolved, this.translator));
      }
    }
    this.hoverCard.classList.add("isVisible");
    const cardWidth = this.hoverCard.offsetWidth;
    const cardHeight = this.hoverCard.offsetHeight;
    const left = x + 16 + cardWidth > this.view.width ? Math.max(4, x - 16 - cardWidth) : x + 16;
    const top = y + 16 + cardHeight > this.view.height ? Math.max(4, y - 16 - cardHeight) : y + 16;
    this.hoverCard.style.transform = `translate(${left}px, ${top}px)`;
  }

  // Pointer, wheel and keyboard handlers
  private bindEvents(): void {
    const local = (event: PointerEvent | WheelEvent) => {
      const rect = this.root.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    this.root.addEventListener("pointerdown", (event) => {
      if ((event.target as HTMLElement).closest("button")) return;
      this.root.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, local(event));
      this.hoverCard.classList.remove("isVisible");
      if (this.pointers.size === 1) {
        const point = local(event);
        this.dragStart = { x: point.x, y: point.y, centerX: this.view.centerX, centerY: this.view.centerY };
      } else if (this.pointers.size === 2) {
        const [first, second] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const [worldX, worldY] = screenToWorld(this.view, (first.x + second.x) / 2, (first.y + second.y) / 2);
        this.pinchStart = { distance: Math.hypot(first.x - second.x, first.y - second.y), metresPerUnit: this.view.metresPerUnit, worldX, worldY };
        this.dragStart = null;
      }
    });
    this.root.addEventListener("pointermove", (event) => {
      const point = local(event);
      if (!this.pointers.has(event.pointerId)) {
        this.updateHover(point.x, point.y);
        return;
      }
      this.pointers.set(event.pointerId, point);
      if (this.pinchStart && this.pointers.size === 2) {
        const [first, second] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const distance = Math.hypot(first.x - second.x, first.y - second.y);
        this.autoFitBbox = null;
        this.view.metresPerUnit = this.pinchStart.metresPerUnit * (this.pinchStart.distance / Math.max(distance, 1));
        this.clampView();
        const middleX = (first.x + second.x) / 2;
        const middleY = (first.y + second.y) / 2;
        this.view.centerX = this.pinchStart.worldX - (middleX - this.view.width / 2) * this.view.metresPerUnit;
        this.view.centerY = this.pinchStart.worldY + (middleY - this.view.height / 2) * this.view.metresPerUnit;
        this.invalidate(false);
      } else if (this.dragStart) {
        this.autoFitBbox = null;
        this.view.centerX = this.dragStart.centerX - (point.x - this.dragStart.x) * this.view.metresPerUnit;
        this.view.centerY = this.dragStart.centerY + (point.y - this.dragStart.y) * this.view.metresPerUnit;
        this.invalidate(false);
      }
    });
    const release = (event: PointerEvent) => {
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) this.pinchStart = null;
      if (this.pointers.size === 0) {
        this.dragStart = null;
        this.scheduleLabels(labelDelayMs);
      }
    };
    this.root.addEventListener("pointerup", release);
    this.root.addEventListener("pointercancel", release);
    this.root.addEventListener("pointerleave", () => {
      if (this.pointers.size === 0) this.hoverCard.classList.remove("isVisible");
    });
    this.root.addEventListener("wheel", (event) => {
      event.preventDefault();
      const point = local(event);
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      this.zoomAround(point.x, point.y, Math.exp(-delta * 0.0018));
    }, { passive: false });
    this.root.addEventListener("dblclick", (event) => {
      const rect = this.root.getBoundingClientRect();
      this.zoomAround(event.clientX - rect.left, event.clientY - rect.top, 2);
    });
    this.root.addEventListener("keydown", (event) => {
      const step = 80 * this.view.metresPerUnit;
      const handled = new Map<string, () => void>([
        ["+", () => this.zoomBy(1.5)], ["=", () => this.zoomBy(1.5)], ["-", () => this.zoomBy(1 / 1.5)],
        ["ArrowLeft", () => { this.autoFitBbox = null; this.view.centerX -= step; this.invalidate(false); }], ["ArrowRight", () => { this.autoFitBbox = null; this.view.centerX += step; this.invalidate(false); }],
        ["ArrowUp", () => { this.autoFitBbox = null; this.view.centerY += step; this.invalidate(false); }], ["ArrowDown", () => { this.autoFitBbox = null; this.view.centerY -= step; this.invalidate(false); }],
        ["0", () => this.fitAll()], ["9", () => this.fitCountry()],
      ]).get(event.key);
      if (handled) {
        event.preventDefault();
        handled();
      }
    });
  }
}
