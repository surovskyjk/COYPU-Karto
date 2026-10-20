// Candidate positions of station names around markers and of travel time labels beside track segments
import type { Box } from "./collisionGrid.ts";
import { pointAtFraction, polylineLength } from "../geometry/polyline.ts";

export interface NameCandidate {
  box: Box;
  textX: number;
  textY: number;
  anchor: "start" | "middle" | "end";
  cost: number;
  index: number;
}

export interface TimeCandidate {
  box: Box;
  arrowX: number;
  arrowY: number;
  arrowAngle: number;
  textX: number;
  textY: number;
  leader: { x0: number; y0: number; x1: number; y1: number } | null;
  cost: number;
  index: number;
}

const nameDirections: ReadonlyArray<{ dx: number; dy: number; cost: number }> = [
  { dx: 1, dy: 0, cost: 0 },
  { dx: 0.7071, dy: -0.7071, cost: 0.15 },
  { dx: 0.7071, dy: 0.7071, cost: 0.25 },
  { dx: -1, dy: 0, cost: 0.35 },
  { dx: -0.7071, dy: -0.7071, cost: 0.45 },
  { dx: -0.7071, dy: 0.7071, cost: 0.55 },
  { dx: 0, dy: -1, cost: 0.7 },
  { dx: 0, dy: 1, cost: 0.8 },
];

// Eight position Imhof candidates at two distances, reordered so positions across the track win
export function nameCandidates(x: number, y: number, markerRadius: number, width: number, height: number, screenTrackAngles: readonly number[]): NameCandidate[] {
  const candidates: NameCandidate[] = [];
  const distances = [markerRadius + 2.5, markerRadius + 7];
  distances.forEach((distance, distanceIndex) => {
    nameDirections.forEach((direction) => {
      const anchorX = x + direction.dx * distance;
      const anchorY = y + direction.dy * distance;
      const anchor: NameCandidate["anchor"] = direction.dx > 0.3 ? "start" : direction.dx < -0.3 ? "end" : "middle";
      const x0 = anchor === "start" ? anchorX : anchor === "end" ? anchorX - width : anchorX - width / 2;
      const y0 = direction.dy > 0.3 ? anchorY : direction.dy < -0.3 ? anchorY - height : anchorY - height / 2;
      const directionAngle = Math.atan2(direction.dy, direction.dx);
      let alongTrack = 0;
      for (const trackAngle of screenTrackAngles) alongTrack = Math.max(alongTrack, Math.abs(Math.cos(directionAngle - trackAngle)));
      const cost = direction.cost + alongTrack * 0.9 + distanceIndex * 0.6;
      const textX = anchor === "start" ? x0 : anchor === "end" ? x0 + width : x0 + width / 2;
      candidates.push({ box: { x0, y0, x1: x0 + width, y1: y0 + height }, textX, textY: y0 + height / 2, anchor, cost, index: candidates.length });
    });
  });
  return candidates;
}

export interface TimeCandidateOptions {
  textWidth: number;
  textHeight: number;
  arrowSize: number;
  trackHalfWidth: number;
  travelsForward: boolean;
  preferRightSide: boolean;
  allowLeaders: boolean;
}

const anchorFractions = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8];

// Candidates beside a screen space segment, horizontal text with an arrow along the travel direction
export function timeCandidates(xs: readonly number[], ys: readonly number[], options: TimeCandidateOptions): TimeCandidate[] {
  const candidates: TimeCandidate[] = [];
  const length = polylineLength(xs, ys);
  if (length < 10) return candidates;
  const padding = 1.5;
  const gap = 2;
  const width = options.arrowSize + gap + options.textWidth + padding * 2;
  const height = Math.max(options.textHeight, options.arrowSize) + padding;
  const offsets = options.allowLeaders ? [options.trackHalfWidth + 2.5, options.trackHalfWidth + 16] : [options.trackHalfWidth + 2.5];
  const fractions = length < width * 1.5 ? [0.5] : anchorFractions;
  offsets.forEach((offset, offsetIndex) => {
    for (const fraction of fractions) {
      const point = pointAtFraction(xs, ys, fraction);
      const travelAngle = options.travelsForward ? point.angle : point.angle + Math.PI;
      const directionX = Math.cos(travelAngle);
      const directionY = Math.sin(travelAngle);
      for (const side of [1, -1]) {
        const normalX = -directionY * side;
        const normalY = directionX * side;
        const reach = offset + Math.abs(normalX) * (width / 2) + Math.abs(normalY) * (height / 2);
        const centerX = point.x + normalX * reach;
        const centerY = point.y + normalY * reach;
        const x0 = centerX - width / 2;
        const y0 = centerY - height / 2;
        const isPreferredSide = options.preferRightSide ? side === 1 : true;
        const cost = Math.abs(fraction - 0.5) * 2 + (isPreferredSide ? 0 : 0.4) + offsetIndex * 3;
        const leader = offsetIndex > 0 ? { x0: point.x + normalX * (options.trackHalfWidth + 1), y0: point.y + normalY * (options.trackHalfWidth + 1), x1: centerX - normalX * (Math.abs(normalX) * width / 2 + Math.abs(normalY) * height / 2), y1: centerY - normalY * (Math.abs(normalX) * width / 2 + Math.abs(normalY) * height / 2) } : null;
        candidates.push({
          box: { x0, y0, x1: x0 + width, y1: y0 + height },
          arrowX: x0 + padding + options.arrowSize / 2,
          arrowY: centerY,
          arrowAngle: travelAngle,
          textX: x0 + padding + options.arrowSize + gap,
          textY: centerY,
          leader,
          cost,
          index: candidates.length,
        });
      }
    }
  });
  return candidates.sort((left, right) => left.cost - right.cost || left.index - right.index);
}
