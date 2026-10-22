// Starts the COYPU Karto host on a random port with synthetic data and isolated config and export folders
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writeSyntheticNetwork } from "../../tools/makeSyntheticNetwork.ts";

export const codeFolder = resolve(fileURLToPath(new URL("../..", import.meta.url)));

export interface RunningHost {
  baseUrl: string;
  dataFolder: string;
  exportFolder: string;
  stop: () => Promise<void>;
}

// Start a host process and wait until it prints its address
export async function startHost(): Promise<RunningHost> {
  if (!existsSync(join(codeFolder, "dist/web/studio/index.html")) || !existsSync(join(codeFolder, "dist/embed/kartoEmbed.js"))) {
    throw new Error("Run npm run build before the end to end tests");
  }
  const workFolder = mkdtempSync(join(tmpdir(), "kartoE2e"));
  const dataFolder = join(workFolder, "data");
  const exportFolder = join(workFolder, "exports");
  writeSyntheticNetwork(dataFolder);
  copyFileSync(join(codeFolder, "tests/fixtures/kralupyNeratovice092.coypu"), join(dataFolder, "kralupyNeratovice092.coypu"));
  const child: ChildProcess = spawn(process.execPath, ["src/host/main.ts", "--no-browser", "--data", dataFolder], {
    cwd: codeFolder,
    env: { ...process.env, KARTO_LOCAL_CONFIG: join(workFolder, "karto.local.json"), KARTO_EXPORT_FOLDER: exportFolder },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const baseUrl = await new Promise<string>((resolvePromise, rejectPromise) => {
    let output = "";
    const timer = setTimeout(() => rejectPromise(new Error(`host did not start: ${output}`)), 30000);
    const onData = (chunk: Buffer) => {
      output += chunk.toString();
      const match = /(http:\/\/127\.0\.0\.1:\d+)\/studio\//.exec(output);
      if (match) {
        clearTimeout(timer);
        resolvePromise(match[1] as string);
      }
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);
    child.on("exit", (code) => rejectPromise(new Error(`host exited with ${code}: ${output}`)));
  });
  return {
    baseUrl,
    dataFolder,
    exportFolder,
    stop: () => new Promise((resolvePromise) => {
      child.once("exit", () => resolvePromise());
      child.kill("SIGTERM");
    }),
  };
}
