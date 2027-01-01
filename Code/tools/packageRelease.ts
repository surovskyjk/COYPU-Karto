// Builds the deterministic release archives: a Windows package with a verified Node.js runtime and a portable package
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync, zipSync } from "fflate";
import type { Zippable } from "fflate";
import { scanReleaseFolder } from "./leakScan.ts";

const codeRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = resolve(codeRoot, "..");
const topFolder = "COYPU Karto";

// Official Node.js runtime bundled into the Windows package, pinned by version and SHA-256 of the archive
export const nodeRuntime = {
  version: "22.22.0",
  archiveName: "node-v22.22.0-win-x64.zip",
  sha256: "c97fa376d2becdc8863fcd3ca2dd9a83a9f3468ee7ccf7a6d076ec66a645c77a",
  baseUrl: "https://nodejs.org/dist/v22.22.0",
} as const;

// Files and folders of the Code folder that a package ships, the rest stays in the repository
const codeIncludes = ["dist", "src", "assets", "config/karto.config.json", "config/vehicleAliases.json", "package.json", "package-lock.json", "Karto.cmd", "karto.sh", "README.md"];
const rootIncludes = ["README.md", "LICENSE", "CHANGELOG.md", "Data/CZ/README.md"];

export interface PackageEntry {
  path: string;
  data: Uint8Array;
  isExecutable: boolean;
}

// True for paths that must never be shipped, applied to every entry as a second line of defence
export function isExcludedPath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  const fileName = normalized.split("/").pop() ?? "";
  if (/(^|\/)(tests|tools|test-results|playwright-report|\.cache|exports|\.git|\.github)\//.test(normalized) && !normalized.includes("/node_modules/")) return true;
  if (/^\.env/i.test(fileName) || /\.env$/i.test(fileName) || /\.local(\..*)?$/i.test(fileName)) return true;
  if (/\.(pem|key|p12|pfx|jks|keystore|kdbx|tsbuildinfo)$/i.test(fileName) || /^(\.npmrc|\.netrc|\.yarnrc.*)$/i.test(fileName)) return true;
  return fileName === ".DS_Store" || fileName === "Thumbs.db";
}

// Fail unless the release version matches the package and the version shown in the application
export function checkVersions(version: string, packageVersion: string, kartoVersion: string): void {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`invalid version ${version}, expected for example 0.1.0`);
  if (packageVersion !== version) throw new Error(`package.json has version ${packageVersion}, expected ${version}`);
  if (kartoVersion !== version) throw new Error(`src/host/version.ts has version ${kartoVersion}, expected ${version}`);
}

// Section of one version from the changelog, without its heading
export function changelogSection(changelog: string, version: string): string {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^## \\[?${version.replace(/\./g, "\\.")}\\]?(\\s|$)`).test(line));
  if (start < 0) throw new Error(`CHANGELOG.md has no section for ${version}`);
  const end = lines.findIndex((line, index) => index > start && /^## /.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

// Deterministic ZIP: sorted entries, one fixed modification time and Unix permissions
export function zipEntries(entries: readonly PackageEntry[], mtimeMs: number): Uint8Array {
  const zippable: Zippable = {};
  const mtime = new Date(mtimeMs);
  for (const entry of [...entries].sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))) {
    zippable[entry.path] = [entry.data, { level: 9, mtime, os: 3, attrs: (entry.isExecutable ? 0o100755 : 0o100644) << 16 }];
  }
  return zipSync(zippable);
}

// SHA-256 of bytes as lower case hex
export function sha256Hex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

// Every file below a folder as paths relative to it, sorted
function listFiles(folderPath: string, skipNodeModules: boolean): string[] {
  const found: string[] = [];
  const walk = (current: string) => {
    for (const entryName of readdirSync(current).sort()) {
      const entryPath = join(current, entryName);
      if (statSync(entryPath).isDirectory()) {
        if (!(skipNodeModules && entryName === "node_modules")) walk(entryPath);
      } else {
        found.push(relative(folderPath, entryPath).replace(/\\/g, "/"));
      }
    }
  };
  walk(folderPath);
  return found;
}

// Run git in the repository and return its trimmed output
function git(argumentsList: string[]): string {
  return execFileSync("git", argumentsList, { cwd: repoRoot, encoding: "utf8" }).trim();
}

