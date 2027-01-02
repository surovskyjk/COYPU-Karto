// Studio wording: replaces only shared texts, keeps their placeholders and leaves the maps, prints and CSV files on the shared texts
import { describe, expect, it } from "vitest";
import cs from "../../src/core/i18n/cs.json" with { type: "json" };
import en from "../../src/core/i18n/en.json" with { type: "json" };
import { createTranslator } from "../../src/core/i18n/i18n.ts";
import { createStudioTranslator, formatRunningTime, runningTimeUnit, studioTexts } from "../../src/studio/studioTexts.ts";

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]).sort();

describe("studio texts", () => {
  it("offers every text in both languages with the same placeholders", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(cs).sort());
    for (const [key, text] of Object.entries(cs)) expect(placeholders((en as Record<string, string>)[key] ?? ""), key).toEqual(placeholders(text));
  });

  it("replaces only texts that exist and keeps their placeholders", () => {
    for (const [language, shared] of [["cs", cs], ["en", en]] as const) {
      for (const [key, text] of Object.entries(studioTexts[language])) {
        const original = (shared as Record<string, string>)[key];
        expect(original, key).toBeDefined();
        expect(placeholders(text), key).toEqual(placeholders(original ?? ""));
        expect(text, key).not.toBe(original);
      }
    }
  });

  it("keeps the wording and the time format of the maps", () => {
    const map = createTranslator("cs");
    expect(map.t("metricScheduled")).toBe("Jízdní řád (T_sch)");
    expect(map.formatTimeValue(217.1)).toBe("03:37");
    expect(createStudioTranslator("cs").t("metricScheduled")).toBe("Jízdní řád");
  });
});

describe("running times of the studio", () => {
  it("writes minutes and seconds, and hours only when needed", () => {
    expect(formatRunningTime(210)).toBe("3:30");
    expect(formatRunningTime(217.9)).toBe("3:37");
    expect(formatRunningTime(3860)).toBe("1:04:20");
    expect(formatRunningTime(210, true)).toBe("0:03:30");
    expect(formatRunningTime(-5)).toBe("0:00");
    expect(runningTimeUnit(3599.9)).toBe("min:s");
    expect(runningTimeUnit(3600)).toBe("h:min:s");
  });

  it("adds the unit to a time standing alone", () => {
    expect(createStudioTranslator("cs").formatTimeValue(1159)).toBe("19:19 min:s");
    expect(createStudioTranslator("en").formatTimeValue(3860)).toBe("1:04:20 h:min:s");
  });
});
