// Deterministic greedy label placement with a displacement repair pass, identical for screen and paper
import { polylineLength, sliceByFraction } from "../geometry/polyline.ts";
import type { LineNumberRequest, Scene, StationSymbol, TimeLabelRequest } from "../render/scene.ts";
import { markerRadius, markerStrokeColor, tickExtraWidth } from "../render/styles.ts";
import type { MarkerKind, TextStyleKey, ViewMode } from "../render/styles.ts";
import { worldToScreen } from "../render/view.ts";
import type { ViewState } from "../render/view.ts";
import type { TimedSegment } from "../travelTimes.ts";
import { nameCandidates, timeCandidates } from "./candidates.ts";
import type { NameCandidate, TimeCandidate } from "./candidates.ts";
import { boxInside, boxesOverlap, CollisionGrid } from "./collisionGrid.ts";
import type { Box } from "./collisionGrid.ts";
import type { TextMeasurer } from "./textMeasure.ts";

export interface PlacedMarker {
  stationId: string;
  kind: MarkerKind;
  x: number;
  y: number;
  radius: number;
  isServed: boolean;
  stroke: string;
}

export type LabelKind = "name" | "time" | "lineNumber";

export interface PlacedText {
  key: string;
  kind: LabelKind;
  styleKey: TextStyleKey;
  text: string;
  textX: number;
  textY: number;
  anchor: "start" | "middle" | "end";
  box: Box;
  candidateIndex: number;
  stationId: string | null;
  lineId: string | null;
  segment: TimedSegment | null;
  arrow: { x: number; y: number; angle: number; size: number } | null;
  leader: { x0: number; y0: number; x1: number; y1: number } | null;
}

export interface LabelLayout {
  markers: PlacedMarker[];
  texts: PlacedText[];
  droppedKeys: string[];
  droppedTimeCount: number;
  screenTracks: Array<{ key: string; xs: number[]; ys: number[]; width: number; segment: TimedSegment | null; lineId: string }>;
}

export interface LayoutOptions {
  frame: Box;
  furniture: Box[];
  previous: ReadonlyMap<string, number> | null;
  allowLeaders: boolean;
  repairPasses: number;
  directionMode: "forward" | "reverse" | "both";
}

interface LabelRequest {
  key: string;
  priority: number;
  kind: LabelKind;
  styleKey: TextStyleKey;
  text: string;
  stationId: string | null;
  lineId: string | null;
  segment: TimedSegment | null;
  nameCandidates: NameCandidate[];
  timeCandidates: TimeCandidate[];
  isTrackSoft: boolean;
}

const namePriority: Record<MarkerKind, number> = { hub3: 400, hub2: 300, sp: 150, os: 100, pass: 50 };
const capitalPriorityBonus = 100;
const trackSampleStep = 6;
const lineNumberSpacing = 280;
const maxLineNumbersPerLine = 24;
const kindOrder: Record<LabelKind, number> = { time: 0, lineNumber: 1, name: 2 };

// Screen polyline of world coordinates
function toScreen(view: ViewState, xs: readonly number[], ys: readonly number[]): { xs: number[]; ys: number[] } {
  const screenXs: number[] = [];
  const screenYs: number[] = [];
  for (let index = 0; index < xs.length; index += 1) {
    const [sx, sy] = worldToScreen(view, xs[index] as number, ys[index] as number);
    screenXs.push(sx);
    screenYs.push(sy);
  }
  return { xs: screenXs, ys: screenYs };
}

// Small boxes sampled along a screen polyline, used as track obstacles
function trackBoxes(xs: readonly number[], ys: readonly number[], halfWidth: number, frame: Box): Box[] {
  const boxes: Box[] = [];
  for (let index = 1; index < xs.length; index += 1) {
    const ax = xs[index - 1] as number;
    const ay = ys[index - 1] as number;
    const bx = xs[index] as number;
    const by = ys[index] as number;
    const length = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(length / trackSampleStep));
    for (let step = 0; step <= steps; step += 1) {
      const x = ax + ((bx - ax) * step) / steps;
      const y = ay + ((by - ay) * step) / steps;
      if (x < frame.x0 - 10 || x > frame.x1 + 10 || y < frame.y0 - 10 || y > frame.y1 + 10) continue;
      boxes.push({ x0: x - halfWidth, y0: y - halfWidth, x1: x + halfWidth, y1: y + halfWidth });
    }
  }
  return boxes;
}

