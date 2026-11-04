// Generates deterministic synthetic .coypu files with Karto datasets for development, tests and performance runs
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";

interface Town {
  name: string;
  lat: number;
  lon: number;
  population: number;
}

interface LineSpec {
  lineNumber: string;
  category: "national" | "regional";
  // Category code COYPU writes when it differs from the national or regional speed model, with the name of a user-defined one
  coypuCategory?: string;
  coypuCategoryLabel?: string;
  towns: string[];
}

const towns: Town[] = [
  { name: "Praha hl. n.", lat: 50.0833, lon: 14.4353, population: 1384000 },
  { name: "Kolín", lat: 50.0254, lon: 15.2093, population: 32000 },
  { name: "Pardubice hl. n.", lat: 50.0321, lon: 15.7571, population: 92000 },
  { name: "Česká Třebová", lat: 49.9022, lon: 16.4473, population: 15000 },
  { name: "Olomouc hl. n.", lat: 49.5929, lon: 17.2783, population: 102000 },
  { name: "Přerov", lat: 49.4483, lon: 17.4522, population: 41000 },
  { name: "Ostrava hl. n.", lat: 49.8506, lon: 18.2704, population: 284000 },
  { name: "Brno hl. n.", lat: 49.1903, lon: 16.6128, population: 400000 },
  { name: "Břeclav", lat: 48.7534, lon: 16.8941, population: 25000 },
  { name: "Havlíčkův Brod", lat: 49.6109, lon: 15.5862, population: 23000 },
  { name: "Jihlava", lat: 49.4003, lon: 15.5900, population: 54000 },
  { name: "Tábor", lat: 49.4164, lon: 14.6690, population: 34000 },
  { name: "České Budějovice", lat: 48.9735, lon: 14.4881, population: 97000 },
  { name: "Plzeň hl. n.", lat: 49.7431, lon: 13.3884, population: 185000 },
  { name: "Cheb", lat: 50.0773, lon: 12.3802, population: 32000 },
  { name: "Karlovy Vary", lat: 50.2365, lon: 12.8694, population: 46000 },
  { name: "Chomutov", lat: 50.4621, lon: 13.4103, population: 47000 },
  { name: "Ústí nad Labem hl. n.", lat: 50.6594, lon: 14.0450, population: 91000 },
  { name: "Děčín hl. n.", lat: 50.7745, lon: 14.1962, population: 47000 },
  { name: "Liberec", lat: 50.7621, lon: 15.0474, population: 106000 },
  { name: "Hradec Králové hl. n.", lat: 50.2133, lon: 15.8135, population: 93000 },
  { name: "Otrokovice", lat: 49.2091, lon: 17.5313, population: 17000 },
  { name: "Beroun", lat: 49.9566, lon: 14.0786, population: 20000 },
  { name: "Benešov u Prahy", lat: 49.7799, lon: 14.6899, population: 17000 },
  { name: "Turnov", lat: 50.5866, lon: 15.1545, population: 14000 },
  { name: "Jaroměř", lat: 50.3548, lon: 15.9132, population: 12000 },
  { name: "Trutnov hl. n.", lat: 50.5631, lon: 15.9150, population: 30000 },
  { name: "Znojmo", lat: 48.8512, lon: 16.0569, population: 33000 },
  { name: "Veselí nad Lužnicí", lat: 49.1834, lon: 14.6981, population: 6500 },
  { name: "Písek", lat: 49.3000, lon: 14.1544, population: 30000 },
  { name: "Strakonice", lat: 49.2585, lon: 13.9038, population: 22000 },
  { name: "Opava východ", lat: 49.9412, lon: 17.9105, population: 55000 },
];

