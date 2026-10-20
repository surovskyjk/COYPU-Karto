// Diacritics insensitive search over line numbers, station names and municipalities with zoom extents
import type { Bbox, CompiledNetwork } from "./model/types.ts";
import { compareNatural, foldText } from "./text.ts";

export type SearchKind = "line" | "station" | "municipality";

export interface SearchEntry {
  kind: SearchKind;
  id: string;
  label: string;
  detail: string;
  folded: string;
  bbox: Bbox;
}

// Bounding box around a point with a margin in metres
function pointBox(x: number, y: number, margin: number): Bbox {
  return { minX: x - margin, minY: y - margin, maxX: x + margin, maxY: y + margin };
}

// Union of two boxes
function unionBox(left: Bbox, right: Bbox): Bbox {
  return { minX: Math.min(left.minX, right.minX), minY: Math.min(left.minY, right.minY), maxX: Math.max(left.maxX, right.maxX), maxY: Math.max(left.maxY, right.maxY) };
}

// Build the search index of a compiled network
export function buildSearchIndex(network: CompiledNetwork): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const lineBoxes = new Map<string, Bbox>();
  for (const line of network.lines) {
    const geometry = line.geometry.lod2;
    if (geometry.xs.length === 0) continue;
    let box = pointBox(geometry.xs[0] as number, geometry.ys[0] as number, 0);
    geometry.xs.forEach((x, index) => { box = unionBox(box, pointBox(x, geometry.ys[index] as number, 0)); });
    const key = line.lineNumber || line.lineId;
    lineBoxes.set(key, lineBoxes.has(key) ? unionBox(lineBoxes.get(key) as Bbox, box) : box);
  }
  for (const [key, box] of lineBoxes) {
    const names = network.lines.filter((line) => (line.lineNumber || line.lineId) === key).map((line) => line.lineName);
    entries.push({ kind: "line", id: key, label: key, detail: names.join(" · "), folded: `${foldText(key)} ${foldText(key.replace(/^0+/, ""))} ${foldText(names.join(" "))}`, bbox: box });
  }
  const municipalities = new Map<string, Bbox>();
  for (const station of network.stations) {
    entries.push({ kind: "station", id: station.stationId, label: station.name, detail: station.municipalityName, folded: foldText(station.name), bbox: pointBox(station.x, station.y, 2500) });
    if (station.municipalityName) {
      const box = pointBox(station.x, station.y, 3000);
      municipalities.set(station.municipalityName, municipalities.has(station.municipalityName) ? unionBox(municipalities.get(station.municipalityName) as Bbox, box) : box);
    }
  }
  for (const [name, box] of municipalities) entries.push({ kind: "municipality", id: name, label: name, detail: "", folded: foldText(name), bbox: box });
  return entries;
}

const kindOrder: Record<SearchKind, number> = { line: 0, station: 1, municipality: 2 };

// Matching entries ranked by exact match, prefix, word prefix and substring
export function searchEntries(index: readonly SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const folded = foldText(query);
  if (!folded) return [];
  const scored: Array<{ entry: SearchEntry; score: number }> = [];
  for (const entry of index) {
    const label = foldText(entry.label);
    let score = -1;
    if (label === folded || (entry.kind === "line" && label.replace(/^0+/, "") === folded.replace(/^0+/, ""))) score = 0;
    else if (label.startsWith(folded)) score = 1;
    else if (entry.folded.split(" ").some((word) => word.startsWith(folded))) score = 2;
    else if (entry.folded.includes(folded)) score = 3;
    if (score >= 0) scored.push({ entry, score });
  }
  scored.sort((left, right) => left.score - right.score || kindOrder[left.entry.kind] - kindOrder[right.entry.kind] || compareNatural(left.entry.label, right.entry.label));
  return scored.slice(0, limit).map((item) => item.entry);
}
