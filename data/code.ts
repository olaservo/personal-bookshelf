// A book's companion code as MCP resources, code://<isbn13>/<path in repo>. code.json in the bundle
// pins the repo at one commit and records each file's git blob hash. A file is fetched from GitHub at
// that commit on first read, checked against the hash, and cached in CODE_CACHE (default ./cache/code,
// gitignored). Nothing from the repo is committed here. Notebooks come back as markdown and fenced
// code without outputs, other files as one fenced block.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Book } from "./books.js";
import { readCode, type CodeJson } from "./bundle.js";
import { attribution } from "./citations.js";

const CODE_CACHE = process.env.CODE_CACHE ?? path.resolve(import.meta.dirname, "../cache/code");
const LANG: Record<string, string> = { py: "python", ts: "typescript", js: "javascript", mjs: "javascript", go: "go", rs: "rust", java: "java", sh: "bash" };

export const codeUri = (isbn: string, file: string) => `code://${isbn}/${file}`;

export function codeFiles(isbn: string): CodeJson["files"] {
  return readCode(isbn)?.files ?? [];
}

// git's object hash for a blob, which the GitHub tree reports as `sha`.
const blobSha = (bytes: Buffer) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

async function fetchFile(isbn: string, code: CodeJson, file: CodeJson["files"][number]): Promise<Buffer> {
  const cached = path.join(CODE_CACHE, isbn, code.commit, file.path);
  if (fs.existsSync(cached)) {
    const bytes = fs.readFileSync(cached);
    if (blobSha(bytes) === file.blob_sha) return bytes;
  }
  const r = await fetch(`https://raw.githubusercontent.com/${code.repo}/${code.commit}/${file.path}`);
  if (!r.ok) throw new Error(`GitHub returned ${r.status} for ${file.path}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (blobSha(bytes) !== file.blob_sha) throw new Error(`${file.path} does not match the blob hash in code.json`);
  fs.mkdirSync(path.dirname(cached), { recursive: true });
  fs.writeFileSync(cached, bytes);
  return bytes;
}

function notebookCells(raw: string): string[] {
  const ipynb = JSON.parse(raw) as { cells: { cell_type: string; source: string | string[] }[]; metadata?: { kernelspec?: { language?: string } } };
  const lang = ipynb.metadata?.kernelspec?.language ?? "python";
  return ipynb.cells.map((c) => {
    const src = (Array.isArray(c.source) ? c.source.join("") : c.source).trim();
    if (!src) return "";
    return c.cell_type === "code" ? "```" + lang + "\n" + src + "\n```" : src;
  }).filter(Boolean);
}

export async function codeMarkdown(book: Book, filePath: string): Promise<string | undefined> {
  const code = readCode(book.id);
  const file = code?.files.find((n) => n.path === filePath);
  if (!code || !file) return undefined;
  const raw = (await fetchFile(book.id, code, file)).toString("utf-8");
  const ext = filePath.split(".").pop()!;
  const body = ext === "ipynb" ? notebookCells(raw) : ["```" + (LANG[ext] ?? "") + "\n" + raw.trimEnd() + "\n```"];
  return [
    `# ${file.path}`,
    "",
    `Chapter ${file.chapter} code from https://github.com/${code.repo} at ${code.commit}${code.license ? ` (${code.license} license)` : " (no license file)"}.${ext === "ipynb" ? " Outputs are left out." : ""} Use of this code follows ${code.license ? "that license and " : ""}the book's Using Code Examples section (\`${code.permission.locator}\`). Quote it with attribution.`,
    ...(book.rights ? ["", attribution(book)] : []),
    "",
    ...body.flatMap((c) => [c, ""]),
  ].join("\n");
}