// Build station name requests for all visible station symbols
function nameRequests(view: ViewState, stations: readonly StationSymbol[], measurer: TextMeasurer, viewMode: ViewMode): { requests: LabelRequest[]; markers: PlacedMarker[] } {
  const requests: LabelRequest[] = [];
  const markers: PlacedMarker[] = [];
  for (const symbol of stations) {
    const [x, y] = worldToScreen(view, symbol.station.x, symbol.station.y);
    const radius = markerRadius[symbol.kind];
    markers.push({ stationId: symbol.station.stationId, kind: symbol.kind, x, y, radius, isServed: symbol.isServed, stroke: markerStrokeColor(symbol.kind, viewMode) });
    const size = measurer.measure(symbol.label, symbol.styleKey);
    const screenAngles = symbol.trackAngles.map((angle) => -angle);
    requests.push({
      key: `name|${symbol.station.stationId}`,
      priority: namePriority[symbol.kind] + (symbol.isCapital ? capitalPriorityBonus : 0) + Math.min((symbol.station.population ?? 0) / 1e6, 0.99),
      kind: "name",
      styleKey: symbol.styleKey,
      text: symbol.label,
      stationId: symbol.station.stationId,
      lineId: null,
      segment: null,
      nameCandidates: nameCandidates(x, y, radius, size.width, size.height, screenAngles),
      timeCandidates: [],
      isTrackSoft: symbol.kind === "hub3" || symbol.kind === "hub2",
    });
  }
  return { requests, markers };
}

// Build travel time requests beside their screen segments
function timeRequests(view: ViewState, labels: readonly TimeLabelRequest[], measurer: TextMeasurer, trackHalfWidths: ReadonlyMap<string, number>, options: LayoutOptions, lod: number): LabelRequest[] {
  const styleKey: TextStyleKey = lod === 1 ? "timeLarge" : "time";
  return labels.map((label) => {
    const screen = toScreen(view, label.xs, label.ys);
    const size = measurer.measure(label.text, styleKey);
    const candidates = timeCandidates(screen.xs, screen.ys, {
      textWidth: size.width,
      textHeight: size.height,
      arrowSize: size.height * 0.62,
      trackHalfWidth: trackHalfWidths.get(label.segment.lineId) ?? 1.5,
      travelsForward: label.travelsForward,
      preferRightSide: options.directionMode === "both",
      allowLeaders: options.allowLeaders,
    });
    return { key: `time|${label.key}`, priority: label.priority, kind: "time" as const, styleKey, text: label.text, stationId: null, lineId: label.segment.lineId, segment: label.segment, nameCandidates: [], timeCandidates: candidates, isTrackSoft: false };
  });
}

// Build line number requests repeated along every line, one per window of about lineNumberSpacing screen units
function lineNumberRequests(view: ViewState, labels: readonly LineNumberRequest[], measurer: TextMeasurer, trackHalfWidths: ReadonlyMap<string, number>): LabelRequest[] {
  const requests: LabelRequest[] = [];
  for (const label of labels) {
    const screen = toScreen(view, label.xs, label.ys);
    const count = Math.max(1, Math.min(maxLineNumbersPerLine, Math.round(polylineLength(screen.xs, screen.ys) / lineNumberSpacing)));
    const size = measurer.measure(label.text, "lineNumber");
    for (let index = 0; index < count; index += 1) {
      const window = sliceByFraction(screen.xs, screen.ys, index / count, (index + 1) / count);
      const candidates = timeCandidates(window.xs, window.ys, { textWidth: size.width, textHeight: size.height, arrowSize: 0, trackHalfWidth: trackHalfWidths.get(label.lineId) ?? 1.5, travelsForward: true, preferRightSide: false, allowLeaders: false });
      requests.push({ key: `line|${label.key}|${index}`, priority: label.priority - (index === 0 ? 0 : 60), kind: "lineNumber", styleKey: "lineNumber", text: label.text, stationId: null, lineId: label.lineId, segment: null, nameCandidates: [], timeCandidates: candidates, isTrackSoft: false });
    }
  }
  return requests;
}

// Candidate boxes of a request in cost order including the stability bonus
function orderedCandidates(request: LabelRequest, previous: ReadonlyMap<string, number> | null): Array<NameCandidate | TimeCandidate> {
  const list: Array<NameCandidate | TimeCandidate> = request.kind === "name" ? request.nameCandidates : request.timeCandidates;
  const previousIndex = previous?.get(request.key);
  const bonus = (candidate: NameCandidate | TimeCandidate) => (candidate.index === previousIndex ? -0.3 : 0);
  return [...list].sort((left, right) => left.cost + bonus(left) - (right.cost + bonus(right)) || left.index - right.index);
}

