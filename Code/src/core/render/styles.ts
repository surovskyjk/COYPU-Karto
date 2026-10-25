// Flat cartographic design tokens: paper map palette, track colour modes, symbol sizes and typography
import type { BasemapLayerKey, LineCategory, VehicleClass } from "../model/types.ts";

export type ColorMode = "classic" | "category" | "vehicle" | "efficiency" | "electrification";
export const colorModes: readonly ColorMode[] = ["classic", "category", "vehicle", "efficiency", "electrification"];

export type ViewMode = "travelTimes" | "network";
export const viewModes: readonly ViewMode[] = ["travelTimes", "network"];

export const palette = {
  paper: "#FBFAF6",
  outside: "#ECEAE4",
  ink: "#1B2330",
  inkSoft: "#59626E",
  halo: "#FBFAF6",
  stateBorder: "#3E4753",
  regionBorder: "#9AA1A9",
  districtBorder: "#B8BDC3",
  municipalityBorder: "#D3D5D8",
  river: "#7FA6C8",
  highway: "#C9944E",
  trackBlue: "#0B57A4",
  noData: "#A7ADB4",
  markerFill: "#FFFFFF",
  passHalt: "#8D949C",
  highlight: "#E4A21B",
} as const;

export const categoryColors: Record<LineCategory, string> = {
  national: "#0A2C57",
  regional: "#3C82C4",
  unspecified: "#7A8CA0",
};

// Electrified lines blue, non-electrified ochre, a colourblind safe pair
export const electrificationColors = { electrified: "#1F5FA8", nonElectrified: "#B8742A" } as const;

// Palette of the network view modelled on the national network timetable map
export const networkPalette = {
  page: "#FFFFFF",
  track: "#2A76C0",
  borderBand: "#D3DAE2",
  borderLine: "#9AA6B2",
  regionLine: "#DCE1E7",
  river: "#B9D2E8",
  highway: "#E2C9A6",
  stationText: "#15315A",
  stationStroke: "#1C4F86",
  minorText: "#4C6283",
  lineNumber: "#E8730C",
  insetTitle: "#E8730C",
} as const;

// Network view stroke width of main and secondary lines per level of detail
export function networkTrackWidth(isMain: boolean, lod: number): number {
  const lodFactor = lod === 1 ? 0.9 : lod === 2 ? 1 : 1.15;
  return (isMain ? 3.1 : 1.7) * lodFactor;
}

export const vehicleColors: Record<VehicleClass, string> = {
  RS1: "#009E73",
  BEMU: "#0072B2",
  Expres: "#D55E00",
  other: "#7A7A7A",
};

// Colour of a vehicle selection, grey for vehicles chosen by name
export function vehicleColorOf(vehicle: string): string {
  return vehicleColors[vehicle as VehicleClass] ?? vehicleColors.other;
}

// Commercial speed classes in km/h with their flat colours, slow pale to fast dark
export const speedClasses: ReadonlyArray<{ upToKmh: number; color: string }> = [
  { upToKmh: 50, color: "#EED5A4" },
  { upToKmh: 70, color: "#E0A35E" },
  { upToKmh: 90, color: "#C46A3F" },
  { upToKmh: 120, color: "#8F3C47" },
  { upToKmh: Infinity, color: "#4A2050" },
];

// Colour of a commercial speed, the no data colour when unknown
export function speedColor(speedKmh: number | null): string {
  if (speedKmh === null) return palette.noData;
  return (speedClasses.find((speedClass) => speedKmh < speedClass.upToKmh) ?? speedClasses[speedClasses.length - 1])?.color ?? palette.noData;
}

// Track stroke widths in screen pixels per category and level of detail
export function trackWidth(category: LineCategory, lod: number, colorMode: ColorMode): number {
  const lodFactor = lod === 1 ? 0.85 : lod === 2 ? 1 : 1.15;
  if (colorMode === "category") return (category === "national" ? 3.2 : 1.9) * lodFactor;
  return (category === "national" ? 2.6 : 2.0) * lodFactor;
}

export type MarkerKind = "hub3" | "hub2" | "sp" | "os" | "pass";

export const markerRadius: Record<MarkerKind, number> = { hub3: 5.6, hub2: 4.6, sp: 3.4, os: 2.5, pass: 1.7 };
export const markerStroke: Record<MarkerKind, number> = { hub3: 1.9, hub2: 1.7, sp: 1.4, os: 1.2, pass: 0.9 };

// Ring colour of a station marker, network blue in the network view and ink graded by importance otherwise
export function markerStrokeColor(kind: MarkerKind, viewMode: ViewMode = "travelTimes"): string {
  if (viewMode === "network") return kind === "os" || kind === "pass" ? networkPalette.minorText : networkPalette.stationStroke;
  return kind === "pass" ? palette.passHalt : kind === "os" ? palette.inkSoft : palette.ink;
}

// Electrified lines carry a second stroke this much wider than the track, dashed into perpendicular ticks
export const tickExtraWidth = 5;
export const tickDash = [1.2, 5] as const;

export interface LayerStroke {
  color: string;
  width: number;
  dash: readonly number[];
}

export type BasemapLineKey = "municipalities" | "districts" | "regions" | "rivers" | "highways" | "border";

// Stroke order of the basemap: finest boundaries first, the state border last on top
export const basemapStrokeOrder: readonly BasemapLineKey[] = ["municipalities", "districts", "regions", "rivers", "highways", "border"];

// Version of the saved layer visibility, raised when layers are added so outdated saved choices fall back to the defaults
export const layersVersion = 2;

// Visibility of every basemap layer when a saved setting does not mention it
export const defaultLayerVisibility: Record<BasemapLayerKey, boolean> = { border: true, regions: true, districts: true, municipalities: true, rivers: true, highways: true };

