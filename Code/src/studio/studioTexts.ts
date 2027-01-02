// Texts and running times of the studio interface where they differ from the maps, prints, exported web maps and CSV files, which keep the shared texts
import { createTranslator } from "../core/i18n/i18n.ts";
import type { Translator } from "../core/i18n/i18n.ts";
import cs from "./studioTextsCs.json" with { type: "json" };
import en from "./studioTextsEn.json" with { type: "json" };

export const studioTexts = { cs, en };

// Running time as the COYPU interface writes it: 3:30, over an hour 1:04:20, seconds cut off like in COYPU
export function formatRunningTime(seconds: number, hasHours = false): string {
  const whole = Number.isFinite(seconds) ? Math.trunc(Math.max(0, seconds)) : 0;
  const pad = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.trunc(whole / 60);
  if (!hasHours && minutes < 60) return `${minutes}:${pad(whole % 60)}`;
  return `${Math.trunc(minutes / 60)}:${pad(minutes % 60)}:${pad(whole % 60)}`;
}

// Unit of running times of which the longest is given
export function runningTimeUnit(longestS: number): "min:s" | "h:min:s" {
  return longestS >= 3600 ? "h:min:s" : "min:s";
}

// Translator of the studio interface, a running time standing alone carries its unit
export function createStudioTranslator(language: string): Translator {
  return { ...createTranslator(language, studioTexts), formatTime: (seconds) => formatRunningTime(seconds), formatTimeValue: (seconds) => `${formatRunningTime(seconds)} ${runningTimeUnit(seconds)}` };
}
