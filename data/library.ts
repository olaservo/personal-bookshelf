// The shelf: books read from their EPUB or PDF files, with summaries, overlays and trusted extensions
// from each book's bundle in books/<isbn>/. Book text never leaves this machine. Source files are found
// in BOOKS_DIR (default ./books, *.epub and *.pdf gitignored). A catalog book whose file is missing
// shows as a stub that says where to put it.

import fs from "node:fs/promises";
import path from "node:path";
import type { Book } from "./books.js";
import { readBookJson, readIndex, readOverlays, type Extension } from "./bundle.js";
import { loadSourceBook, readSourceMeta, SOURCE_FILE, type SourceMeta } from "./source.js";
import { applyOverlays } from "./overlays.js";
import { loadExtensions } from "./trust.js";

const BOOKS_DIR = process.env.BOOKS_DIR ?? path.resolve(import.meta.dirname, "../books");

export interface CatalogEntry {
  isbn: string; // canonical ISBN-13, the book id
  title: string;
  authors: string[];
  opfIdentifier?: string; // set when the EPUB's dc:identifier is not this edition's ISBN
  aliases: string[];
  accent: string;
  tags: string[];
  pages: number;
  publisher: { name: string; short: string }; // short is the form the attribution line uses
  // Where the book can be read online. perFile: <url><part-file> opens that chapter.
  link?: { url: string; label: string; perFile?: boolean };
}

const OREILLY = { name: "O'Reilly Media, Inc.", short: "O'Reilly" };

export const catalog: CatalogEntry[] = [
  {
    isbn: "9781098119065",
    title: "Designing Data-Intensive Applications",
    authors: ["Martin Kleppmann", "Chris Riccomini"],
    // The 2e EPUB (2026-02-18) still carries the first edition's ISBN in the OPF. Its copyright page has this one.
    opfIdentifier: "9781449373320",
    aliases: ["ddia-2e"],
    accent: "#302F2A",
    tags: ["Databases", "Distributed systems"],
    pages: 668,
    publisher: OREILLY,
    link: { url: "https://learning.oreilly.com/library/view/-/9781098119058/", label: "O'Reilly", perFile: true },
  },
  {
    isbn: "9798341639553",
    title: "AI Agents with MCP",
    authors: ["Kyle Stratis"],
    aliases: ["ai-agents-with-mcp"],
    accent: "#1F5F8B",
    tags: ["MCP", "AI agents"],
    pages: 275,
    publisher: OREILLY,
    link: { url: "https://learning.oreilly.com/library/view/-/9798341639546/", label: "O'Reilly", perFile: true },
  },
  {
    isbn: "9798341666931",
    title: "AI Agents: The Definitive Guide",
    authors: ["Nicole Koenigstein"],
    aliases: ["ai-agents-definitive-guide"],
    accent: "#6B3A5B",
    tags: ["AI agents", "Evaluation"],
    pages: 354,
    publisher: OREILLY,
    link: { url: "https://learning.oreilly.com/library/view/-/0642572247775/", label: "O'Reilly", perFile: true },
  },
  {
    isbn: "9781806025831",
    title: "MCP Engineering Handbook",
    authors: ["Peder Holdgaard Pedersen"],
    aliases: ["mcp-engineering-handbook"],
    accent: "#2E6B4F",
    tags: ["MCP", "Engineering"],
    pages: 470,
    publisher: { name: "Packt Publishing Ltd.", short: "Packt" },
    // The eBook's page. The PDF's copyright page prints the print ISBN.
    link: { url: "https://www.packtpub.com/en-us/product/mcp-engineering-handbook-9781806025824", label: "Packt" },
  },
];

// Old id -> ISBN, for memory folders and tool calls that still use the old ids.
export const aliases: Record<string, string> = Object.fromEntries(catalog.flatMap((c) => c.aliases.map((a) => [a, c.isbn])));

export function canonicalId(id: string): string {
  return aliases[id] ?? id;
}

export interface Library { books: Book[]; extensions: Extension[] }

let cache: Promise<Library> | undefined;

export function getLibrary(): Promise<Library> {
  cache ??= load();
  return cache;
}

export async function getBooks(): Promise<Book[]> {
  return (await getLibrary()).books;
}

