// Uniform grid hash of axis aligned boxes for constant time collision queries during label placement

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

// True when two boxes overlap with a positive area
export function boxesOverlap(left: Box, right: Box): boolean {
  return left.x0 < right.x1 && right.x0 < left.x1 && left.y0 < right.y1 && right.y0 < left.y1;
}

// True when the inner box lies completely inside the outer box
export function boxInside(inner: Box, outer: Box): boolean {
  return inner.x0 >= outer.x0 && inner.y0 >= outer.y0 && inner.x1 <= outer.x1 && inner.y1 <= outer.y1;
}

export class CollisionGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Box[]>();
  private boxCount = 0;

  constructor(cellSize = 48) {
    this.cellSize = cellSize;
  }

  // Grid cell index range covered by a box
  private range(box: Box): [number, number, number, number] {
    return [Math.floor(box.x0 / this.cellSize), Math.floor(box.y0 / this.cellSize), Math.floor(box.x1 / this.cellSize), Math.floor(box.y1 / this.cellSize)];
  }

  // Insert a box into every cell it touches
  insert(box: Box): void {
    const [column0, row0, column1, row1] = this.range(box);
    for (let column = column0; column <= column1; column += 1) {
      for (let row = row0; row <= row1; row += 1) {
        const key = `${column},${row}`;
        const cell = this.cells.get(key);
        if (cell) cell.push(box);
        else this.cells.set(key, [box]);
      }
    }
    this.boxCount += 1;
  }

  // True when the box overlaps any stored box
  collides(box: Box): boolean {
    const [column0, row0, column1, row1] = this.range(box);
    for (let column = column0; column <= column1; column += 1) {
      for (let row = row0; row <= row1; row += 1) {
        const cell = this.cells.get(`${column},${row}`);
        if (cell && cell.some((stored) => boxesOverlap(stored, box))) return true;
      }
    }
    return false;
  }

  // Number of distinct stored boxes overlapping the box
  countOverlaps(box: Box): number {
    const [column0, row0, column1, row1] = this.range(box);
    const seen = new Set<Box>();
    for (let column = column0; column <= column1; column += 1) {
      for (let row = row0; row <= row1; row += 1) {
        for (const stored of this.cells.get(`${column},${row}`) ?? []) if (boxesOverlap(stored, box)) seen.add(stored);
      }
    }
    return seen.size;
  }

  get size(): number {
    return this.boxCount;
  }
}