// Tracked files of a repository path, so local leftovers never reach a package
function trackedFiles(repoPath: string): string[] {
  return git(["ls-files", "--", repoPath]).split("\n").filter((filePath) => filePath.length > 0);
}

// Installed folders of the runtime dependencies, without development packages
function runtimePackageFolders(): string[] {
  const output = execFileSync("npm", ["ls", "--omit=dev", "--all", "--parseable"], { cwd: codeRoot, encoding: "utf8", shell: process.platform === "win32" });
  return output.split(/\r?\n/).filter((line) => line.length > 0).map((line) => relative(codeRoot, line).replace(/\\/g, "/")).filter((folder) => folder.startsWith("node_modules/")).sort();
}

// Application entries shared by both packages, rooted at the top folder
function applicationEntries(releaseInfo: Record<string, unknown>): PackageEntry[] {
  const entries: PackageEntry[] = [];
  const add = (archivePath: string, absolutePath: string) => {
    if (isExcludedPath(archivePath)) return;
    const isExecutable = archivePath.endsWith(".sh");
    entries.push({ path: `${topFolder}/${archivePath}`, data: readFileSync(absolutePath), isExecutable });
  };
  for (const include of codeIncludes) {
    const absolutePath = join(codeRoot, include);
    if (!existsSync(absolutePath)) throw new Error(`missing ${include}, run npm run build first`);
    if (include === "dist") for (const filePath of listFiles(absolutePath, false)) add(`Code/dist/${filePath}`, join(absolutePath, filePath));
    else for (const filePath of trackedFiles(`Code/${include}`)) add(filePath, join(repoRoot, filePath));
  }
  for (const folder of runtimePackageFolders()) {
    for (const filePath of listFiles(join(codeRoot, folder), true)) add(`Code/${folder}/${filePath}`, join(codeRoot, folder, filePath));
  }
  for (const include of rootIncludes) add(include, join(repoRoot, include));
  entries.push({ path: `${topFolder}/Code/release.json`, data: new TextEncoder().encode(`${JSON.stringify(releaseInfo, null, 2)}\n`), isExecutable: false });
  return entries;
}

// License text of an installed package, empty when it ships none
function packageLicenseText(folder: string): string {
  const candidate = readdirSync(join(codeRoot, folder)).sort().find((fileName) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(fileName));
  return candidate ? readFileSync(join(codeRoot, folder, candidate), "utf8").trim() : "";
}

// Licence references of the data sources a basemap layer can name
const basemapLicences: ReadonlyArray<[RegExp, string]> = [
  [/OpenStreetMap|ODbL/i, "OpenStreetMap data: © OpenStreetMap contributors, available under the Open Database License (ODbL) 1.0, https://www.openstreetmap.org/copyright"],
  [/Overture/i, "Overture Maps Foundation releases, attribution and licences: https://docs.overturemaps.org/attribution/"],
  [/CC BY 4\.0/i, "Creative Commons Attribution 4.0 International (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/"],
  [/Natural Earth/i, "Natural Earth, public domain: https://www.naturalearthdata.com/about/terms-of-use/"],
];

// Distinct data sources recorded in the layers of the bundled basemap
export function basemapSources(): string[] {
  const basemap = JSON.parse(readFileSync(join(codeRoot, "assets/basemap/basemap.json"), "utf8")) as { layers: Array<{ source?: string }> | Record<string, { source?: string }> };
  const layers = Array.isArray(basemap.layers) ? basemap.layers : Object.values(basemap.layers);
  return [...new Set(layers.map((layer) => layer.source ?? "").filter((source) => source.length > 0))];
}

// Notice section of the basemap data, naming each source and the licence it is used under
export function basemapNotice(sources: readonly string[]): string[] {
  if (sources.length === 0) throw new Error("the bundled basemap names no data source");
  const licences = basemapLicences.filter(([pattern]) => sources.some((source) => pattern.test(source))).map(([, text]) => text);
  return [`${"=".repeat(72)}`, "Basemap data (Code/assets/basemap/basemap.json)", "", ...sources.map((source) => `- ${source}`), "", ...licences, ""];
}