async function load(): Promise<Library> {
  const out: Book[] = [];
  const extensions: Extension[] = [];
  const sources = await findSources();
  const replace = (book: Book) => {
    const i = out.findIndex((b) => b.id === book.id || book.aliases?.includes(b.id));
    if (i >= 0) out[i] = book; else out.push(book);
  };
  const add = async (book: Book, from: string) => {
    const loaded = await loadExtensions(book.id);
    for (const e of loaded.extensions) {
      if (extensions.some((x) => x.name === e.name)) console.error(`[bookshelf] ${book.id}: extension ${e.name} already loaded from another bundle; skipped`);
      else extensions.push(e);
    }
    const { applied, missed } = applyOverlays(book, readOverlays(book.id), (name) => extensions.some((e) => e.name === name));
    replace(book);
    console.error(`[bookshelf] loaded "${book.title}" (${book.chapters.length} units, ${applied} overlays, ${loaded.extensions.length} extensions) from ${from}`);
    for (const m of missed) console.error(`[bookshelf] ${book.id}: overlay anchor not found: ${m}`);
    if (loaded.untrusted.length) console.error(`[bookshelf] ${book.id}: not on the trust list, not loaded: ${loaded.untrusted.join(", ")} (npm run trust -- ${book.id})`);
  };

  for (const entry of catalog) {
    const meta = sources.find((m) => m.isbn === entry.isbn || (entry.opfIdentifier && m.identifier === entry.opfIdentifier));
    if (!meta) {
      console.error(`[bookshelf] ${entry.isbn}: no EPUB or PDF found in ${BOOKS_DIR}`);
      replace(stub(entry));
      continue;
    }
    try {
      if (meta.isbn !== entry.isbn) console.error(`[bookshelf] ${path.basename(meta.file)}: OPF identifier ${meta.identifier}, using catalog ISBN ${entry.isbn}`);
      const { book } = await loadSourceBook({ file: meta.file, isbn: entry.isbn, title: entry.title, authors: entry.authors, aliases: entry.aliases, accent: entry.accent, tags: entry.tags, pages: entry.pages, sourceUrl: entry.link?.url });
      applyCatalog(book, entry);
      applyBundle(book);
      await add(book, meta.file);
    } catch (err) {
      console.error(`[bookshelf] ${entry.isbn}: not loaded (${(err as Error).message})`);
      replace(stub(entry));
    }
  }

  // Files with no catalog entry open with defaults.
  for (const meta of sources) {
    if (!meta.isbn || out.some((b) => b.id === meta.isbn || b.source?.hash === meta.hash)) continue;
    if (catalog.some((c) => c.opfIdentifier === meta.identifier)) continue;
    try {
      const { book } = await loadSourceBook({ file: meta.file, isbn: meta.isbn });
      if (meta.publisher) book.publisher = { name: meta.publisher };
      applyBundle(book);
      await add(book, meta.file);
    } catch (err) {
      console.error(`[bookshelf] ${path.basename(meta.file)}: not loaded (${(err as Error).message})`);
    }
  }
  return { books: out, extensions };
}

function applyCatalog(book: Book, entry: CatalogEntry): void {
  book.publisher = entry.publisher;
  if (entry.link) { book.sourceUrl = entry.link.url; book.sourceLabel = entry.link.label; book.sourceUrlPerFile = entry.link.perFile; }
}

function stub(entry: CatalogEntry): Book {
  const text = `The EPUB or PDF for this book was not found. Put your copy in ${BOOKS_DIR} and restart the server.`;
  return {
    id: entry.isbn,
    aliases: entry.aliases,
    title: entry.title,
    authors: entry.authors,
    year: new Date().getFullYear(),
    pages: entry.pages,
    tags: entry.tags,
    accent: entry.accent,
    publisher: entry.publisher,
    sourceUrl: entry.link?.url,
    sourceLabel: entry.link?.label,
    chapters: [{ title: "Book file not found", summary: text, blocks: [{ type: "heading", text: entry.title }, { type: "callout", tone: "note", text }] }],
  };
}

async function findSources(): Promise<SourceMeta[]> {
  const out: SourceMeta[] = [];
  let files: string[];
  try { files = (await fs.readdir(BOOKS_DIR)).filter((f) => SOURCE_FILE.test(f)); } catch { return out; }
  for (const f of files) {
    try {
      const meta = await readSourceMeta(path.join(BOOKS_DIR, f));
      if (!out.some((m) => m.hash === meta.hash)) out.push(meta);
    } catch (err) {
      console.error(`[bookshelf] ${f}: not a book file we can read (${(err as Error).message})`);
    }
  }
  return out;
}

// Summaries from the book's bundle (books/<isbn>/index.md). A chapter's first unit shows the chapter
// entry, other units their own. Units without an entry keep the loader's first-paragraph summary,
// which stays local.
function applyBundle(book: Book): void {
  const bj = readBookJson(book.id);
  if (!bj) return;
  book.rights = bj.metadata.rights;
  book.publisher ??= bj.metadata.publisher ? { name: bj.metadata.publisher } : undefined;
  if (bj.source.hash !== book.source?.hash) console.error(`[bookshelf] ${book.id}: bundle was derived from source ${bj.source.hash.slice(0, 12)}, this file is ${book.source?.hash.slice(0, 12)}; applying entries that still resolve`);
  const byLocator = new Map(readIndex(book.id).map((e) => [e.locator, e]));
  const seen = new Set<string>();
  for (const c of book.chapters) {
    const first = c.part?.locator ? !seen.has(c.part.locator) : false;
    const e = (first ? byLocator.get(c.part!.locator!) : undefined) ?? byLocator.get(c.locator!);
    if (c.part?.locator) seen.add(c.part.locator);
    if (e) c.summary = e.summary;
  }
}