const lineSpecs: LineSpec[] = [
  { lineNumber: "010", category: "national", coypuCategory: "tent", towns: ["Kolín", "Pardubice hl. n.", "Česká Třebová"] },
  { lineNumber: "011", category: "national", towns: ["Praha hl. n.", "Kolín"] },
  { lineNumber: "170", category: "national", coypuCategory: "tent", towns: ["Praha hl. n.", "Beroun", "Plzeň hl. n.", "Cheb"] },
  { lineNumber: "220", category: "national", towns: ["Praha hl. n.", "Benešov u Prahy", "Tábor", "Veselí nad Lužnicí", "České Budějovice"] },
  { lineNumber: "250", category: "national", coypuCategory: "tent", towns: ["Havlíčkův Brod", "Brno hl. n.", "Břeclav"] },
  { lineNumber: "260", category: "national", towns: ["Česká Třebová", "Brno hl. n."] },
  { lineNumber: "270", category: "national", towns: ["Česká Třebová", "Olomouc hl. n.", "Přerov", "Ostrava hl. n."] },
  { lineNumber: "300", category: "national", towns: ["Brno hl. n.", "Přerov"] },
  { lineNumber: "330", category: "national", towns: ["Přerov", "Otrokovice", "Břeclav"] },
  { lineNumber: "090", category: "national", towns: ["Praha hl. n.", "Ústí nad Labem hl. n.", "Děčín hl. n."] },
  { lineNumber: "140", category: "national", towns: ["Chomutov", "Karlovy Vary", "Cheb"] },
  { lineNumber: "030", category: "regional", towns: ["Pardubice hl. n.", "Hradec Králové hl. n.", "Jaroměř", "Turnov", "Liberec"] },
  { lineNumber: "032", category: "regional", towns: ["Jaroměř", "Trutnov hl. n."] },
  { lineNumber: "225", category: "regional", towns: ["Havlíčkův Brod", "Jihlava", "Veselí nad Lužnicí"] },
  { lineNumber: "238", category: "regional", towns: ["Pardubice hl. n.", "Havlíčkův Brod"] },
  { lineNumber: "241", category: "regional", towns: ["Jihlava", "Znojmo"] },
  { lineNumber: "200", category: "regional", towns: ["Písek", "Strakonice"] },
  { lineNumber: "201", category: "regional", towns: ["Tábor", "Písek"] },
  { lineNumber: "321", category: "regional", coypuCategory: "custom", coypuCategoryLabel: "Příměstská", towns: ["Ostrava hl. n.", "Opava východ"] },
];

interface VehicleModel {
  vehicleName: string;
  maxSpeedKmh: number;
  accelMs2: number;
  brakeMs2: number;
}

const vehicles: VehicleModel[] = [
  { vehicleName: "DMU BR 650 (CD 840)", maxSpeedKmh: 120, accelMs2: 0.7, brakeMs2: 0.6 },
  { vehicleName: "Generic BEMU", maxSpeedKmh: 160, accelMs2: 0.9, brakeMs2: 0.7 },
  { vehicleName: "Expres (230 km/h)", maxSpeedKmh: 230, accelMs2: 0.5, brakeMs2: 0.6 },
];

const tiers = ["150", "TTP"];
const samplingM = 10;
const earthRadiusM = 6371008.8;

// Deterministic pseudo random generator seeded per line
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Planar approximation of a WGS84 point in metres around a reference latitude
function toMetres(lat: number, lon: number): [number, number] {
  const cosLat = Math.cos((49.8 * Math.PI) / 180);
  return [(lon * Math.PI / 180) * earthRadiusM * cosLat, (lat * Math.PI / 180) * earthRadiusM];
}

// Inverse of toMetres
function toDegrees(x: number, y: number): [number, number] {
  const cosLat = Math.cos((49.8 * Math.PI) / 180);
  return [(y / earthRadiusM) * 180 / Math.PI, (x / (earthRadiusM * cosLat)) * 180 / Math.PI];
}