// Notices of every bundled third-party component with its license text
function thirdPartyNotices(nodeLicense: string | null): string {
  const sections: string[] = ["COYPU Karto bundles the following third-party components.", ""];
  for (const folder of runtimePackageFolders()) {
    const manifest = JSON.parse(readFileSync(join(codeRoot, folder, "package.json"), "utf8")) as { name: string; version: string; license?: string };
    sections.push(`${"=".repeat(72)}`, `${manifest.name} ${manifest.version} (${manifest.license ?? "see license text"})`, "", packageLicenseText(folder) || "No license file is included in the package.", "");
  }
  sections.push(`${"=".repeat(72)}`, "Barlow Semi Condensed fonts (SIL Open Font License 1.1)", "", readFileSync(join(codeRoot, "assets/fonts/OFL.txt"), "utf8").trim(), "");
  sections.push(`${"=".repeat(72)}`, "IBM Plex Sans fonts (SIL Open Font License 1.1)", "", readFileSync(join(codeRoot, "assets/coypu/fonts/OFL.txt"), "utf8").trim(), "");
  sections.push(...basemapNotice(basemapSources()));
  if (nodeLicense) sections.push(`${"=".repeat(72)}`, `Node.js ${nodeRuntime.version} runtime (runtime/node/node.exe, MIT and bundled licenses)`, "", nodeLicense.trim(), "");
  return `${sections.join("\n")}\n`;
}

// Downloaded or cached official Node.js archive after checking it against the pinned and the published checksum
function verifiedNodeArchive(cacheFolder: string, providedArchive: string | undefined): Uint8Array {
  mkdirSync(cacheFolder, { recursive: true });
  const archivePath = providedArchive ?? join(cacheFolder, nodeRuntime.archiveName);
  const sumsPath = join(cacheFolder, `SHASUMS256-${nodeRuntime.version}.txt`);
  const download = (url: string, target: string) => execFileSync("curl", ["--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--tlsv1.2", "--output", target, url], { stdio: "inherit" });
  if (!existsSync(archivePath)) download(`${nodeRuntime.baseUrl}/${nodeRuntime.archiveName}`, archivePath);
  if (!existsSync(sumsPath)) download(`${nodeRuntime.baseUrl}/SHASUMS256.txt`, sumsPath);
  const archive = readFileSync(archivePath);
  const actual = sha256Hex(archive);
  if (actual !== nodeRuntime.sha256) throw new Error(`${nodeRuntime.archiveName} has SHA-256 ${actual}, expected the pinned ${nodeRuntime.sha256}`);
  const published = readFileSync(sumsPath, "utf8").split("\n").find((line) => line.endsWith(`  ${nodeRuntime.archiveName}`))?.split(" ")[0];
  if (published !== nodeRuntime.sha256) throw new Error(`SHASUMS256.txt of Node.js ${nodeRuntime.version} lists ${published ?? "nothing"} for ${nodeRuntime.archiveName}`);
  return archive;
}

// Node.js executable and its license from the official archive
function nodeRuntimeFiles(archive: Uint8Array): { executable: Uint8Array; license: string } {
  const prefix = nodeRuntime.archiveName.replace(/\.zip$/, "");
  const files = unzipSync(archive, { filter: (file) => file.name === `${prefix}/node.exe` || file.name === `${prefix}/LICENSE` });
  const executable = files[`${prefix}/node.exe`];
  const license = files[`${prefix}/LICENSE`];
  if (!executable || !license) throw new Error(`${nodeRuntime.archiveName} does not contain node.exe and LICENSE`);
  return { executable, license: new TextDecoder().decode(license) };
}

// Write the staged tree of a package to a folder so it can be scanned exactly as it will be shipped
function writeStage(stageFolder: string, entries: readonly PackageEntry[]): void {
  rmSync(stageFolder, { recursive: true, force: true });
  for (const entry of entries) {
    const target = join(stageFolder, entry.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, entry.data);
  }
}

interface PackageOptions {
  version: string;
  outFolder: string;
  nodeArchive: string | undefined;
  allowDirty: boolean;
}

