// Display coordinate systems and the WGS84 projector, with sampled convergence and scale factor grids
import proj4 from "proj4";
import type { Bbox, CrsGrid, CrsInfo } from "../core/model/types.ts";

export interface CrsDefinition {
  code: string;
  name: string;
  proj4Text: string;
}

// Helmert parameters matching pyproj within millimetres for S-JTSK, so COYPU and Karto coordinates agree
const sJtskTowgs84 = "572.213,85.334,461.94,4.9732,1.529,5.2484,3.5378";

export const crsDefinitions: readonly CrsDefinition[] = [
  {
    code: "EPSG:5514",
    name: "S-JTSK / Krovak East North",
    proj4Text: `+proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813972222222 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=${sJtskTowgs84} +units=m +no_defs`,
  },
  {
    code: "EPSG:25833",
    name: "ETRS89 / UTM zone 33N",
    proj4Text: "+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs",
  },
  {
    code: "EPSG:3035",
    name: "ETRS89-extended / LAEA Europe",
    proj4Text: "+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs",
  },
  {
    code: "EPSG:3857",
    name: "WGS 84 / Pseudo-Mercator",
    proj4Text: "+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs",
  },
];

export const defaultCrsCode = "EPSG:5514";

export interface Projector {
  definition: CrsDefinition;
  forward: (lon: number, lat: number) => [number, number];
  inverse: (x: number, y: number) => [number, number];
}

// Look up a supported CRS definition, falling back to S-JTSK for unknown codes
export function findCrsDefinition(code: string): CrsDefinition {
  return crsDefinitions.find((definition) => definition.code === code) ?? (crsDefinitions[0] as CrsDefinition);
}

// Create a projector from WGS84 longitude and latitude into the display CRS
export function createProjector(code: string): Projector {
  const definition = findCrsDefinition(code);
  const converter = proj4("EPSG:4326", definition.proj4Text);
  return {
    definition,
    forward: (lon, lat) => {
      const projected = converter.forward([lon, lat]);
      return [projected[0] as number, projected[1] as number];
    },
    inverse: (x, y) => {
      const geographic = converter.inverse([x, y]);
      return [geographic[0] as number, geographic[1] as number];
    },
  };
}

const earthRadiusM = 6371008.8;
const degToRad = Math.PI / 180;

// Grid north to true north angle and the point scale factor at one projected point
export function localCartography(projector: Projector, x: number, y: number): { convergenceDeg: number; scaleFactor: number } {
  const [lon, lat] = projector.inverse(x, y);
  const deltaLat = 0.01;
  const [northX, northY] = projector.forward(lon, lat + deltaLat);
  const convergenceDeg = Math.atan2(northX - x, northY - y) / degToRad;
  const groundM = deltaLat * degToRad * earthRadiusM;
  const gridM = Math.hypot(northX - x, northY - y);
  return { convergenceDeg, scaleFactor: gridM / groundM };
}

// Sample convergence and scale factor on a regular grid so the browser needs no projection library
export function buildCrsInfo(projector: Projector, bbox: Bbox, columns = 9, rows = 7): CrsInfo {
  const stepX = Math.max((bbox.maxX - bbox.minX) / (columns - 1), 1);
  const stepY = Math.max((bbox.maxY - bbox.minY) / (rows - 1), 1);
  const convergenceDeg: number[] = [];
  const scaleFactor: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const sample = localCartography(projector, bbox.minX + column * stepX, bbox.minY + row * stepY);
      convergenceDeg.push(Math.round(sample.convergenceDeg * 1e4) / 1e4);
      scaleFactor.push(Math.round(sample.scaleFactor * 1e6) / 1e6);
    }
  }
  const grid: CrsGrid = { minX: Math.round(bbox.minX), minY: Math.round(bbox.minY), stepX: Math.round(stepX), stepY: Math.round(stepY), columns, rows, convergenceDeg, scaleFactor };
  return { code: projector.definition.code, name: projector.definition.name, grid };
}
