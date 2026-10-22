// Enforces the comment convention: English single-line comments only, no block comments
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const codeRoot = fileURLToPath(new URL("..", import.meta.url));
const scannedFolders = ["src", "tools", "tests"];
const scannedExtensions = new Set([".ts", ".js", ".mjs", ".css", ".html", ".py"]);
const skippedFolders = new Set(["node_modules", "dist", ".cache", "exports", "fixtures"]);
const czechLetters = /[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/;
const htmlCommentStart = new RegExp(["<", "!--"].join(""));

interface CommentIssue {
  filePath: string;
  lineNumber: number;
  message: string;
}

// Collect every scannable source file below a folder
function collectFiles(folderPath: string, found: string[]): string[] {
  for (const entryName of readdirSync(folderPath)) {
    if (skippedFolders.has(entryName)) continue;
    const entryPath = join(folderPath, entryName);
    if (statSync(entryPath).isDirectory()) collectFiles(entryPath, found);
    else if (scannedExtensions.has(extname(entryName))) found.push(entryPath);
  }
  return found;
}

// Remove string and template literal contents so comment markers inside them are ignored
function stripStrings(lineText: string): string {
  return lineText.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "\"\"");
}

// Return the comment text of a line for the file type, or null when the line holds no comment
function commentOf(lineText: string, extension: string): string | null {
  const cleanText = stripStrings(lineText);
  if (extension === ".py") {
    const hashIndex = cleanText.indexOf("#");
    return hashIndex >= 0 ? cleanText.slice(hashIndex + 1) : null;
  }
  const slashIndex = cleanText.search(/(^|[^:\\])\/\//);
  if (slashIndex < 0) return null;
  return cleanText.slice(cleanText.indexOf("//", slashIndex) + 2);
}

// Check one file against every comment rule
function checkFile(filePath: string): CommentIssue[] {
  const issues: CommentIssue[] = [];
  const extension = extname(filePath);
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  let previousWasComment = false;
  lines.forEach((lineText, index) => {
    const lineNumber = index + 1;
    const cleanText = stripStrings(lineText);
    if (/\/\*/.test(cleanText) && extension !== ".py") {
      issues.push({ filePath, lineNumber, message: "block comment is not allowed" });
    }
    if (htmlCommentStart.test(cleanText)) {
      issues.push({ filePath, lineNumber, message: "HTML comment is not allowed" });
    }
    const commentText = extension === ".css" || extension === ".html" ? null : commentOf(lineText, extension);
    const isFullLineComment = commentText !== null && /^\s*(\/\/|#)/.test(lineText) && !/^\s*#!/.test(lineText);
    if (commentText !== null && czechLetters.test(commentText)) {
      issues.push({ filePath, lineNumber, message: "comments must be written in English" });
    }
    if (isFullLineComment && previousWasComment) {
      issues.push({ filePath, lineNumber, message: "comments must be a single line" });
    }
    previousWasComment = isFullLineComment;
  });
  return issues;
}

const allIssues = scannedFolders
  .flatMap((folderName) => collectFiles(join(codeRoot, folderName), []))
  .flatMap((filePath) => checkFile(filePath));

for (const issue of allIssues) {
  console.error(`${relative(codeRoot, issue.filePath)}:${issue.lineNumber} ${issue.message}`);
}
if (allIssues.length > 0) {
  console.error(`lintComments: ${allIssues.length} problem(s)`);
  process.exit(1);
}
console.log("lintComments: ok");
