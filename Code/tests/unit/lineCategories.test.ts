// Line category tests: the codes COYPU writes for TEN-T, national, regional and user-defined lines, their order, labels and colours
import { describe, expect, it } from "vitest";
import { createTranslator } from "../../src/core/i18n/i18n.ts";
import { categoryColorOf, categoryFromCoypu, categoryLabel, compareCategories, customCategory, isMainCategory, storedCategoryColor } from "../../src/core/lineCategories.ts";
import type { LineCategory } from "../../src/core/model/types.ts";
import { buildLegend } from "../../src/core/render/legendModel.ts";
import { buildScene } from "../../src/core/render/scene.ts";
import { defaultScenarioState } from "../../src/core/scenarioResolver.ts";
import { compileSources, loadSyntheticSources } from "./helpers.ts";

describe("reading the COYPU line category", () => {
  it("reads the built-in categories from codes and Czech or English names", () => {
    for (const code of ["tent", "TEN-T", "ten_t", "TEN T"]) expect(categoryFromCoypu(code)).toBe("tent");
    for (const code of ["national", "Celostátní", "celostatni draha", "National / TEN-T"]) expect(categoryFromCoypu(code)).toBe("national");
    for (const code of ["regional", "Regionální", "regionalni"]) expect(categoryFromCoypu(code)).toBe("regional");
    for (const code of ["", "  ", null, undefined, 3, "none"]) expect(categoryFromCoypu(code)).toBe("unspecified");
  });

  it("reads a user-defined category from its name, alone or next to a custom code", () => {
    expect(categoryFromCoypu("custom", "Příměstská")).toBe("custom:Příměstská");
    expect(categoryFromCoypu("userDefined", " Muzejní ")).toBe("custom:Muzejní");
    expect(categoryFromCoypu("custom", "")).toBe("unspecified");
    expect(categoryFromCoypu("Vlečky")).toBe("custom:Vlečky");
  });

  it("reads the categories of the synthetic network, a user-defined one with its stored name", async () => {
    const network = compileSources(await loadSyntheticSources());
    const byNumber = new Map(network.lines.map((line) => [line.lineNumber, line.category]));
    expect(byNumber.get("010")).toBe("tent");
    expect(byNumber.get("011")).toBe("national");
    expect(byNumber.get("030")).toBe("regional");
    expect(byNumber.get("321")).toBe("custom:Příměstská");
  });
});

describe("order, labels and colours", () => {
  const translator = createTranslator("cs");

  it("orders TEN-T, national, regional, user-defined by name and lines without a category", () => {
    const categories: LineCategory[] = ["unspecified", "custom:Muzejní", "regional", "custom:Dálková", "national", "tent"];
    expect([...categories].sort(compareCategories)).toEqual(["tent", "national", "regional", "custom:Dálková", "custom:Muzejní", "unspecified"]);
    expect(["tent", "national", "regional", "custom:Muzejní", "unspecified"].map((category) => isMainCategory(category as LineCategory))).toEqual([true, true, false, false, false]);
  });

  it("names every category, a user-defined one by its own name", () => {
    expect(categoryLabel("tent", translator)).toBe("TEN-T");
    expect(categoryLabel("tent", translator, true)).toBe("Tratě TEN-T");
    expect(categoryLabel("national", translator, true)).toBe("Celostátní dráhy");
    expect(categoryLabel(customCategory("Příměstská"), translator, true)).toBe("Příměstská");
    expect(categoryLabel("unspecified", translator)).toBe("Nezařazená");
  });

  it("colours the categories distinctly, a user-defined one by its name or its stored colour", () => {
    const colors = new Set(["tent", "national", "regional", "unspecified"].map((category) => categoryColorOf(category as LineCategory)));
    expect(colors.size).toBe(4);
    expect(categoryColorOf("custom:Příměstská")).toBe(categoryColorOf("custom:Příměstská"));
    expect(categoryColorOf("custom:Příměstská")).not.toBe(categoryColorOf("regional"));
    expect(categoryColorOf("custom:Příměstská", "#123ABC")).toBe("#123ABC");
    expect(storedCategoryColor("#12ab3c")).toBe("#12AB3C");
    expect(storedCategoryColor("red")).toBeNull();
  });
});

describe("categories on the map", () => {
  it("lists every category of the map in the colour by category legend and in the composite scenario notes", async () => {
    const translator = createTranslator("cs");
    const network = compileSources(await loadSyntheticSources());
    const display = { colorMode: "category" as const, layers: {}, locale: "cs-CZ", uncategorizedAs: "regional" as const };
    const state = { ...defaultScenarioState, mode: "composite" as const };
    const scene = buildScene(network, null, state, display, 1);
    const labels = buildLegend(network, scene, state, display, translator).flatMap((section) => section.items.map((entry) => entry.label));
    expect(labels).toEqual(expect.arrayContaining(["Tratě TEN-T", "Celostátní dráhy", "Regionální dráhy", "Příměstská"]));
    expect(labels.filter((label) => /^(TEN-T|Celostátní|Regionální|Příměstská): /.test(label))).toHaveLength(4);
    const tent = scene.tracks.find((track) => track.category === "tent" && track.segment === null);
    const national = scene.tracks.find((track) => track.category === "national" && track.segment === null);
    expect(tent?.color).toBe(categoryColorOf("tent"));
    expect(tent?.width ?? 0).toBeGreaterThan(national?.width ?? 0);
  });
});
