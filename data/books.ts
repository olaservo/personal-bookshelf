// The book model: blocks, chapters and books, shared by the loader, the deriver and the reader.

import type { Rights } from "./bundle.js";

export type Block =
  | { type: "heading"; text: string; level?: number; id?: string }
  | { type: "paragraph"; text: string; html?: string }
  | { type: "callout"; tone: "note" | "tip" | "warning" | "sidebar"; title?: string; text: string; html?: string }
  | { type: "quote"; html: string }
  | { type: "list"; html: string }
  | { type: "table"; html: string }
  | { type: "code"; lang: string; code: string; runnable?: boolean }
  | { type: "quiz"; question: string; options: string[]; answer: number; explanation: string; cite?: Cite }
  | { type: "chart"; title: string; unit?: string; series: { label: string; value: number }[] }
  | { type: "figure"; caption: string; src?: string; alt?: string; id?: string; page?: number } // page: 0-based PDF page, for images read on first view
  // Overlay-only blocks (data/overlays/): ours, not the book's.
  | { type: "widget"; name: string; title: string; params?: Record<string, unknown>; cite?: Cite }
  | { type: "tool"; tool: string; title: string; description?: string; fields: ToolField[]; cite?: Cite };

// Where in the book an overlay block comes from, shown under the block and echoed by tools in their output.
export interface Cite { chapter: number; section: string; heading?: string }

export interface ToolField {
  name: string;
  label: string;
  type: "number" | "text" | "select";
  default?: string | number;
  options?: string[];
  min?: number;
  max?: number;
}

export interface Chapter {
  title: string;
  summary: string;
  blocks: Block[];
  // The book chapter this reading unit belongs to.
  part?: { number?: number; title: string; locator?: string };
  // book:<isbn13>/<file>#<id>: the EPUB spine file, or for a PDF the part key (ch05, preface).
  locator?: string;
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  authors: string[];
  year: number;
  pages: number;
  tags: string[];
  accent: string; // cover colour
  sourceUrl?: string; // where the book can be read online, if anywhere
  sourceLabel?: string; // the site's name, for "Read on <label>"
  sourceUrlPerFile?: boolean; // true when <sourceUrl><part-file> opens that chapter (O'Reilly's platform)
  publisher?: { name: string; short?: string }; // short is the form the attribution line uses, "O'Reilly"
  // Earlier ids that still resolve to this book (memory folders, overlay files).
  aliases?: string[];
  // The source file (EPUB or PDF) the locators were resolved against.
  source?: { kind: "epub" | "pdf"; hash: string; date?: string; identifier: string; file?: string };
  // From the bundle's book.json, for the publisher's attribution line.
  rights?: Rights;
  chapters: Chapter[];
}
