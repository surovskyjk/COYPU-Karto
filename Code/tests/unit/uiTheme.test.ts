// Interface theme tests: every variable has a value in both looks and the interface stylesheets hold no colours of their own
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paperUiVariables, studioUiVariables, uiTokens } from "../../src/viewer/uiTheme.ts";

// Text of a file in the Code folder
function readCode(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

describe("interface theme", () => {
  it("gives every interface variable a value in the studio and in the exported map", () => {
    for (const reference of Object.values(uiTokens)) {
      const name = reference.slice(4, -1);
      expect(studioUiVariables).toContain(`${name}:`);
      expect(paperUiVariables).toContain(`${name}:`);
    }
  });

  it("uses only variables that the COYPU values define", () => {
    const coypuCss = readCode("assets/coypu/coypu.css");
    const used = [...`${studioUiVariables}${readCode("src/studio/studioCss.ts")}`.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((match) => match[1] as string);
    expect(used.length).toBeGreaterThan(20);
    for (const name of new Set(used)) expect(coypuCss).toContain(`${name}:`);
  });

  it("keeps the exported map independent of the interface theme", () => {
    expect(paperUiVariables).not.toContain("var(");
  });

  it("writes no colour into the interface stylesheets", () => {
    const withoutMixing = readCode("src/studio/studioCss.ts").replace(/color-mix\([^;]*\)/g, "");
    for (const css of [withoutMixing, readCode("src/viewer/viewerCss.ts")]) expect(css.match(/#[0-9A-Fa-f]{3,8}\b/g)).toBeNull();
  });
});