// Turn a chosen candidate into a placed text
function placedFrom(request: LabelRequest, candidate: NameCandidate | TimeCandidate): PlacedText {
  if (request.kind === "name") {
    const nameCandidate = candidate as NameCandidate;
    return { key: request.key, kind: "name", styleKey: request.styleKey, text: request.text, textX: nameCandidate.textX, textY: nameCandidate.textY, anchor: nameCandidate.anchor, box: nameCandidate.box, candidateIndex: nameCandidate.index, stationId: request.stationId, lineId: null, segment: null, arrow: null, leader: null };
  }
  const timeCandidate = candidate as TimeCandidate;
  if (request.kind === "lineNumber") {
    return { key: request.key, kind: "lineNumber", styleKey: request.styleKey, text: request.text, textX: (timeCandidate.box.x0 + timeCandidate.box.x1) / 2, textY: timeCandidate.textY, anchor: "middle", box: timeCandidate.box, candidateIndex: timeCandidate.index, stationId: null, lineId: request.lineId, segment: null, arrow: null, leader: null };
  }
  const arrowSize = (timeCandidate.textX - timeCandidate.box.x0) - 3.5;
  return { key: request.key, kind: "time", styleKey: request.styleKey, text: request.text, textX: timeCandidate.textX, textY: timeCandidate.textY, anchor: "start", box: timeCandidate.box, candidateIndex: timeCandidate.index, stationId: null, lineId: request.lineId, segment: request.segment, arrow: { x: timeCandidate.arrowX, y: timeCandidate.arrowY, angle: timeCandidate.arrowAngle, size: arrowSize }, leader: timeCandidate.leader };
}

// Place all labels of a scene in a view
export function layoutLabels(scene: Scene, view: ViewState, measurer: TextMeasurer, options: LayoutOptions): LabelLayout {
  const frame = options.frame;
  const hardGrid = new CollisionGrid();
  const trackGrid = new CollisionGrid();
  const screenTracks: LabelLayout["screenTracks"] = [];
  const trackHalfWidths = new Map<string, number>();
  for (const track of scene.tracks) {
    const screen = toScreen(view, track.xs, track.ys);
    screenTracks.push({ key: track.key, xs: screen.xs, ys: screen.ys, width: track.width, segment: track.segment, lineId: track.lineId });
    const halfWidth = (track.width + (track.decoration === "ticks" ? tickExtraWidth : 0)) / 2;
    trackHalfWidths.set(track.lineId, Math.max(trackHalfWidths.get(track.lineId) ?? 0, halfWidth));
    if (track.segment === null) for (const box of trackBoxes(screen.xs, screen.ys, halfWidth + 1, frame)) trackGrid.insert(box);
  }
  for (const box of options.furniture) hardGrid.insert(box);
  const names = nameRequests(view, scene.stations, measurer, scene.viewMode);
  for (const marker of names.markers) hardGrid.insert({ x0: marker.x - marker.radius - 1, y0: marker.y - marker.radius - 1, x1: marker.x + marker.radius + 1, y1: marker.y + marker.radius + 1 });
  const visibleMarkers = names.markers.filter((marker) => marker.x >= frame.x0 && marker.x <= frame.x1 && marker.y >= frame.y0 && marker.y <= frame.y1);
  const requests = [...names.requests, ...lineNumberRequests(view, scene.lineNumberLabels, measurer, trackHalfWidths), ...timeRequests(view, scene.timeLabels, measurer, trackHalfWidths, options, scene.lod)]
    .filter((request) => (request.kind === "name" ? request.nameCandidates : request.timeCandidates).some((candidate) => boxesOverlap(candidate.box, frame)))
    .sort((left, right) => right.priority - left.priority || (left.key < right.key ? -1 : 1));

  const placed = new Map<string, PlacedText>();
  const placedGrid = new CollisionGrid();
  const dropped: LabelRequest[] = [];
  const fits = (box: Box, allowTracks: boolean) => boxInside(box, frame) && !hardGrid.collides(box) && !placedGrid.collides(box) && (allowTracks || !trackGrid.collides(box));
  for (const request of requests) {
    const candidates = orderedCandidates(request, options.previous);
    let chosen = candidates.find((candidate) => fits(candidate.box, false));
    if (!chosen && request.isTrackSoft) chosen = candidates.find((candidate) => fits(candidate.box, true));
    if (chosen) {
      const text = placedFrom(request, chosen);
      placed.set(request.key, text);
      placedGrid.insert(text.box);
    } else {
      dropped.push(request);
    }
  }

  const requestByKey = new Map(requests.map((entry) => [entry.key, entry]));
  for (let pass = 0; pass < options.repairPasses && dropped.length > 0; pass += 1) {
    const index = new PlacedIndex(placed);
    const stillDropped: LabelRequest[] = [];
    dropped.forEach((request, position) => {
      if (position >= maxRepairsPerPass || !repairOne(request, requestByKey, placed, index, hardGrid, trackGrid, frame, options.previous)) stillDropped.push(request);
    });
    dropped.splice(0, dropped.length, ...stillDropped);
  }

  const texts = [...placed.values()].sort((left, right) => kindOrder[left.kind] - kindOrder[right.kind] || (left.key < right.key ? -1 : 1));
  return {
    markers: visibleMarkers,
    texts,
    droppedKeys: dropped.map((request) => request.key).sort(),
    droppedTimeCount: dropped.filter((request) => request.kind === "time").length,
    screenTracks,
  };
}

