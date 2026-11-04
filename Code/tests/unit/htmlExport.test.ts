// HTML export tests: codec round trip, byte identical output, scan order independence and size reporting
import { inflateSync } from "fflate";
import { describe, expect, it } from "vitest";
import { decodeBasemap, decodeNetwork, encodeBasemap, encodeNetwork } from "../../src/core/codec/networkCodec.ts";
import { formatDuration, roundHalfEven } from "../../src/core/travelTimes.ts";
import { projectedBasemap } from "../../src/host/basemapService.ts";
import { buildHtmlExport, filterNetworkForPreset, normalizePreset } from "../../src/host/htmlExporter.ts";
import { compileSources, loadFixtureSource, loadSyntheticSources } from "./helpers.ts";

const sources = [...(await loadSyntheticSources()), await loadFixtureSource()];
const network = compileSources(sources);
const basemap = projectedBasemap("EPSG:5514");
const lodThresholds = { lod1MinScaleDenominator: 1000000, lod3MaxScaleDenominator: 350000 };
const fakeRuntime = "var coypuKartoEmbed={mount:function(){}};";

describe("networkCodec", () => {
  it("round trips lines, stations, scenarios and stored travel times", () => {
    const decoded = decodeNetwork(JSON.parse(JSON.stringify(encodeNetwork(network, true))));
    expect(decoded.lines.length).toBe(network.lines.length);
    expect(decoded.stations).toEqual(network.stations);
    network.lines.forEach((line, index) => {
      const other = decoded.lines[index];
      expect(other?.geometry.lod3.xs).toEqual(line.geometry.lod3.xs);
      expect([other?.category, other?.categoryColor]).toEqual([line.category, line.categoryColor]);
      expect(other?.geometry.lod2.kms.map((km) => Math.round(km * 1000))).toEqual(line.geometry.lod2.kms.map((km) => Math.round(km * 1000)));
      line.scenarios.forEach((scenario, scenarioIndex) => {
        const decodedScenario = other?.scenarios[scenarioIndex];
        expect(decodedScenario?.scenarioKey).toBe(scenario.scenarioKey);
        expect([decodedScenario?.source, decodedScenario?.vehicleKey, decodedScenario?.vehicleIndex]).toEqual([scenario.source, scenario.vehicleKey, scenario.vehicleIndex]);
        const shown = (seconds: number | null | undefined) => (seconds === null || seconds === undefined ? null : formatDuration(seconds));
        expect(shown(decodedScenario?.scheduledOriginDestS)).toBe(shown(scenario.scheduledOriginDestS));
        expect(shown(decodedScenario?.rawTotalRunS)).toBe(shown(scenario.rawTotalRunS));
        expect(Math.abs((decodedScenario?.rawOriginDestS ?? 0) - (scenario.rawOriginDestS ?? 0))).toBeLessThanOrEqual(0.001);
        const speed = (speedKmh: number | null | undefined) => (speedKmh === null || speedKmh === undefined ? null : roundHalfEven(speedKmh));
        expect(decodedScenario?.legs.map((leg) => [leg.fromStopId, leg.toStopId, shown(leg.rawRunS), shown(leg.scheduledRunS), shown(leg.scheduledDwellAtToS), speed(leg.maxSpeedKmh)])).toEqual(scenario.legs.map((leg) => [leg.fromStopId, leg.toStopId, shown(leg.rawRunS), shown(leg.scheduledRunS), shown(leg.scheduledDwellAtToS), speed(leg.maxSpeedKmh)]));
      });
    });
  });

  it("round trips the basemap and falls back to LOD 2 without detail", () => {
    const decoded = decodeBasemap(encodeBasemap(basemap, ["border", "regions"], false), "EPSG:5514");
    const border = decoded.layers.find((layer) => layer.key === "border");
    expect(border?.lods.lod1[0]?.parts[0]).toEqual(basemap.layers.find((layer) => layer.key === "border")?.lods.lod1[0]?.parts[0]);
    expect(border?.lods.lod3).toBe(border?.lods.lod2);
  });
});

describe("buildHtmlExport", () => {
  const preset = normalizePreset({ name: "testMap", crsCode: "EPSG:5514" });

  it("produces byte identical output for identical input", () => {
    const first = buildHtmlExport(network, basemap, preset, lodThresholds, 1500, fakeRuntime);
    const second = buildHtmlExport(network, basemap, preset, lodThresholds, 1500, fakeRuntime);
    expect(second.snippet).toBe(first.snippet);
    expect(second.standalone).toBe(first.standalone);
  });

  it("does not depend on the order in which files were scanned", () => {
    const reordered = compileSources([...sources].reverse());
    expect(buildHtmlExport(reordered, basemap, preset, lodThresholds, 1500, fakeRuntime).snippet).toBe(buildHtmlExport(network, basemap, preset, lodThresholds, 1500, fakeRuntime).snippet);
  });

  it("changes when the data changes", () => {
    const changed = compileSources(sources.slice(1));
    expect(buildHtmlExport(changed, basemap, preset, lodThresholds, 1500, fakeRuntime).contentHash).not.toBe(buildHtmlExport(network, basemap, preset, lodThresholds, 1500, fakeRuntime).contentHash);
  });

  it("embeds a decodable payload, escapes script breaks and reports the size", () => {
    const built = buildHtmlExport(network, basemap, preset, lodThresholds, 1500, `${fakeRuntime}"</script>"`);
    expect(built.snippet).not.toMatch(/<\/script>"/);
    const dataText = /<script type="application\/json" id="[^"]+">(.*?)<\/script>/s.exec(built.snippet)?.[1] ?? "";
    const data = JSON.parse(dataText) as { payload: string; basemap: string; fonts: Record<string, string> };
    const payload = JSON.parse(new TextDecoder().decode(inflateSync(Buffer.from(data.payload, "base64")))) as { network: unknown; language: string };
    expect(payload.language).toBe("cs");
    expect(decodeNetwork(payload.network as never).lines.length).toBe(network.lines.length);
    expect(Object.keys(data.fonts)).toHaveLength(4);
    expect(built.report.totalBytes).toBe(Buffer.byteLength(built.snippet, "utf8"));
    expect(built.report.isOverBudget).toBe(false);
  });

  it("keeps only the fixed scenario when the map has no controls", () => {
    const fixed = normalizePreset({ controls: "fixed", crsCode: "EPSG:5514" });
    const filtered = filterNetworkForPreset(network, fixed);
    for (const line of filtered.lines) {
      for (const scenario of line.scenarios) {
        expect(scenario.direction).toBe("forward");
        expect(scenario.vehicleClass).toBe(fixed.scenario.uniform.vehicleClass);
      }
    }
  });
});
