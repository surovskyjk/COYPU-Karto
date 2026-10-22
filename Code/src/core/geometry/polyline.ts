// Chainage based polyline helpers: slicing legs, locating points and tangents along a line
import type { ChainedPolyline } from "../model/types.ts";

export interface PolylinePoint {
  x: number;
  y: number;
  angle: number;
}

// Index of the last vertex whose chainage is not greater than km, assuming ascending chainage
function lowerIndex(kms: readonly number[], km: number): number {
  let low = 0;
  let high = kms.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((kms[middle] as number) <= km) low = middle;
    else high = middle - 1;
  }
  return low;
}

// Point and forward tangent angle at a chainage, clamped to the polyline ends
export function pointAtKm(line: ChainedPolyline, km: number): PolylinePoint {
  const count = line.kms.length;
  if (count === 0) return { x: 0, y: 0, angle: 0 };
  if (count === 1) return { x: line.xs[0] as number, y: line.ys[0] as number, angle: 0 };
  const index = Math.min(lowerIndex(line.kms, km), count - 2);
  const startKm = line.kms[index] as number;
  const endKm = line.kms[index + 1] as number;
  const ratio = endKm > startKm ? Math.max(0, Math.min(1, (km - startKm) / (endKm - startKm))) : 0;
  const ax = line.xs[index] as number;
  const ay = line.ys[index] as number;
  const bx = line.xs[index + 1] as number;
  const by = line.ys[index + 1] as number;
  return { x: ax + (bx - ax) * ratio, y: ay + (by - ay) * ratio, angle: Math.atan2(by - ay, bx - ax) };
}

// Sub-polyline between two chainages in ascending chainage order, with interpolated end points
export function sliceByKm(line: ChainedPolyline, fromKm: number, toKm: number): ChainedPolyline {
  const lowKm = Math.min(fromKm, toKm);
  const highKm = Math.max(fromKm, toKm);
  const start = pointAtKm(line, lowKm);
  const end = pointAtKm(line, highKm);
  const xs = [start.x];
  const ys = [start.y];
  const kms = [lowKm];
  for (let index = 0; index < line.kms.length; index += 1) {
    const km = line.kms[index] as number;
    if (km > lowKm && km < highKm) {
      xs.push(line.xs[index] as number);
      ys.push(line.ys[index] as number);
      kms.push(km);
    }
  }
  xs.push(end.x);
  ys.push(end.y);
  kms.push(highKm);
  return { xs, ys, kms };
}

// Planar length of a polyline in coordinate units
export function polylineLength(xs: readonly number[], ys: readonly number[]): number {
  let length = 0;
  for (let index = 1; index < xs.length; index += 1) {
    length += Math.hypot((xs[index] as number) - (xs[index - 1] as number), (ys[index] as number) - (ys[index - 1] as number));
  }
  return length;
}

// Point and tangent at a fraction of the planar length of a polyline
export function pointAtFraction(xs: readonly number[], ys: readonly number[], fraction: number): PolylinePoint {
  const total = polylineLength(xs, ys);
  const target = total * Math.max(0, Math.min(1, fraction));
  let walked = 0;
  for (let index = 1; index < xs.length; index += 1) {
    const ax = xs[index - 1] as number;
    const ay = ys[index - 1] as number;
    const bx = xs[index] as number;
    const by = ys[index] as number;
    const segment = Math.hypot(bx - ax, by - ay);
    if (walked + segment >= target && segment > 0) {
      const ratio = (target - walked) / segment;
      return { x: ax + (bx - ax) * ratio, y: ay + (by - ay) * ratio, angle: Math.atan2(by - ay, bx - ax) };
    }
    walked += segment;
  }
  const last = xs.length - 1;
  const angle = last > 0 ? Math.atan2((ys[last] as number) - (ys[last - 1] as number), (xs[last] as number) - (xs[last - 1] as number)) : 0;
  return { x: xs[last] ?? 0, y: ys[last] ?? 0, angle };
}

// Sub-polyline between two fractions of the planar length, with interpolated end points
export function sliceByFraction(xs: readonly number[], ys: readonly number[], fromFraction: number, toFraction: number): { xs: number[]; ys: number[] } {
  const total = polylineLength(xs, ys);
  const low = total * Math.max(0, Math.min(fromFraction, toFraction));
  const high = total * Math.min(1, Math.max(fromFraction, toFraction));
  const start = pointAtFraction(xs, ys, low / Math.max(total, 1e-9));
  const end = pointAtFraction(xs, ys, high / Math.max(total, 1e-9));
  const sliceXs = [start.x];
  const sliceYs = [start.y];
  let walked = 0;
  for (let index = 1; index < xs.length; index += 1) {
    walked += Math.hypot((xs[index] as number) - (xs[index - 1] as number), (ys[index] as number) - (ys[index - 1] as number));
    if (walked > low && walked < high) {
      sliceXs.push(xs[index] as number);
      sliceYs.push(ys[index] as number);
    }
  }
  sliceXs.push(end.x);
  sliceYs.push(end.y);
  return { xs: sliceXs, ys: sliceYs };
}
