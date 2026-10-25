// Reads the karto/dataset.json entry of a .coypu ZIP archive and the travel time parts of its project.json
import yauzl from "yauzl";
import type { Entry, ZipFile } from "yauzl";
import { kartoDatasetSchema, supportedSchemaVersion } from "./datasetSchema.ts";
import type { KartoDataset } from "./datasetSchema.ts";
import { createProjectScanner, projectEntryName, projectExtractOf } from "./coypuProject.ts";
import type { ProjectExtract } from "./coypuProject.ts";

export const kartoEntryName = "karto/dataset.json";

export interface ArchiveProbe {
  hasDataset: boolean;
  changeKey: string;
}

export type ReadResult =
  | { kind: "ok"; dataset: KartoDataset; project: ProjectExtract | null; projectError: string; changeKey: string }
  | { kind: "noDataset"; message: string; changeKey: string }
  | { kind: "invalid"; message: string; changeKey: string };

// Open a ZIP archive without reading any entry data
function openArchive(filePath: string): Promise<ZipFile> {
  return new Promise((resolvePromise, rejectPromise) => {
    yauzl.open(filePath, { lazyEntries: true, autoClose: false }, (openError, zipFile) => {
      if (openError || !zipFile) rejectPromise(openError ?? new Error("cannot open archive"));
      else resolvePromise(zipFile);
    });
  });
}

// Walk the central directory and return the entries with the given names that exist
function findEntries(zipFile: ZipFile, entryNames: readonly string[]): Promise<Map<string, Entry>> {
  return new Promise((resolvePromise, rejectPromise) => {
    const found = new Map<string, Entry>();
    zipFile.on("entry", (entry: Entry) => {
      if (entryNames.includes(entry.fileName)) found.set(entry.fileName, entry);
      if (found.size === entryNames.length) resolvePromise(found);
      else zipFile.readEntry();
    });
    zipFile.on("end", () => resolvePromise(found));
    zipFile.on("error", (zipError: Error) => rejectPromise(zipError));
    zipFile.readEntry();
  });
}

// Feed the inflated bytes of one entry to a consumer
function streamEntry(zipFile: ZipFile, entry: Entry, onChunk: (chunk: Buffer) => void): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    zipFile.openReadStream(entry, (streamError, readStream) => {
      if (streamError || !readStream) {
        rejectPromise(streamError ?? new Error("cannot read entry"));
        return;
      }
      readStream.on("data", (chunk: Buffer) => {
        try {
          onChunk(chunk);
        } catch (consumerError) {
          readStream.destroy();
          rejectPromise(consumerError);
        }
      });
      readStream.on("end", () => resolvePromise());
      readStream.on("error", rejectPromise);
    });
  });
}

// Inflate one entry into a UTF-8 string
async function readEntryText(zipFile: ZipFile, entry: Entry): Promise<string> {
  const chunks: Buffer[] = [];
  await streamEntry(zipFile, entry, (chunk) => chunks.push(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

// Travel time extract of project.json, scanned as it inflates so even very large projects stay cheap in memory
async function readProjectExtract(zipFile: ZipFile, entry: Entry): Promise<ProjectExtract> {
  const scanner = createProjectScanner();
  await streamEntry(zipFile, entry, (chunk) => scanner.feed(chunk));
  return projectExtractOf(scanner.finish());
}

// Change key of an entry from its central directory record, cheap and independent of file mtime
function entryChangeKey(entry: Entry): string {
  return `${entry.crc32.toString(16).padStart(8, "0")}-${entry.uncompressedSize}`;
}

// Change key of the dataset together with the project entry, whose unrounded times and classical runs Karto also reads
function archiveChangeKey(entries: ReadonlyMap<string, Entry>): string {
  const dataset = entries.get(kartoEntryName);
  if (!dataset) return "none";
  const project = entries.get(projectEntryName);
  return project ? `${entryChangeKey(dataset)}+${entryChangeKey(project)}` : entryChangeKey(dataset);
}

// Check whether an archive carries a Karto dataset and compute its change key without inflating anything
export async function probeArchive(filePath: string): Promise<ArchiveProbe> {
  const zipFile = await openArchive(filePath);
  try {
    const entries = await findEntries(zipFile, [kartoEntryName, projectEntryName]);
    return { hasDataset: entries.has(kartoEntryName), changeKey: archiveChangeKey(entries) };
  } finally {
    zipFile.close();
  }
}

// Format the first validation issues of a dataset as a short readable message
function describeIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): string {
  return issues
    .slice(0, 3)
    .map((issue) => `${issue.path.map(String).join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

// Read, parse and validate the Karto dataset of one .coypu archive
export async function readCoypuArchive(filePath: string): Promise<ReadResult> {
  let zipFile: ZipFile;
  try {
    zipFile = await openArchive(filePath);
  } catch (openError) {
    return { kind: "invalid", message: `not a .coypu archive: ${(openError as Error).message}`, changeKey: "invalid" };
  }
  try {
    const entries = await findEntries(zipFile, [kartoEntryName, projectEntryName]);
    const entry = entries.get(kartoEntryName);
    if (!entry) {
      return { kind: "noDataset", message: "archive has no karto/dataset.json (COYPU format v1)", changeKey: "none" };
    }
    const changeKey = archiveChangeKey(entries);
    const text = await readEntryText(zipFile, entry);
    let rawValue: unknown;
    try {
      rawValue = JSON.parse(text);
    } catch (parseError) {
      return { kind: "invalid", message: `dataset is not valid JSON: ${(parseError as Error).message}`, changeKey };
    }
    const parsed = kartoDatasetSchema.safeParse(rawValue);
    if (!parsed.success) {
      return { kind: "invalid", message: `dataset does not match the schema: ${describeIssues(parsed.error.issues)}`, changeKey };
    }
    if (parsed.data.schemaVersion > supportedSchemaVersion) {
      return { kind: "invalid", message: `dataset schema ${parsed.data.schemaVersion} is newer than supported ${supportedSchemaVersion}`, changeKey };
    }
    const projectEntry = entries.get(projectEntryName);
    let project: ProjectExtract | null = null;
    let projectError = "";
    if (projectEntry) {
      try {
        project = await readProjectExtract(zipFile, projectEntry);
      } catch (projectReadError) {
        projectError = `project.json could not be read, times are shown as rounded in the dataset: ${(projectReadError as Error).message}`;
      }
    }
    return { kind: "ok", dataset: parsed.data, project, projectError, changeKey };
  } catch (readError) {
    return { kind: "invalid", message: `cannot read archive: ${(readError as Error).message}`, changeKey: "invalid" };
  } finally {
    zipFile.close();
  }
}
