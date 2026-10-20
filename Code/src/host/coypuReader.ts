// Reads only the karto/dataset.json entry of a .coypu ZIP archive through its central directory
import yauzl from "yauzl";
import type { Entry, ZipFile } from "yauzl";
import { kartoDatasetSchema, supportedSchemaVersion } from "./datasetSchema.ts";
import type { KartoDataset } from "./datasetSchema.ts";

export const kartoEntryName = "karto/dataset.json";

export interface ArchiveProbe {
  hasDataset: boolean;
  changeKey: string;
}

export type ReadResult =
  | { kind: "ok"; dataset: KartoDataset; changeKey: string }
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

// Walk the central directory and return the entry with the given name, or null
function findEntry(zipFile: ZipFile, entryName: string): Promise<Entry | null> {
  return new Promise((resolvePromise, rejectPromise) => {
    zipFile.on("entry", (entry: Entry) => {
      if (entry.fileName === entryName) resolvePromise(entry);
      else zipFile.readEntry();
    });
    zipFile.on("end", () => resolvePromise(null));
    zipFile.on("error", (zipError: Error) => rejectPromise(zipError));
    zipFile.readEntry();
  });
}

// Inflate one entry into a UTF-8 string
function readEntryText(zipFile: ZipFile, entry: Entry): Promise<string> {
  return new Promise((resolvePromise, rejectPromise) => {
    zipFile.openReadStream(entry, (streamError, readStream) => {
      if (streamError || !readStream) {
        rejectPromise(streamError ?? new Error("cannot read entry"));
        return;
      }
      const chunks: Buffer[] = [];
      readStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      readStream.on("end", () => resolvePromise(Buffer.concat(chunks).toString("utf8")));
      readStream.on("error", rejectPromise);
    });
  });
}

// Change key of an entry from its central directory record, cheap and independent of file mtime
function entryChangeKey(entry: Entry): string {
  return `${entry.crc32.toString(16).padStart(8, "0")}-${entry.uncompressedSize}`;
}

// Check whether an archive carries a Karto dataset and compute its change key without inflating anything
export async function probeArchive(filePath: string): Promise<ArchiveProbe> {
  const zipFile = await openArchive(filePath);
  try {
    const entry = await findEntry(zipFile, kartoEntryName);
    return entry ? { hasDataset: true, changeKey: entryChangeKey(entry) } : { hasDataset: false, changeKey: "none" };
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
    const entry = await findEntry(zipFile, kartoEntryName);
    if (!entry) {
      return { kind: "noDataset", message: "archive has no karto/dataset.json (COYPU format v1)", changeKey: "none" };
    }
    const changeKey = entryChangeKey(entry);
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
    return { kind: "ok", dataset: parsed.data, changeKey };
  } catch (readError) {
    return { kind: "invalid", message: `cannot read archive: ${(readError as Error).message}`, changeKey: "invalid" };
  } finally {
    zipFile.close();
  }
}