// Build both packages, the checksum list and the release notes
function buildRelease(options: PackageOptions): void {
  process.env["TZ"] = "UTC";
  const packageVersion = (JSON.parse(readFileSync(join(codeRoot, "package.json"), "utf8")) as { version: string }).version;
  const kartoVersion = /kartoVersion = "([^"]+)"/.exec(readFileSync(join(codeRoot, "src/host/version.ts"), "utf8"))?.[1] ?? "";
  checkVersions(options.version, packageVersion, kartoVersion);
  if (!options.allowDirty && git(["status", "--porcelain", "--untracked-files=no"]) !== "") throw new Error("the working tree has uncommitted changes, commit them or pass --allow-dirty");
  const commit = git(["rev-parse", "HEAD"]);
  const commitSeconds = Number(process.env["SOURCE_DATE_EPOCH"] ?? git(["log", "-1", "--format=%ct"]));
  const builtAt = new Date(commitSeconds * 1000).toISOString();
  const releaseNotes = changelogSection(readFileSync(join(repoRoot, "CHANGELOG.md"), "utf8"), options.version);
  const runtimeFiles = nodeRuntimeFiles(verifiedNodeArchive(join(options.outFolder, "cache"), options.nodeArchive));

  const variants: Array<{ name: string; entries: PackageEntry[] }> = [];
  const portableInfo = { name: "COYPU Karto", version: options.version, commit, builtAt, variant: "portable", nodeRuntime: "installed Node.js 22.18 or newer" };
  const portable = [...applicationEntries(portableInfo), { path: `${topFolder}/THIRD_PARTY_NOTICES.txt`, data: new TextEncoder().encode(thirdPartyNotices(null)), isExecutable: false }];
  variants.push({ name: `COYPU-Karto-${options.version}-portable.zip`, entries: portable });
  const windowsInfo = { ...portableInfo, variant: "win-x64", nodeRuntime: `bundled Node.js ${nodeRuntime.version} (${nodeRuntime.archiveName}, SHA-256 ${nodeRuntime.sha256})` };
  const windows = [
    ...applicationEntries(windowsInfo),
    { path: `${topFolder}/THIRD_PARTY_NOTICES.txt`, data: new TextEncoder().encode(thirdPartyNotices(runtimeFiles.license)), isExecutable: false },
    { path: `${topFolder}/Code/runtime/node/node.exe`, data: runtimeFiles.executable, isExecutable: true },
    { path: `${topFolder}/Code/runtime/node/LICENSE`, data: new TextEncoder().encode(runtimeFiles.license), isExecutable: false },
  ];
  variants.push({ name: `COYPU-Karto-${options.version}-win-x64.zip`, entries: windows });

  mkdirSync(options.outFolder, { recursive: true });
  const sums: string[] = [];
  for (const variant of variants) {
    const stageFolder = join(options.outFolder, "stage", variant.name.replace(/\.zip$/, ""));
    writeStage(stageFolder, variant.entries);
    const findings = scanReleaseFolder(stageFolder);
    if (findings.length > 0) throw new Error(`${variant.name} would ship ${findings.length} suspicious file(s): ${findings.map((finding) => `${finding.filePath}:${finding.lineNumber} ${finding.ruleName}`).join(", ")}`);
    const archive = zipEntries(variant.entries, commitSeconds * 1000);
    writeFileSync(join(options.outFolder, variant.name), archive);
    sums.push(`${sha256Hex(archive)}  ${variant.name}`);
    console.log(`${variant.name}: ${variant.entries.length} files, ${(archive.length / 1024 / 1024).toFixed(1)} MB`);
  }
  writeFileSync(join(options.outFolder, "SHA256SUMS.txt"), `${sums.sort((left, right) => (left.split("  ")[1] as string).localeCompare(right.split("  ")[1] as string)).join("\n")}\n`);
  writeFileSync(join(options.outFolder, "releaseNotes.md"), `${releaseNotes}\n`);
  console.log(readFileSync(join(options.outFolder, "SHA256SUMS.txt"), "utf8").trim());
}

// Value following a command line option
function optionValue(argumentsList: readonly string[], optionName: string): string | undefined {
  const index = argumentsList.indexOf(`--${optionName}`);
  return index >= 0 ? argumentsList[index + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argumentsList = process.argv.slice(2);
  const version = optionValue(argumentsList, "version") ?? "";
  const nodeArchive = optionValue(argumentsList, "node-archive");
  try {
    buildRelease({ version, outFolder: resolve(process.cwd(), optionValue(argumentsList, "out") ?? join(repoRoot, "release")), nodeArchive: nodeArchive ? resolve(process.cwd(), nodeArchive) : undefined, allowDirty: argumentsList.includes("--allow-dirty") });
  } catch (error) {
    console.error(`packageRelease: ${(error as Error).message}`);
    process.exit(1);
  }
}