// Gently meandering centreline through the given towns sampled every 10 m
function buildCenterline(path: Town[], random: () => number): { lat: number[]; lon: number[]; km: number[]; townKm: number[] } {
  const lat: number[] = [];
  const lon: number[] = [];
  const km: number[] = [];
  const townKm: number[] = [0];
  let walkedM = 0;
  for (let index = 1; index < path.length; index += 1) {
    const [ax, ay] = toMetres((path[index - 1] as Town).lat, (path[index - 1] as Town).lon);
    const [bx, by] = toMetres((path[index] as Town).lat, (path[index] as Town).lon);
    const length = Math.hypot(bx - ax, by - ay);
    const normalX = -(by - ay) / length;
    const normalY = (bx - ax) / length;
    const amplitude = length * (0.03 + random() * 0.05);
    const waves = 1 + Math.floor(random() * 3);
    const phase = random() * Math.PI;
    const steps = Math.max(2, Math.round(length / samplingM));
    let previousX = ax;
    let previousY = ay;
    for (let step = index === 1 ? 0 : 1; step <= steps; step += 1) {
      const t = step / steps;
      const offset = Math.sin(t * Math.PI) * Math.sin(t * Math.PI * waves + phase) * amplitude;
      const x = ax + (bx - ax) * t + normalX * offset;
      const y = ay + (by - ay) * t + normalY * offset;
      walkedM += Math.hypot(x - previousX, y - previousY);
      previousX = x;
      previousY = y;
      const [pointLat, pointLon] = toDegrees(x, y);
      lat.push(Math.round(pointLat * 1e7) / 1e7);
      lon.push(Math.round(pointLon * 1e7) / 1e7);
      km.push(Math.round(walkedM) / 1000);
    }
    townKm.push(Math.round(walkedM) / 1000);
  }
  return { lat, lon, km, townKm };
}

// Running time of a leg from a trapezoidal speed profile, in seconds with one decimal
function legRunSeconds(lengthKm: number, vehicle: VehicleModel, tierFactor: number): number {
  const vMax = (vehicle.maxSpeedKmh * tierFactor) / 3.6;
  const distance = lengthKm * 1000;
  const accelDistance = (vMax * vMax) / (2 * vehicle.accelMs2);
  const brakeDistance = (vMax * vMax) / (2 * vehicle.brakeMs2);
  let seconds: number;
  if (accelDistance + brakeDistance >= distance) {
    const peak = Math.sqrt((2 * distance * vehicle.accelMs2 * vehicle.brakeMs2) / (vehicle.accelMs2 + vehicle.brakeMs2));
    seconds = peak / vehicle.accelMs2 + peak / vehicle.brakeMs2;
  } else {
    seconds = vMax / vehicle.accelMs2 + vMax / vehicle.brakeMs2 + (distance - accelDistance - brakeDistance) / vMax;
  }
  return Math.round(seconds * 1.08 * 10) / 10;
}

// COYPU like scheduled split: margin on running time, total rounded once to 0.5 min, legs in proportion
function scheduleLegs(rawLegs: number[], dwells: number[]): { legs: number[]; total: number } {
  const running = rawLegs.reduce((sum, value) => sum + value, 0);
  const dwell = dwells.reduce((sum, value) => sum + value, 0);
  const total = Math.floor((running * 1.05 + dwell) / 30 + 0.5) * 30;
  const available = total - dwell;
  const legs = rawLegs.map((value) => Math.round((available * value) / running * 10) / 10);
  return { legs, total };
}

interface SyntheticStop {
  stopId: string;
  stopName: string;
  km: number;
  lat: number;
  lon: number;
  population: number;
  municipalityName: string;
  isTown: boolean;
}

// Stops of a line: towns at their chainage plus halts every few kilometres between them
function buildStops(path: Town[], centerline: ReturnType<typeof buildCenterline>, lineNumber: string, random: () => number): SyntheticStop[] {
  const stops: SyntheticStop[] = [];
  const pointAt = (km: number): [number, number] => {
    let index = centerline.km.findIndex((value) => value >= km);
    if (index < 0) index = centerline.km.length - 1;
    return [centerline.lat[index] as number, centerline.lon[index] as number];
  };
  for (let townIndex = 0; townIndex < path.length; townIndex += 1) {
    const town = path[townIndex] as Town;
    const townKm = centerline.townKm[townIndex] as number;
    stops.push({ stopId: "", stopName: town.name, km: townKm, lat: town.lat, lon: town.lon, population: town.population, municipalityName: town.name.replace(/ hl\. n\.$| východ$| u Prahy$/, ""), isTown: true });
    if (townIndex === path.length - 1) break;
    const nextKm = centerline.townKm[townIndex + 1] as number;
    let km = townKm + 3 + random() * 4;
    let haltNumber = 1;
    while (km < nextKm - 2.5) {
      const [lat, lon] = pointAt(km);
      const population = Math.round(150 + random() * random() * 9000);
      const name = `Zastávka ${lineNumber}-${townIndex + 1}${String.fromCharCode(96 + haltNumber)}`;
      stops.push({ stopId: "", stopName: name, km: Math.round(km * 1000) / 1000, lat, lon, population, municipalityName: name.replace("Zastávka", "Obec"), isTown: false });
      km += 3 + random() * 5;
      haltNumber += 1;
    }
  }
  stops.forEach((stop, index) => { stop.stopId = `s${String(index + 1).padStart(3, "0")}`; });
  return stops;
}

