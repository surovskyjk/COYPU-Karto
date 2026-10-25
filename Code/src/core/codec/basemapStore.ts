// Compact storage of the WGS84 basemap asset: delta encoded coordinates in units of 1e-5 degree with a rank per feature
import type { BasemapLayerKey } from "../model/types.ts";

export const storedBasemapVersion = 2;
const coordinateScale = 1e5;

// Name, code, rank and the delta encoded parts of one feature
export type StoredFeature = [string, string, number, number[][]];

export interface StoredLayer {
  key: BasemapLayerKey;
  kind: "polygon" | "line";
  source: string;
  lods: Record<"lod1" | "lod2" | "lod3", StoredFeature[]>;
}

export interface StoredBasemap {
  version: number;
  layers: StoredLayer[];
}

// Delta encode interleaved longitude and latitude values as integers of 1e-5 degree
export function encodeStoredPart(interleaved: readonly number[]): number[] {
  const encoded: number[] = [];
  let previousLon = 0;
  let previousLat = 0;
  for (let index = 0; index < interleaved.length; index += 2) {
    const lon = Math.round((interleaved[index] as number) * coordinateScale);
    const lat = Math.round((interleaved[index + 1] as number) * coordinateScale);
    encoded.push(lon - previousLon, lat - previousLat);
    previousLon = lon;
    previousLat = lat;
  }
  return encoded;
}

// Interleaved longitude and latitude values of a delta encoded part
export function decodeStoredPart(encoded: readonly number[]): number[] {
  const interleaved: number[] = [];
  let lon = 0;
  let lat = 0;
  for (let index = 0; index < encoded.length; index += 2) {
    lon += encoded[index] as number;
    lat += encoded[index + 1] as number;
    interleaved.push(lon / coordinateScale, lat / coordinateScale);
  }
  return interleaved;
}
