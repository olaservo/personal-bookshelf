// A book's source file, EPUB or PDF. The loader and the deriver go through here so neither cares
// which format a book came in.

import path from "node:path";
import type { Block, Book } from "./books.js";
import type { Rights } from "./bundle.js";
import { loadEpubBook, readEpubMeta, readRights } from "./epub-book.js";
import { loadFigures, loadPdfBook, readPdfMeta, readPdfRights } from "./pdf-book.js";

export const SOURCE_FILE = /\.(epub|pdf)$/i;

export interface SourceMeta {
  file: string;
  kind: "epub" | "pdf";
  hash: string;
  identifier: string;
  isbn?: string;
  title: string;
  authors: string[];
  date?: string;
  publisher?: string;
  language?: string;
}

export interface SourceOptions {
  file: string;
  isbn: string;
  title?: string;
  authors?: string[];
  aliases?: string[];
  accent?: string;
  tags?: string[];
  pages?: number;
  sourceUrl?: string;
}

const kindOf = (file: string) => (path.extname(file).toLowerCase() === ".pdf" ? "pdf" : "epub");

export async function readSourceMeta(file: string): Promise<SourceMeta> {
  return kindOf(file) === "pdf" ? { kind: "pdf", ...(await readPdfMeta(file)) } : { kind: "epub", ...(await readEpubMeta(file)) };
}

export async function loadSourceBook(src: SourceOptions): Promise<{ book: Book; meta: SourceMeta }> {
  if (kindOf(src.file) === "pdf") {
    const { book, meta } = await loadPdfBook(src);
    book.source!.file = src.file;
    return { book, meta: { kind: "pdf", ...meta } };
  }
  const { book, meta } = await loadEpubBook(src);
  if (src.title) book.title = src.title;
  if (src.authors) book.authors = src.authors;
  book.source!.file = src.file;
  return { book, meta: { kind: "epub", ...meta } };
}

export async function readSourceRights(file: string, isbn13: string): Promise<Rights | undefined> {
  return kindOf(file) === "pdf" ? readPdfRights(file, isbn13) : readRights(file, isbn13);
}

// Work a unit needs before it is shown. PDF figures are read from the page on first view.
export async function prepareUnit(book: Book, blocks: Block[]): Promise<void> {
  if (book.source?.kind === "pdf" && book.source.file) await loadFigures(book.source.file, blocks);
}