// Complete Karto dataset of one synthetic line
function buildDataset(spec: LineSpec, seed: number): Record<string, unknown> {
  const random = createRandom(seed);
  const path = spec.towns.map((name) => towns.find((town) => town.name === name) as Town);
  const centerline = buildCenterline(path, random);
  const stops = buildStops(path, centerline, spec.lineNumber, random);
  const lastIndex = stops.length - 1;
  const flags = stops.map((stop, index) => {
    const isEndpoint = index === 0 || index === lastIndex;
    return { os: true, sp: isEndpoint || stop.population >= 2000, ex: isEndpoint || (stop.isTown && stop.population >= 40000) };
  });
  const patternStops = (patternKey: "Os" | "Sp" | "Ex") => stops.filter((unusedStop, index) => {
    const flag = flags[index] as { os: boolean; sp: boolean; ex: boolean };
    return patternKey === "Os" ? flag.os : patternKey === "Sp" ? flag.sp : flag.ex;
  });
  const scenarios: Record<string, unknown>[] = [];
  for (const tier of tiers) {
    vehicles.forEach((vehicle, vehicleIndex) => {
      for (const patternKey of ["Os", "Sp", "Ex"] as const) {
        for (const direction of ["forward", "reverse"] as const) {
          const ordered = direction === "forward" ? patternStops(patternKey) : [...patternStops(patternKey)].reverse();
          const tierFactor = tier === "TTP" ? 0.8 : spec.category === "regional" ? 0.75 : 1;
          const rawLegs: number[] = [];
          const dwells: number[] = [];
          for (let index = 1; index < ordered.length; index += 1) {
            const lengthKm = Math.abs((ordered[index] as SyntheticStop).km - (ordered[index - 1] as SyntheticStop).km);
            rawLegs.push(legRunSeconds(lengthKm, vehicle, tierFactor));
            if (index < ordered.length - 1) dwells.push(30);
          }
          const scheduled = scheduleLegs(rawLegs, dwells);
          const sections = rawLegs.map((rawRunS, index) => {
            const fromStop = ordered[index] as SyntheticStop;
            const toStop = ordered[index + 1] as SyntheticStop;
            return { fromStopId: fromStop.stopId, toStopId: toStop.stopId, fromStationingKm: fromStop.km, toStationingKm: toStop.km, lengthKm: Math.round(Math.abs(toStop.km - fromStop.km) * 1e5) / 1e5, rawRunS, scheduledRunS: scheduled.legs[index], dwellAtToS: 30 };
          });
          const running = rawLegs.reduce((sum, value) => sum + value, 0);
          const dwellTotal = dwells.reduce((sum, value) => sum + value, 0);
          const isTooFast = vehicle.vehicleName.startsWith("Expres") && spec.category === "regional" && tier === "150";
          scenarios.push({
            scenarioId: `${tier}|v${vehicleIndex}|${patternKey}|${direction}`, profileKey: tier, vehicleIndex, vehicleName: vehicle.vehicleName, patternKey, direction,
            isReversed: direction === "reverse", directionLabel: `${(ordered[0] as SyntheticStop).stopName} → ${(ordered[ordered.length - 1] as SyntheticStop).stopName}`,
            originStopId: (ordered[0] as SyntheticStop).stopId, destinationStopId: (ordered[ordered.length - 1] as SyntheticStop).stopId,
            status: isTooFast ? "notCertified" : "ok",
            rawTotalRunS: Math.round((running + dwellTotal) * 10) / 10, rawOriginDestS: Math.round((running + dwellTotal) * 10) / 10, rawRunningS: Math.round(running * 10) / 10, dwellTotalS: dwellTotal,
            scheduledOriginDestS: scheduled.total, isLegRoundingRelaxed: false, sections: isTooFast ? [] : sections,
          });
        }
      }
    });
  }
  const lengthKm = centerline.km[centerline.km.length - 1] as number;
  return {
    schemaVersion: 1,
    generatedAt: "2026-10-01T12:00:00",
    application: { name: "COYPU", version: "synthetic" },
    units: { chainage: "km", length: "m", time: "s", speed: "km/h" },
    line: { lineNumber: spec.lineNumber, lineName: `${(path[0] as Town).name} – ${(path[path.length - 1] as Town).name}`, lineCategory: spec.coypuCategory ?? spec.category, ...(spec.coypuCategoryLabel ? { lineCategoryLabel: spec.coypuCategoryLabel } : {}), projectTitle: "synthetic", lengthKm, chainageStartKm: 0, chainageEndKm: lengthKm, isOptimizedAlignment: false },
    crs: { source: "EPSG:5514", sourceAxisOrder: "easting,northing", sourceName: "S-JTSK / Bpv", geographic: "EPSG:4326" },
    centerline: { sampleSpacingM: samplingM, stationingKm: centerline.km, lat: centerline.lat, lon: centerline.lon, easting: [], northing: [] },
    chainageMap: null,
    keyPoints: [],
    stops: stops.map((stop, index) => ({
      stopId: stop.stopId, stopName: stop.stopName, stationingKm: stop.km, activeStationingKm: stop.km, dwellTimeS: 30, municipalityName: stop.municipalityName, population: stop.population,
      stopInOs: true, stopInSp: (flags[index] as { sp: boolean }).sp, stopInEx: (flags[index] as { ex: boolean }).ex, stopInSpIsManual: false, stopInExIsManual: false, lat: stop.lat, lon: stop.lon, easting: null, northing: null,
    })),
    stopPatterns: { Os: { stopIds: patternStops("Os").map((stop) => stop.stopId) }, Sp: { stopIds: patternStops("Sp").map((stop) => stop.stopId) }, Ex: { stopIds: patternStops("Ex").map((stop) => stop.stopId) } },
    speedProfiles: {},
    vehicles: vehicles.map((vehicle, vehicleIndex) => ({ vehicleIndex, vehicleName: vehicle.vehicleName, trainMaxSpeedKmh: vehicle.maxSpeedKmh, massTonnes: null, lengthM: null, directionLabels: { forward: "", reverse: "" } })),
    travelTimes: {
      status: "ok", evaluatedAt: "2026-10-01T12:00:00",
      scheduleSettings: { recoveryMargins: { Os: { percent: 5, minutesPer100Km: 0, fixedMinutes: 0 }, Sp: { percent: 5, minutesPer100Km: 0, fixedMinutes: 0 }, Ex: { percent: 5, minutesPer100Km: 0, fixedMinutes: 0 } }, roundingStepMin: 0.5, roundingMode: "nearest" },
      designContext: null, scenarios,
    },
  };
}

