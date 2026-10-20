// Font face rules: the visitor's own Bahnschrift first, then the self hosted OFL Barlow Semi Condensed fallback

export const fallbackFamily = "Karto DIN Fallback";

const latinRange = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const latinExtRange = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

export const fontFiles = [
  { fileName: "barlowSemiCondensedLatin400.woff2", weight: 400, range: latinRange },
  { fileName: "barlowSemiCondensedLatinExt400.woff2", weight: 400, range: latinExtRange },
  { fileName: "barlowSemiCondensedLatin600.woff2", weight: 600, range: latinRange },
  { fileName: "barlowSemiCondensedLatinExt600.woff2", weight: 600, range: latinExtRange },
] as const;

// Font face rules with a URL resolver, a folder URL for the studio or data URLs for the exported map
export function fontFaceCss(urlOf: (fileName: string) => string): string {
  return fontFiles
    .map((file) => `@font-face{font-family:"${fallbackFamily}";font-style:normal;font-weight:${file.weight};font-display:swap;src:url(${urlOf(file.fileName)}) format("woff2");unicode-range:${file.range}}`)
    .join("");
}

// Ask the browser to load both families before text is measured
export async function preloadFonts(): Promise<void> {
  if (!("fonts" in document)) return;
  const loads = ["400 12px Bahnschrift", "600 12px Bahnschrift", `400 12px "${fallbackFamily}"`, `600 12px "${fallbackFamily}"`].map((font) => document.fonts.load(font, "Příliš žluťoučký kůň 0123456789").catch(() => []));
  await Promise.all(loads);
  await document.fonts.ready;
}
