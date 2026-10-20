// Compiler tests: station merging, hub ranks, vehicle mapping, CRS handling and deterministic output
import { describe, expect, it } from "vitest";
import { vehicleClassOf } from "../../src/host/lineSource.ts";
import { loadVehicleAliases } from "../../src/host/config.ts";
import { compileSources, loadFixtureSource, loadSyntheticSources } from "./helpers.ts";

const syntheticSources = await loadSyntheticSources();
const fixtureSource = await loadFixtureSource();

describe("compileNetwork", () => {
  it("merges stations shared by several lines into one junction", () => {
    const network = compileSources(syntheticSources);
    const praha = network.stations.find((station) => station.name === "Praha hl. n.");
    expect(praha).toBeDefined();
    expect(praha?.isJunction).toBe(true);
    expect(praha?.lineIds.length).toBeGreaterThanOrEqual(4);
    expect(praha?.hubRank).toBe(3);
    const names = network.stations.map((station) => station.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("ranks endpoint Ex stops of the real fixture as hubs and plain halts lowest", () => {
    const network = compileSources([fixtureSource]);
    const rankByName = new Map(network.stations.map((station) => [station.name, station.hubRank]));
    expect(rankByName.get("Kralupy nad Vltavou")).toBe(2);
    expect(rankByName.get("Neratovice")).toBe(2);
    expect(rankByName.get("Chlumín")).toBe(0);
  });

  it("produces the same hash regardless of the scan order", () => {
    const first = compileSources(syntheticSources);
    const second = compileSources([...syntheticSources].reverse());
    expect(second.contentHash).toBe(first.contentHash);
    expect(JSON.stringify(second.lines)).toBe(JSON.stringify(first.lines));
  });

  it("keeps fewer vertices at lower levels of detail", () => {
    const network = compileSources([fixtureSource]);
    const geometry = network.lines[0]?.geometry;
    expect(geometry).toBeDefined();
    if (!geometry) return;
    expect(geometry.lod1.xs.length).toBeLessThanOrEqual(geometry.lod2.xs.length);
    expect(geometry.lod2.xs.length).toBeLessThanOrEqual(geometry.lod3.xs.length);
    expect(geometry.lod3.kms[0]).toBe(0);
  });

  it("projects into S-JTSK in agreement with the coordinates COYPU stored", () => {
    const network = compileSources([fixtureSource]);
    const neratovice = network.stations.find((station) => station.name === "Neratovice");
    expect(neratovice?.x).toBeCloseTo(-733352, -1);
    expect(neratovice?.y).toBeCloseTo(-1024635, -1);
    expect(network.crs.grid.convergenceDeg[0]).toBeGreaterThan(5);
  });

  it("supports the other display coordinate systems", () => {
    for (const crsCode of ["EPSG:25833", "EPSG:3035", "EPSG:3857"]) {
      const network = compileSources([fixtureSource], crsCode);
      expect(network.crs.code).toBe(crsCode);
      expect(network.bbox.maxX).toBeGreaterThan(network.bbox.minX);
    }
  });
});

describe("vehicleClassOf", () => {
  it("maps the COYPU baseline trio names and leaves unknown vehicles unmapped", () => {
    const aliases = loadVehicleAliases();
    expect(vehicleClassOf("DMU BR 650 (CD 840)", aliases)).toBe("RS1");
    expect(vehicleClassOf("Generic BEMU", aliases)).toBe("BEMU");
    expect(vehicleClassOf("Expres (230 km/h)", aliases)).toBe("Expres");
    expect(vehicleClassOf("Tram 15T", aliases)).toBe("other");
  });
});