// Write all synthetic lines, optionally repeated with shifted copies for performance runs
export function writeSyntheticNetwork(outputFolder: string, copies = 1): string[] {
  mkdirSync(outputFolder, { recursive: true });
  const written: string[] = [];
  for (let copy = 0; copy < copies; copy += 1) {
    lineSpecs.forEach((spec, index) => {
      const dataset = buildDataset(copy === 0 ? spec : { ...spec, lineNumber: `${spec.lineNumber}.${copy}` }, 1000 + index * 17 + copy * 7919);
      const archive = zipSync({
        "project.json": strToU8(JSON.stringify({ formatVersion: 2, application: { name: "COYPU", version: "synthetic" }, kartoDataset: { entryName: "karto/dataset.json", schemaVersion: 1 } })),
        "karto/dataset.json": strToU8(JSON.stringify(dataset)),
      }, { level: 6, mtime: new Date("2026-10-01T12:00:00Z") });
      const filePath = join(outputFolder, `synthetic${copy > 0 ? `Copy${copy}` : ""}${spec.lineNumber}.coypu`);
      writeFileSync(filePath, archive);
      written.push(filePath);
    });
  }
  return written;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outputFolder = resolve(process.cwd(), process.argv[2] ?? "tests/fixtures/synthetic");
  const copies = Number(process.argv[3] ?? "1");
  const written = writeSyntheticNetwork(outputFolder, copies);
  console.log(`written ${written.length} synthetic lines into ${outputFolder}`);
}
