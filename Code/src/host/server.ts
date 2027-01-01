// Local HTTP host bound to 127.0.0.1: static studio files, JSON API, server-sent events and export endpoints
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, extname, join, normalize, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import type { CompiledNetwork } from "../core/model/types.ts";
import { projectedBasemap } from "./basemapService.ts";
import { codeRoot, loadConfig, resolveConfiguredPath, saveLocalOverrides } from "./config.ts";
import type { KartoConfig } from "./config.ts";
import type { DataCatalog } from "./dataCatalog.ts";
import { crsDefinitions } from "./projection.ts";
import { kartoVersion } from "./version.ts";

const maxBodyBytes = 2 * 1024 * 1024;
const webRoot = resolve(codeRoot, "dist/web");
const fontRoot = resolve(codeRoot, "assets/fonts");

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".pdf": "application/pdf",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

export interface ExportHandlers {
  exportPrint: (format: "pdf" | "png", job: unknown, jobId: string, baseUrl: string) => Promise<{ fileName: string; filePath: string; droppedTimeCount: number }>;
  exportHtml: (preset: unknown, isReportOnly: boolean) => Promise<unknown>;
}

export interface HostServer {
  server: Server;
  baseUrl: string;
  notifyDataChanged: () => void;
  lastHeartbeat: () => number;
  close: () => Promise<void>;
}

// Send a JSON response without any cross-origin headers, gzip compressed for large bodies when accepted
function sendJson(response: ServerResponse, status: number, value: unknown, request?: IncomingMessage): void {
  const body = JSON.stringify(value);
  const headers: Record<string, string> = { "Content-Type": contentTypes[".json"] as string, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (request && body.length > 64 * 1024 && /\bgzip\b/.test(String(request.headers["accept-encoding"] ?? ""))) {
    headers["Content-Encoding"] = "gzip";
    response.writeHead(status, headers);
    response.end(gzipSync(body, { level: 1 }));
    return;
  }
  response.writeHead(status, headers);
  response.end(body);
}

// Read and parse a JSON request body with a size limit
function readJsonBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolvePromise, rejectPromise) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        rejectPromise(new Error("request body too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolvePromise(chunks.length === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (parseError) {
        rejectPromise(parseError);
      }
    });
    request.on("error", rejectPromise);
  });
}

