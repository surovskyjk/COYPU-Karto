// Douglas-Peucker simplification returning the kept vertex indices, iterative and deterministic

// Squared distance of point p to segment ab
export function squaredSegmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared > 0 ? ((px - ax) * dx + (py - ay) * dy) / lengthSquared : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx - px;
  const cy = ay + t * dy - py;
  return cx * cx + cy * cy;
}

// Indices of the vertices kept by Douglas-Peucker with the given tolerance in coordinate units
export function simplifyIndices(xs: ArrayLike<number>, ys: ArrayLike<number>, tolerance: number, forcedIndices: ReadonlySet<number> = new Set()): number[] {
  const count = xs.length;
  if (count <= 2) return Array.from({ length: count }, (unusedValue, index) => index);
  const keep = new Uint8Array(count);
  keep[0] = 1;
  keep[count - 1] = 1;
  for (const forcedIndex of forcedIndices) if (forcedIndex >= 0 && forcedIndex < count) keep[forcedIndex] = 1;
  const toleranceSquared = tolerance * tolerance;
  const stack: Array<[number, number]> = [];
  let segmentStart = 0;
  for (let index = 1; index < count; index += 1) {
    if (keep[index]) {
      stack.push([segmentStart, index]);
      segmentStart = index;
    }
  }
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDistance = -1;
    let maxIndex = -1;
    for (let index = first + 1; index < last; index += 1) {
      const distance = squaredSegmentDistance(xs[index] as number, ys[index] as number, xs[first] as number, ys[first] as number, xs[last] as number, ys[last] as number);
      if (distance > maxDistance) {
        maxDistance = distance;
        maxIndex = index;
      }
    }
    if (maxIndex > 0 && maxDistance > toleranceSquared) {
      keep[maxIndex] = 1;
      stack.push([first, maxIndex], [maxIndex, last]);
    }
  }
  const kept: number[] = [];
  for (let index = 0; index < count; index += 1) if (keep[index]) kept.push(index);
  return kept;
}