// Spatial index of placed labels by key, kept in sync while repairs move labels
class PlacedIndex {
  private readonly cellSize = 64;
  private readonly cells = new Map<string, Set<string>>();
  private readonly placed: Map<string, PlacedText>;

  constructor(placed: Map<string, PlacedText>) {
    this.placed = placed;
    for (const text of placed.values()) this.add(text);
  }

  // Cell keys touched by a box
  private cellKeys(box: Box): string[] {
    const keys: string[] = [];
    for (let column = Math.floor(box.x0 / this.cellSize); column <= Math.floor(box.x1 / this.cellSize); column += 1) {
      for (let row = Math.floor(box.y0 / this.cellSize); row <= Math.floor(box.y1 / this.cellSize); row += 1) keys.push(`${column},${row}`);
    }
    return keys;
  }

  add(text: PlacedText): void {
    for (const cellKey of this.cellKeys(text.box)) {
      const cell = this.cells.get(cellKey);
      if (cell) cell.add(text.key);
      else this.cells.set(cellKey, new Set([text.key]));
    }
  }

  remove(text: PlacedText): void {
    for (const cellKey of this.cellKeys(text.box)) this.cells.get(cellKey)?.delete(text.key);
  }

  // Placed labels overlapping a box
  overlapping(box: Box): PlacedText[] {
    const found = new Map<string, PlacedText>();
    for (const cellKey of this.cellKeys(box)) {
      for (const key of this.cells.get(cellKey) ?? []) {
        const text = this.placed.get(key);
        if (text && boxesOverlap(text.box, box)) found.set(key, text);
      }
    }
    return [...found.values()];
  }
}

const maxRepairsPerPass = 250;

// Try to place a dropped label by moving one lower priority neighbour to another free candidate
function repairOne(request: LabelRequest, requestByKey: ReadonlyMap<string, LabelRequest>, placed: Map<string, PlacedText>, index: PlacedIndex, hardGrid: CollisionGrid, trackGrid: CollisionGrid, frame: Box, previous: ReadonlyMap<string, number> | null): boolean {
  for (const candidate of orderedCandidates(request, previous)) {
    if (!boxInside(candidate.box, frame) || hardGrid.collides(candidate.box) || (!request.isTrackSoft && trackGrid.collides(candidate.box))) continue;
    const blockers = index.overlapping(candidate.box);
    if (blockers.length !== 1) continue;
    const blocker = blockers[0] as PlacedText;
    const blockerRequest = requestByKey.get(blocker.key);
    if (!blockerRequest || blockerRequest.priority > request.priority + 50) continue;
    for (const alternative of orderedCandidates(blockerRequest, previous)) {
      if (alternative.index === blocker.candidateIndex) continue;
      if (!boxInside(alternative.box, frame) || hardGrid.collides(alternative.box) || boxesOverlap(alternative.box, candidate.box)) continue;
      if (!blockerRequest.isTrackSoft && trackGrid.collides(alternative.box)) continue;
      if (index.overlapping(alternative.box).some((text) => text.key !== blocker.key)) continue;
      const moved = placedFrom(blockerRequest, alternative);
      const added = placedFrom(request, candidate);
      index.remove(blocker);
      placed.set(blocker.key, moved);
      placed.set(request.key, added);
      index.add(moved);
      index.add(added);
      return true;
    }
  }
  return false;
}
