// Finds an installed Chromium based browser: configured path, Edge, Chrome or a local Playwright Chromium
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Candidate executables in order of preference for the current platform
function candidatePaths(): string[] {
  const candidates: string[] = [];
  if (process.platform === "win32") {
    const programFiles = [process.env["ProgramFiles(x86)"], process.env["ProgramFiles"], process.env["LOCALAPPDATA"]].filter((value): value is string => Boolean(value));
    for (const root of programFiles) candidates.push(join(root, "Microsoft", "Edge", "Application", "msedge.exe"));
    for (const root of programFiles) candidates.push(join(root, "Google", "Chrome", "Application", "chrome.exe"));
  } else if (process.platform === "darwin") {
    candidates.push("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium");
  } else {
    candidates.push("/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
    const playwrightRoot = process.env["PLAYWRIGHT_BROWSERS_PATH"] ?? "/opt/pw-browsers";
    if (existsSync(playwrightRoot)) {
      for (const folderName of readdirSync(playwrightRoot).sort().reverse()) {
        if (/^chromium-\d+$/.test(folderName)) candidates.push(join(playwrightRoot, folderName, "chrome-linux", "chrome"));
      }
    }
  }
  return candidates;
}

// Absolute path of the browser to use, or undefined when none is installed
export function resolveBrowserExecutable(configuredPath = ""): string | undefined {
  const explicit = configuredPath || process.env["KARTO_BROWSER"] || "";
  if (explicit && existsSync(explicit)) return explicit;
  return candidatePaths().find((candidate) => existsSync(candidate));
}
