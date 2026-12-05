// Release packaging tests: excluded paths, version consistency, changelog sections, basemap notice and byte-identical archives
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { basemapNotice, basemapSources, changelogSection, checkVersions, isExcludedPath, sha256Hex, zipEntries } from "../../tools/packageRelease.ts";
import { kartoVersion } from "../../src/host/version.ts";
import { codeFolder } from "./helpers.ts";

describe("release packaging", () => {
  it("never ships tests, tools, local configuration, env files or keys", () => {
    for (const excluded of ["Code/tests/unit/a.test.ts", "Code/tools/leakScan.ts", "Code/config/karto.local.json", "Code/.env", "Code/.env.production", "Data/CZ/x.pem", "Code/.npmrc", "Code/exports/map.pdf", "Code/.cache/lineSources/a.json"]) {
      expect(isExcludedPath(excluded)).toBe(true);
    }
    for (const shipped of ["Code/src/host/main.ts", "Code/dist/web/studio/index.html", "Code/config/karto.config.json", "Code/node_modules/zod/package.json", "Code/node_modules/geotiff/dist-module/tests/x.js", "Data/CZ/README.md"]) {
      expect(isExcludedPath(shipped)).toBe(false);
    }
  });

  it("requires the release version to match the package and the application", () => {
    const packageVersion = (JSON.parse(readFileSync(join(codeFolder, "package.json"), "utf8")) as { version: string }).version;
    expect(() => checkVersions(packageVersion, packageVersion, kartoVersion)).not.toThrow();
    expect(() => checkVersions("9.9.9", packageVersion, kartoVersion)).toThrow();
    expect(() => checkVersions("v0.1", "v0.1", "v0.1")).toThrow();
  });

  it("extracts the release notes of a version from the changelog", () => {
    const changelog = "# Changelog\n\n## [0.2.0] - 2027-01-01\n\nNew.\n\n## [0.1.0] - 2026-10-22\n\nFirst.\n";
    expect(changelogSection(changelog, "0.1.0")).toBe("First.");
    expect(changelogSection(changelog, "0.2.0")).toBe("New.");
    expect(() => changelogSection(changelog, "0.3.0")).toThrow();
    expect(changelogSection(readFileSync(join(codeFolder, "../CHANGELOG.md"), "utf8"), kartoVersion)).toContain("COYPU Karto");
  });

  it("credits the bundled basemap with the sources and licences its layers record", () => {
    const sources = basemapSources();
    expect(sources.length).toBeGreaterThan(0);
    const notice = basemapNotice(sources).join("\n");
    for (const source of sources) expect(notice).toContain(source);
    expect(notice).toContain("Open Database License");
    expect(notice).toContain("https://creativecommons.org/licenses/by/4.0/");
    expect(notice).not.toContain("Natural Earth");
    expect(basemapNotice(["Natural Earth 1:10m"]).join("\n")).toContain("naturalearthdata.com");
    expect(() => basemapNotice([])).toThrow();
  });

  it("writes byte-identical archives with sorted entries and Unix permissions", () => {
    const encoder = new TextEncoder();
    const entries = [
      { path: "COYPU Karto/Code/karto.sh", data: encoder.encode("#!/bin/sh\n"), isExecutable: true },
      { path: "COYPU Karto/Code/README.md", data: encoder.encode("readme"), isExecutable: false },
      { path: "COYPU Karto/Code/Karto.cmd", data: encoder.encode("@echo off\r\n"), isExecutable: false },
    ];
    const first = zipEntries(entries, Date.UTC(2026, 9, 22, 12, 0, 0));
    const second = zipEntries([...entries].reverse(), Date.UTC(2026, 9, 22, 12, 0, 0));
    expect(sha256Hex(second)).toBe(sha256Hex(first));
    expect(Object.keys(unzipSync(first))).toEqual(["COYPU Karto/Code/Karto.cmd", "COYPU Karto/Code/README.md", "COYPU Karto/Code/karto.sh"]);
    expect(sha256Hex(zipEntries(entries, Date.UTC(2026, 9, 23)))).not.toBe(sha256Hex(first));
  });
});
