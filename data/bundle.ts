// A bundle is one book edition's derived content, committed under books/<isbn13>/ with no book text
// inside. book.json holds the metadata, the unit list and the derivation record; index.md holds the
// layer 1 summaries, one entry per chapter or unit, each keyed by locator; overlays/*.json hold the
// interactive blocks; extensions/*.ts hold rule tools. See ARCHITECTURE.md.

import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import type { Block } from "./books.js";

export const BUNDLES_DIR = process.env.BUNDLES_DIR ?? path.resolve(import.meta.dirname, "../books");

export type Origin = "publisher" | "author" | "community" | "reader";

export interface FileRecord { file: string; sha256: string }

export interface DerivationStep {
  step: "ingest" | "summarize" | "author" | "code";
  at: string;
  by: string | { tool: string; version: string } | { model: string; prompt_sha256: string };
  inputs: (FileRecord | { source: string })[];
  outputs: FileRecord[];
  note?: string;
}

// From the book's copyright page. `isbn` is hyphenated as the book prints it.
// `license` is the reuse terms the copyright page states, such as "All rights reserved".
export interface Rights { copyright_year: number; copyright_holder: string; isbn: string; license?: string }

export interface BookJson {
  // Bundles written before the rename carry "oreilly-bookshelf/bundle@0". The format is the same.
  format: "personal-bookshelf/bundle@0" | "oreilly-bookshelf/bundle@0";
  isbn: string;
  origin: Origin;
  authored_by?: string; // unsigned claim until the bundle carries a CAWG identity assertion
  license: string;
  metadata: { title: string; authors: string[]; publisher?: string; date?: string; language?: string; rights?: Rights };
  source: { kind?: "epub" | "pdf"; hash: string; date?: string; identifier: string; signed: false };
  policy: {
    source: "assumed" | "publisher"; basis: string; permitted: string[]; not_permitted: string[]; verbatim_limit_words: number;
    // The companion repo's example code, under the permission the book states for it. The word limit does not apply to code.
    code?: { source: "publisher"; basis: string; permitted: string[]; not_permitted: string[] };
  };
  chapters: { locator: string; number?: number; title: string; units: { locator: string; title: string; hash: string }[] }[];
  derivation: DerivationStep[];
}

export interface IndexEntry {
  locator: string; // book:<isbn13> for the book itself, else a chapter or unit locator
  title: string;
  by: string;
  at: string;
  summary: string;
}

export function bundleDir(isbn: string): string {
  return path.join(BUNDLES_DIR, isbn);
}

export function readBookJson(isbn: string): BookJson | undefined {
  const f = path.join(bundleDir(isbn), "book.json");
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf-8")) as BookJson) : undefined;
}

export function readIndex(isbn: string): IndexEntry[] {
  const f = path.join(bundleDir(isbn), "index.md");
  return fs.existsSync(f) ? parseIndex(fs.readFileSync(f, "utf-8")) : [];
}

// index.md: after the frontmatter, each entry is a heading, then a line naming its locator, author
// and date, then the summary paragraphs.
//
//   ## 1. Agentic AI and MCP
//   `book:9798341639553/ch01.html#ch01` · claude · 2026-09-23
//
//   Book chapter 1 is the orientation chapter ...
export function parseIndex(md: string): IndexEntry[] {
  const body = md.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "");
  const entries: IndexEntry[] = [];
  for (const chunk of body.split(/\n(?=#{1,2} )/)) {
    const m = chunk.match(/^#{1,2} (.+)\n`(book:[^`]+)` · ([^·\n]+) · ([^\n]+)\n\n([\s\S]*)$/);
    if (m) entries.push({ title: m[1].trim(), locator: m[2], by: m[3].trim(), at: m[4].trim(), summary: m[5].trim() });
  }
  return entries;
}

export function renderIndex(book: BookJson, entries: IndexEntry[]): string {
  const [first, ...rest] = entries;
  const entry = (e: IndexEntry, level: string) => `${level} ${e.title}\n\`${e.locator}\` · ${e.by} · ${e.at}\n\n${e.summary}\n`;
  return [
    "---",
    `isbn: "${book.isbn}"`,
    `source_hash: ${book.source.hash}`,
    `license: ${book.license}`,
    "---",
    "",
    first ? entry(first, "#") : `# ${book.metadata.title}\n`,
    ...rest.map((e) => entry(e, "##")),
  ].join("\n");
}

/* ---------- layer 2 and 3 ---------- */

// Where in the book an artifact comes from: a locator, and a display label that is never the key.
export interface Source { locator: string; covers: string }

// An interactive block inserted at the end of the run of text under the heading `anchor` names (or
// at the start of it), or under a unit's first heading when `anchor` is the unit's own locator.
export interface Overlay {
  anchor: string;
  position?: "start" | "end";
  sources: Source[];
  block: Block;
}

// The book's companion code repo, pinned to one commit. Written by `derive code`. The code is not in
// the bundle: the server fetches each file at the commit and checks it against `blob_sha` (git's hash).
export interface CodeJson {
  repo: string; // owner/name on GitHub
  commit: string;
  license: string | null; // SPDX id GitHub reports, or null when the repo has no license file
  permission: Source; // the book section that states what readers may do with the code
  files: { chapter: number; path: string; blob_sha: string; size: number }[];
}

export function readCode(isbn: string): CodeJson | undefined {
  const f = path.join(bundleDir(isbn), "code.json");
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf-8")) as CodeJson) : undefined;
}

export function readOverlays(isbn: string): Overlay[] {
  const dir = path.join(bundleDir(isbn), "overlays");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")) as Overlay[]);
}

// A rule from the book as a tool. Each file in extensions/ default-exports one. It is code, so the
// server runs it only when the file's hash is on the reader's trust list (trust.json).
export interface Extension<S extends z.ZodObject = z.ZodObject> {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  sources: Source[];
  run(args: z.infer<S>): ExtensionResult;
}

export interface ExtensionResult {
  text: string;
  data: Record<string, unknown>;
  sources: string[]; // locators, from the extension's sources, that this answer drew on
  isError?: boolean;
}

export function extensionFiles(isbn: string): string[] {
  const dir = path.join(bundleDir(isbn), "extensions");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".ts")).sort().map((f) => path.join(dir, f)) : [];
}
