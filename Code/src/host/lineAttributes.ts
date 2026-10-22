// Karto-side line attributes (electrification, narrow gauge) stored in Data/CZ/_karto/lineAttributes.json
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { LineAttributes } from "../core/model/types.ts";

export const kartoFolderName = "_karto";
export const lineAttributesFileName = "lineAttributes.json";

const attributesFileSchema = z.object({
  version: z.number(),
  lines: z.record(z.string(), z.object({ electrified: z.boolean().optional(), narrowGauge: z.boolean().optional() })),
});

export const defaultLineAttributes: LineAttributes = { electrified: false, narrowGauge: false };

export interface LineAttributesResult {
  attributes: Record<string, LineAttributes>;
  error: string;
}

// Path of the attributes file inside a data folder
export function lineAttributesPath(dataFolder: string): string {
  return join(dataFolder, kartoFolderName, lineAttributesFileName);
}

// Read and validate the attributes file, an empty map when it is missing and an error text when it is broken
export function readLineAttributes(dataFolder: string): LineAttributesResult {
  const filePath = lineAttributesPath(dataFolder);
  if (!existsSync(filePath)) return { attributes: {}, error: "" };
  try {
    const parsed = attributesFileSchema.safeParse(JSON.parse(readFileSync(filePath, "utf8")));
    if (!parsed.success) return { attributes: {}, error: `${lineAttributesFileName}: ${parsed.error.issues[0]?.message ?? "invalid"}` };
    const attributes: Record<string, LineAttributes> = {};
    for (const [lineId, value] of Object.entries(parsed.data.lines)) attributes[lineId] = { electrified: value.electrified ?? false, narrowGauge: value.narrowGauge ?? false };
    return { attributes, error: "" };
  } catch (readError) {
    return { attributes: {}, error: `${lineAttributesFileName}: ${(readError as Error).message}` };
  }
}

// Stable JSON text of the attributes, sorted by line id and without default entries
export function serializeLineAttributes(attributes: Record<string, LineAttributes>): string {
  const lines: Record<string, LineAttributes> = {};
  for (const lineId of Object.keys(attributes).sort()) {
    const value = attributes[lineId] as LineAttributes;
    if (value.electrified || value.narrowGauge) lines[lineId] = { electrified: value.electrified, narrowGauge: value.narrowGauge };
  }
  return `${JSON.stringify({ version: 1, lines }, null, 2)}\n`;
}

// Write the attributes atomically through a temporary file
export function writeLineAttributes(dataFolder: string, attributes: Record<string, LineAttributes>): void {
  const filePath = lineAttributesPath(dataFolder);
  mkdirSync(join(dataFolder, kartoFolderName), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  writeFileSync(temporaryPath, serializeLineAttributes(attributes), "utf8");
  renameSync(temporaryPath, filePath);
}

// Merge changes of one line into the stored attributes and write them
export function updateLineAttributes(dataFolder: string, lineId: string, changes: Partial<LineAttributes>): Record<string, LineAttributes> {
  const current = readLineAttributes(dataFolder);
  if (current.error) throw new Error(current.error);
  const attributes = { ...current.attributes };
  attributes[lineId] = { ...(attributes[lineId] ?? defaultLineAttributes), ...changes };
  writeLineAttributes(dataFolder, attributes);
  return attributes;
}