export interface BasemapStyle {
  outside: string;
  inside: string;
  borderBand: LayerStroke | null;
  layers: Record<BasemapLineKey, LayerStroke>;
}

// Basemap symbology shared by the canvas and the SVG painter: paper map for travel times, plain white for the network view
export function basemapStyleOf(viewMode: ViewMode): BasemapStyle {
  if (viewMode === "network") {
    return {
      outside: networkPalette.page,
      inside: networkPalette.page,
      borderBand: { color: networkPalette.borderBand, width: 5, dash: [] },
      layers: {
        municipalities: { color: "#EDF0F3", width: 0.4, dash: [] },
        districts: { color: "#E3E7EC", width: 0.55, dash: [] },
        regions: { color: networkPalette.regionLine, width: 0.7, dash: [] },
        rivers: { color: networkPalette.river, width: 0.9, dash: [] },
        highways: { color: networkPalette.highway, width: 1, dash: [] },
        border: { color: networkPalette.borderLine, width: 0.9, dash: [] },
      },
    };
  }
  return {
    outside: palette.outside,
    inside: palette.paper,
    borderBand: null,
    layers: {
      municipalities: { color: palette.municipalityBorder, width: 0.4, dash: [] },
      districts: { color: palette.districtBorder, width: 0.6, dash: [] },
      regions: { color: palette.regionBorder, width: 0.8, dash: [4, 2.5] },
      rivers: { color: palette.river, width: 1.1, dash: [] },
      highways: { color: palette.highway, width: 1.4, dash: [] },
      border: { color: palette.stateBorder, width: 1.3, dash: [] },
    },
  };
}

const basemapLodFactor: Record<number, number> = { 1: 0.85, 2: 1, 3: 1.15 };
const riverRankFactor: Record<number, number> = { 1: 1, 2: 0.75, 3: 0.55 };

// Stroke of one basemap line layer at a level of detail, rivers thinner the lower their rank
export function basemapStroke(style: BasemapStyle, key: BasemapLineKey, lod: number, rank = 1): LayerStroke {
  const base = style.layers[key];
  const lodFactor = key === "rivers" || key === "highways" ? basemapLodFactor[lod] ?? 1 : 1;
  const rankFactor = key === "rivers" ? riverRankFactor[rank] ?? riverRankFactor[3] as number : 1;
  return { ...base, width: Math.round(base.width * lodFactor * rankFactor * 100) / 100 };
}

export type TextStyleKey = "nameHub3" | "nameHub2" | "nameSp" | "nameOs" | "namePass" | "time" | "timeLarge" | "lineNumber" | "netHub3" | "netHub2" | "netStation" | "netMinor";

export interface TextStyle {
  fontSize: number;
  fontWeight: number;
  fill: string;
  haloWidth: number;
  condensed: boolean;
}

export const textStyles: Record<TextStyleKey, TextStyle> = {
  nameHub3: { fontSize: 15, fontWeight: 600, fill: palette.ink, haloWidth: 3.2, condensed: false },
  nameHub2: { fontSize: 13, fontWeight: 600, fill: palette.ink, haloWidth: 3, condensed: false },
  nameSp: { fontSize: 11.5, fontWeight: 400, fill: palette.ink, haloWidth: 2.6, condensed: false },
  nameOs: { fontSize: 10.5, fontWeight: 400, fill: palette.inkSoft, haloWidth: 2.4, condensed: false },
  namePass: { fontSize: 9.5, fontWeight: 400, fill: palette.passHalt, haloWidth: 2.2, condensed: false },
  time: { fontSize: 11.5, fontWeight: 600, fill: palette.ink, haloWidth: 2.8, condensed: true },
  timeLarge: { fontSize: 12.5, fontWeight: 600, fill: palette.ink, haloWidth: 3, condensed: true },
  lineNumber: { fontSize: 10, fontWeight: 700, fill: networkPalette.lineNumber, haloWidth: 2.6, condensed: true },
  netHub3: { fontSize: 14.5, fontWeight: 700, fill: networkPalette.stationText, haloWidth: 3.2, condensed: false },
  netHub2: { fontSize: 12, fontWeight: 600, fill: networkPalette.stationText, haloWidth: 2.8, condensed: false },
  netStation: { fontSize: 10.5, fontWeight: 400, fill: networkPalette.stationText, haloWidth: 2.4, condensed: false },
  netMinor: { fontSize: 9.5, fontWeight: 400, fill: networkPalette.minorText, haloWidth: 2.2, condensed: false },
};

export const fontFamily = "Bahnschrift, 'Karto DIN Fallback', 'DIN 1451', 'Arial Narrow', sans-serif";
export const numericFeatures = "'tnum' 1, 'lnum' 1";

// CSS declarations of a text style, shared by measurement and painting so both agree
export function textStyleCss(styleKey: TextStyleKey, scale = 1): string {
  const style = textStyles[styleKey];
  const stretch = style.condensed ? "font-stretch:87.5%;" : "";
  return `font-family:${fontFamily};font-size:${(style.fontSize * scale).toFixed(2)}px;font-weight:${style.fontWeight};${stretch}font-feature-settings:${numericFeatures};font-variant-numeric:tabular-nums lining-nums;`;
}

// Text style of a station name for a marker kind in the travel time or the network view, where only regional capitals use netHub3
export function nameStyleOf(kind: MarkerKind, viewMode: ViewMode = "travelTimes"): TextStyleKey {
  if (viewMode === "network") return kind === "hub3" || kind === "hub2" ? "netHub2" : kind === "sp" ? "netStation" : "netMinor";
  switch (kind) {
    case "hub3": return "nameHub3";
    case "hub2": return "nameHub2";
    case "sp": return "nameSp";
    case "os": return "nameOs";
    default: return "namePass";
  }
}
