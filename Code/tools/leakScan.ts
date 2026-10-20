// Scans every tracked file for credentials, keys and environment files before they can be committed
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const binaryExtensions = new Set([".coypu", ".woff2", ".woff", ".png", ".pdf", ".zip", ".ico", ".jpg"]);
const maxScannedBytes = 4 * 1024 * 1024;

const forbiddenNames: RegExp[] = [
  /^\.env(\..*)?$/i, /\.env$/i, /\.local(\..*)?$/i, /\.(pem|key|p12|pfx|crt|cer|jks|keystore|kdbx)$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)/i, /^\.npmrc$/i, /^\.netrc$/i, /secret/i, /credential/i, /password/i,
];

const contentRules: Array<{ ruleName: string; pattern: RegExp }> = [
  { ruleName: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { ruleName: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { ruleName: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { ruleName: "Slack token", pattern: /\bxox[abpors]-[A-Za-z0-9-]{10,}/ },
  { ruleName: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { ruleName: "Anthropic or OpenAI key", pattern: /\bsk-(ant-)?[A-Za-z0-9_-]{24,}/ },
  { ruleName: "assigned secret", pattern: /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i },
  { ruleName: "credentials in URL", pattern: /[a-z]+:\/\/[^/\s:@"']+:[^/\s@"']+@[^\s"']+/i },
];

interface LeakFinding {
  filePath: string;
  lineNumber: number;
  ruleName: string;
}

// List the files git tracks or would track, so ignored files are never scanned or reported
function listCandidateFiles(): string[] {
  const output = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: repoRoot, encoding: "utf8" });
  return output.split("\n").filter((filePath) => filePath.length > 0);
}

// Report forbidden file names and secret-looking content of one file
function scanFile(relativePath: string): LeakFinding[] {
  const findings: LeakFinding[] = [];
  const fileName = basename(relativePath);
  if (forbiddenNames.some((pattern) => pattern.test(fileName)) && !relativePath.endsWith("tools/leakScan.ts")) {
    findings.push({ filePath: relativePath, lineNumber: 0, ruleName: "forbidden file name" });
  }
  const absolutePath = join(repoRoot, relativePath);
  if (binaryExtensions.has(extname(fileName).toLowerCase())) return findings;
  if (statSync(absolutePath).size > maxScannedBytes) return findings;
  const lines = readFileSync(absolutePath, "utf8").split(/\r?\n/);
  lines.forEach((lineText, index) => {
    for (const rule of contentRules) {
      if (rule.pattern.test(lineText) && !relativePath.endsWith("tools/leakScan.ts")) {
        findings.push({ filePath: relativePath, lineNumber: index + 1, ruleName: rule.ruleName });
      }
    }
  });
  return findings;
}

const findings = listCandidateFiles().flatMap((relativePath) => scanFile(relativePath));
for (const finding of findings) {
  console.error(`${finding.filePath}:${finding.lineNumber} ${finding.ruleName}`);
}
if (findings.length > 0) {
  console.error(`leakScan: ${findings.length} potential leak(s), nothing may be committed until they are removed`);
  process.exit(1);
}
console.log("leakScan: ok, no credentials, keys or env files found");
