// Registry of when each .coypu file was first seen and when its Karto dataset last changed, kept in Data/CZ/_karto
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { kartoFolderName } from "./lineAttributes.ts";

export const fileRegistryFileName = "fileRegistry.json";

export interface RegistryEntry {
  firstSeenAt: string;
  contentChangedAt: string;
  changeKey: string;
}

export interface ObservedFile {
  fileName: string;
  changeKey: string;
  birthtimeMs: number;
}

// Oldest plausible file creation time, older values are treated as missing metadata
const plausibleSinceMs = Date.UTC(2000, 0, 1);

// Path of the registry inside a data folder
export function fileRegistryPath(dataFolder: string): string {
  return join(dataFolder, kartoFolderName, fileRegistryFileName);
}

// ISO timestamp with second precision in UTC
export function isoSeconds(milliseconds: number): string {
  return new Date(Math.floor(milliseconds / 1000) * 1000).toISOString().replace(".000Z", "Z");
}

// Stored registry entries, empty when the file is missing or unreadable
export function readFileRegistry(dataFolder: string): Record<string, RegistryEntry> {
  const filePath = fileRegistryPath(dataFolder);
  if (!existsSync(filePath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as { files?: Record<string, RegistryEntry> };
    return parsed.files ?? {};
  } catch {
    return {};
  }
}

// Registry updated for the files present now: new files get a first seen date, changed datasets a change date, removed files are dropped
export function reconcileRegistry(previous: Record<string, RegistryEntry>, observed: readonly ObservedFile[], nowMs: number): Record<string, RegistryEntry> {
  const next: Record<string, RegistryEntry> = {};
  for (const file of [...observed].sort((left, right) => (left.fileName < right.fileName ? -1 : 1))) {
    const known = previous[file.fileName];
    if (!known) {
      const isPlausible = file.birthtimeMs >= plausibleSinceMs && file.birthtimeMs <= nowMs;
      const seenAt = isoSeconds(isPlausible ? file.birthtimeMs : nowMs);
      next[file.fileName] = { firstSeenAt: seenAt, contentChangedAt: seenAt, changeKey: file.changeKey };
    } else if (known.changeKey !== file.changeKey) {
      next[file.fileName] = { firstSeenAt: known.firstSeenAt, contentChangedAt: isoSeconds(nowMs), changeKey: file.changeKey };
    } else {
      next[file.fileName] = known;
    }
  }
  return next;
}

// Stable JSON text of the registry
export function serializeRegistry(entries: Record<string, RegistryEntry>): string {
  const files: Record<string, RegistryEntry> = {};
  for (const fileName of Object.keys(entries).sort()) files[fileName] = entries[fileName] as RegistryEntry;
  return `${JSON.stringify({ version: 1, files }, null, 2)}\n`;
}

// Write the registry when its content changed, returns true when the file was written
export function writeFileRegistry(dataFolder: string, entries: Record<string, RegistryEntry>): boolean {
  const filePath = fileRegistryPath(dataFolder);
  const text = serializeRegistry(entries);
  if (existsSync(filePath) && readFileSync(filePath, "utf8") === text) return false;
  mkdirSync(join(dataFolder, kartoFolderName), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  writeFileSync(temporaryPath, text, "utf8");
  renameSync(temporaryPath, filePath);
  return true;
}