// Serve one file from a root folder, refusing any path that escapes it
function serveFile(response: ServerResponse, root: string, relativePath: string, downloadName?: string): boolean {
  const filePath = normalize(join(root, relativePath));
  if (!filePath.startsWith(root + sep) && filePath !== root) return false;
  if (!existsSync(filePath) || !statSync(filePath).isFile()) return false;
  const headers: Record<string, string> = { "Content-Type": contentTypes[extname(filePath).toLowerCase()] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" };
  if (downloadName) headers["Content-Disposition"] = `attachment; filename="${downloadName.replace(/"/g, "")}"`;
  response.writeHead(200, headers);
  createReadStream(filePath).pipe(response);
  return true;
}

// Studio facing subset of the configuration plus the data folder report
function statePayload(config: KartoConfig, network: CompiledNetwork, dataFolder: string): unknown {
  return {
    version: kartoVersion,
    config: { author: config.author, language: config.language, crsCode: config.crsCode, lod: config.lod, scenario: config.scenario, display: config.display, network: { uncategorizedAs: config.network.uncategorizedAs }, export: config.export },
    crsOptions: crsDefinitions.map((definition) => ({ code: definition.code, name: definition.name })),
    dataFolder,
    files: network.files,
    warnings: network.warnings,
    lineCount: network.lines.length,
    stationCount: network.stations.length,
    contentHash: network.contentHash,
  };
}

// Start the host on a random local port
export async function startHostServer(catalog: DataCatalog, handlers: ExportHandlers, preferredPort = 0): Promise<HostServer> {
  const eventClients = new Set<ServerResponse>();
  const printJobs = new Map<string, unknown>();
  let heartbeat = Date.now();
  let port = 0;

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
    const allowedOrigins = new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
    if (!allowedHosts.has(request.headers.host ?? "")) {
      sendJson(response, 403, { error: "host not allowed" });
      return;
    }
    const origin = request.headers.origin;
    const isWrite = request.method !== "GET" && request.method !== "HEAD";
    if ((origin && !allowedOrigins.has(origin)) || (isWrite && !origin)) {
      sendJson(response, 403, { error: "origin not allowed" });
      return;
    }
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    const path = url.pathname;
    const config = loadConfig();
    const crsCode = url.searchParams.get("crs") ?? config.crsCode;

    if (path === "/") {
      response.writeHead(302, { Location: "/studio/" });
      response.end();
      return;
    }
    if (path === "/api/state" && request.method === "GET") {
      sendJson(response, 200, statePayload(config, await catalog.network(config.crsCode, config.network), catalog.dataFolder));
      return;
    }
    if (path === "/api/network" && request.method === "GET") {
      sendJson(response, 200, await catalog.network(crsCode, config.network), request);
      return;
    }
    if (path === "/api/basemap" && request.method === "GET") {
      sendJson(response, 200, projectedBasemap(crsCode), request);
      return;
    }
    if (path === "/api/heartbeat") {
      heartbeat = Date.now();
      sendJson(response, 200, { ok: true });
      return;
    }
    if (path === "/api/rescan" && request.method === "POST") {
      await catalog.scan();
      sendJson(response, 200, statePayload(config, await catalog.network(config.crsCode, config.network), catalog.dataFolder));
      return;
    }
    if (path === "/api/lineAttributes" && request.method === "POST") {
      const body = (await readJsonBody(request)) as { lineId?: unknown; electrified?: unknown; narrowGauge?: unknown };
      if (typeof body.lineId !== "string") {
        sendJson(response, 400, { error: "lineId is required" });
        return;
      }
      const changes: { electrified?: boolean; narrowGauge?: boolean } = {};
      if (typeof body.electrified === "boolean") changes.electrified = body.electrified;
      if (typeof body.narrowGauge === "boolean") changes.narrowGauge = body.narrowGauge;
      try {
        await catalog.setLineAttributes(body.lineId, changes);
      } catch (updateError) {
        sendJson(response, 400, { error: (updateError as Error).message });
        return;
      }
      sendJson(response, 200, statePayload(config, await catalog.network(config.crsCode, config.network), catalog.dataFolder));
      return;
    }
    if (path === "/api/settings" && request.method === "POST") {
      const body = (await readJsonBody(request)) as Record<string, unknown>;
      const allowedKeys = ["author", "language", "crsCode", "scenario", "display"];
      const overrides = Object.fromEntries(Object.entries(body).filter(([key]) => allowedKeys.includes(key)));
      const updated = saveLocalOverrides(overrides);
      sendJson(response, 200, statePayload(updated, await catalog.network(updated.crsCode, updated.network), catalog.dataFolder));
      return;
    }
    if (path === "/api/events" && request.method === "GET") {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
      response.write("retry: 3000\n\n");
      eventClients.add(response);
      request.on("close", () => eventClients.delete(response));
      return;
    }
    if (path === "/api/printJobs" && request.method === "POST") {
      const id = randomUUID();
      printJobs.set(id, await readJsonBody(request));
      if (printJobs.size > 50) printJobs.delete(printJobs.keys().next().value as string);
      sendJson(response, 200, { id });
      return;
    }
    const jobMatch = /^\/api\/printJobs\/([0-9a-f-]{36})$/.exec(path);
    if (jobMatch && request.method === "GET") {
      const job = printJobs.get(jobMatch[1] as string);
      if (job) sendJson(response, 200, job);
      else sendJson(response, 404, { error: "unknown job" });
      return;
    }
    const exportMatch = /^\/api\/export\/(pdf|png)$/.exec(path);
    if (exportMatch && request.method === "POST") {
      const job = await readJsonBody(request);
      const jobId = randomUUID();
      printJobs.set(jobId, job);
      const result = await handlers.exportPrint(exportMatch[1] as "pdf" | "png", job, jobId, `http://127.0.0.1:${port}`);
      sendJson(response, 200, { fileName: result.fileName, downloadUrl: `/exports/${encodeURIComponent(result.fileName)}`, filePath: result.filePath, droppedTimeCount: result.droppedTimeCount });
      return;
    }
    if ((path === "/api/export/html" || path === "/api/export/htmlReport") && request.method === "POST") {
      const preset = await readJsonBody(request);
      sendJson(response, 200, await handlers.exportHtml(preset, path.endsWith("Report")));
      return;
    }
    if (path.startsWith("/exports/") && request.method === "GET") {
      const fileName = basename(decodeURIComponent(path.slice("/exports/".length)));
      if (serveFile(response, resolveConfiguredPath(config.exportFolder), fileName, url.searchParams.get("download") === "1" ? fileName : undefined)) return;
    }
    if (path.startsWith("/fonts/") && request.method === "GET") {
      if (serveFile(response, fontRoot, basename(path))) return;
    }
    if (request.method === "GET") {
      const relativePath = decodeURIComponent(path).replace(/^\/+/, "");
      const candidate = relativePath.endsWith("/") || relativePath === "studio" || relativePath === "print" ? join(relativePath, "index.html") : relativePath;
      if (serveFile(response, webRoot, candidate)) return;
    }
    sendJson(response, 404, { error: "not found" });
  };

  const server = createServer((request, response) => {
    handle(request, response).catch((handlerError: Error) => {
      if (!response.headersSent) sendJson(response, 500, { error: handlerError.message });
      else response.end();
    });
  });
  await new Promise<void>((resolvePromise) => server.listen(preferredPort, "127.0.0.1", resolvePromise));
  port = (server.address() as AddressInfo).port;
  const keepAlive = setInterval(() => {
    for (const client of eventClients) client.write(": keep-alive\n\n");
  }, 25000);
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    notifyDataChanged: () => {
      for (const client of eventClients) client.write("event: dataChanged\ndata: {}\n\n");
    },
    lastHeartbeat: () => heartbeat,
    close: () => new Promise((resolvePromise) => {
      clearInterval(keepAlive);
      for (const client of eventClients) client.end();
      server.close(() => resolvePromise());
    }),
  };
}
