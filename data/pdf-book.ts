// Loads a tagged PDF into the Book shape. The PDF is read in place and never copied. Structure comes
// from the PDF's structure tree (H1-H6, P, L, Table, Figure, Link), so only tagged PDFs load. A large
// H1 starts a part (a chapter, the preface), a body-size H1 starts a reading unit, and deeper headings
// stay inside their unit. Units and headings are addressed by the publisher's named destinations where
// a link reaches them, else by a slug: book:<isbn13>/<part-key>#<id>, for example
// book:9781806025831/ch05#h1_105.

import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { Block, Book, Chapter } from "./books.js";
import type { Rights } from "./bundle.js";
import { firstParagraph, locator } from "./epub-book.js";

export interface PdfSource {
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

export interface PdfMeta {
  file: string;
  hash: string;
  identifier: string; // the ISBN as the copyright page prints it, else the file hash
  isbn?: string;
  title: string;
  authors: string[];
  date?: string;
  publisher?: string;
  language?: string;
}

// Parts left out of the reader: title pages, lists, the index and publisher marketing.
const SKIP = /^(table of contents|contents|contributors|about the (author|reviewer)s?|index|other books you may enjoy|why subscribe\??|copyright|dedication|get in touch|share your thoughts|free benefits with your book|how to unlock|join us on discord!?|unlock (your|this book)\b.*)$/i;

interface Item { str: string; font: string; size: number; x: number; y: number; w: number; eol: boolean }
interface Annot { url?: string; dest?: string }
interface Node { role?: string; type?: string; id?: string; alt?: string; children?: Node[] }

// A block before it is placed in a unit, with where it sits in the PDF.
type RawBody = { kind: "heading"; level: number; text: string; size: number; id?: string } | { kind: "block"; block: Block };
type Raw = { page: number; y: number; top: number } & RawBody;

interface Parsed {
  doc: PDFDocumentProxy;
  hash: string;
  raws: Raw[];
  destPos: Map<string, { page: number; y: number }>;
  bodySize: number;
}

const docs = new Map<string, Promise<Parsed>>();

async function openPdf(file: string): Promise<{ doc: PDFDocumentProxy; hash: string; close: () => Promise<void> }> {
  const buf = await fs.readFile(file);
  const task = getDocument({ data: new Uint8Array(buf), verbosity: 0, fontExtraProperties: true, useSystemFonts: false });
  return { doc: await task.promise, hash: createHash("sha256").update(buf).digest("hex"), close: () => task.destroy() };
}

/** Hash, ISBN and title from the first pages, without parsing the whole book. */
export async function readPdfMeta(file: string): Promise<PdfMeta> {
  const { doc, hash, close } = await openPdf(file);
  try {
    const front: string[] = [];
    for (let p = 1; p <= Math.min(12, doc.numPages); p++) front.push(await pageText(await doc.getPage(p)));
    const text = front.join("\n");
    const printed = text.match(/ISBN[:\s]*(97[89][\d-]{10,14}\d)/)?.[1];
    const info = (await doc.getMetadata()).info as Record<string, string | undefined>;
    const date = info.CreationDate?.match(/^D:(\d{4})(\d{2})(\d{2})/)?.slice(1, 4).join("-");
    const outline = await doc.getOutline();
    return {
      file,
      hash,
      identifier: printed ?? `sha256:${hash}`,
      isbn: printed?.replace(/-/g, ""),
      title: outline?.[0]?.title?.trim() || info.Title || "",
      authors: info.Author ? info.Author.split(/,\s*|\s+and\s+/).filter(Boolean) : [],
      date,
      publisher: text.match(/Published by ([^\n.]+?)(?: Ltd)?\.?\s/)?.[1]?.trim(),
      language: ((await doc.getMetadata()).info as { Language?: string }).Language,
    };
  } finally {
    await close();
  }
}

/** Copyright year and holder from the copyright page, and the ISBN as the book prints it. */
export async function readPdfRights(file: string, isbn13: string): Promise<Rights | undefined> {
  const { doc, close } = await openPdf(file);
  try {
    for (let p = 1; p <= Math.min(12, doc.numPages); p++) {
      const t = await pageText(await doc.getPage(p));
      const m = t.match(/Copyright\s*(?:©|\(c\))\s*(\d{4})\s+([^\n.]+)/i);
      if (!m) continue;
      const isbn = [...t.matchAll(/97[89][\d-]{10,14}\d/g)].map((x) => x[0]).find((s) => s.replace(/-/g, "") === isbn13) ?? isbn13;
      return { copyright_year: Number(m[1]), copyright_holder: m[2].replace(/\s+All rights reserved.*$/i, "").trim(), isbn, ...(/All\s+rights\s+reserved/i.test(t) ? { license: "All rights reserved" } : {}) };
    }
    return undefined;
  } finally {
    await close();
  }
}

async function pageText(page: PDFPageProxy): Promise<string> {
  const tc = await page.getTextContent();
  return tc.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
}

export async function loadPdfBook(src: PdfSource): Promise<{ book: Book; meta: PdfMeta }> {
  const meta = await readPdfMeta(src.file);
  const parsed = await parse(src.file);
  const { raws, destPos, bodySize } = parsed;
  const isbn = src.isbn;

  // Parts and units. A large H1 starts a part; a bare number just before it is the chapter label.
  const isPart = (r: Raw) => r.kind === "heading" && r.level === 1 && r.size >= bodySize * 1.8;
  const chapters: Chapter[] = [];
  const unitPos: { page: number; y: number; unit: number }[] = [];
  const slugs = new Set<string>();
  const title = src.title ?? meta.title;
  let i = 0;
  while (i < raws.length && !isPart(raws[i])) i++;
  while (i < raws.length) {
    let number: number | undefined;
    let head = raws[i] as Extract<Raw, { kind: "heading" }>;
    const label = head.text.match(/^(?:chapter\s+)?(\d+)$/i);
    if (label && i + 1 < raws.length && isPart(raws[i + 1])) {
      number = Number(label[1]);
      const l = head;
      head = raws[++i] as Extract<Raw, { kind: "heading" }>;
      head.id ??= l.id;
      if (l.page === head.page) head.top = Math.max(head.top, l.top);
    }
    let j = i + 1;
    while (j < raws.length && !isPart(raws[j])) j++;
    const body = raws.slice(i, j);
    i = j;
    const partTitle = clean(head.text);
    if (SKIP.test(partTitle) || partTitle === title || body.length < 2) continue;

    const key = number ? `ch${String(number).padStart(2, "0")}` : slug(partTitle).slice(0, 40);
    const idOf = (h: Extract<Raw, { kind: "heading" }>) => {
      if (h.id) return h.id;
      let s = `s-${slug(h.text).slice(0, 48)}`;
      for (let n = 2; slugs.has(`${key}#${s}`); n++) s = `${s.replace(/-\d+$/, "")}-${n}`;
      slugs.add(`${key}#${s}`);
      return (h.id = s);
    };
    const part = { number, title: partTitle, locator: locator(isbn, key, idOf(head)) };

    // Split at body-size H1s.
    const units: { head: Extract<Raw, { kind: "heading" }>; raws: Raw[] }[] = [{ head, raws: [] }];
    for (const r of body) {
      if (r.kind === "heading" && r.level === 1 && r !== head) units.push({ head: r, raws: [r] });
      else units.at(-1)!.raws.push(r);
    }
    if (units.length > 1 && units[0].raws.every((r) => r === head || (r.kind === "block" && r.block.type === "heading"))) {
      units[1].raws.unshift(...units[0].raws);
      units.shift();
    }
    for (const u of units) {
      if (u.head !== head && SKIP.test(clean(u.head.text))) continue;
      const index = chapters.length;
      const blocks: Block[] = [];
      for (const r of u.raws) {
        if (r.kind === "heading") {
          const level = r === head ? 1 : Math.min(r.level + 1, 4);
          blocks.push({ type: "heading", text: clean(r.text), level, id: idOf(r) });
        } else blocks.push(r.block);
      }
      const at = u.raws[0] ?? u.head;
      unitPos.push({ page: at.page, y: at.top, unit: index });
      chapters.push({ title: clean(u.head.text), summary: "", blocks, part, locator: locator(isbn, key, idOf(u.head)) });
    }
  }

  // In-book links point at named destinations. Each resolves to the unit that holds that position.
  const unitAt = (pos: { page: number; y: number }) => {
    let found: number | undefined;
    for (const u of unitPos) if (u.page < pos.page || (u.page === pos.page && u.y >= pos.y - 2)) found = u.unit; else break;
    return found;
  };
  const headingUnit = new Map(chapters.flatMap((c, u) => c.blocks.flatMap((b) => (b.type === "heading" && b.id ? [[b.id, u] as const] : []))));
  for (const c of chapters) for (const b of c.blocks) {
    if (!("html" in b) || !b.html) continue;
    b.html = b.html.replace(/<a data-dest="([^"]*)">([\s\S]*?)<\/a>/g, (_m, dest: string, inner: string) => {
      const pos = destPos.get(dest);
      const unit = headingUnit.get(dest) ?? (pos ? unitAt(pos) : undefined);
      return unit === undefined ? inner : `<a href="#${headingUnit.has(dest) ? dest : ""}" data-unit="${unit}">${inner}</a>`;
    });
  }
  for (const c of chapters) c.summary = firstParagraph(c.blocks);

  return {
    meta,
    book: {
      id: isbn,
      aliases: src.aliases,
      title,
      authors: src.authors ?? meta.authors,
      year: Number(meta.date?.slice(0, 4)) || new Date().getFullYear(),
      pages: src.pages ?? parsed.doc.numPages,
      tags: src.tags ?? [],
      accent: src.accent ?? "#4A4A4A",
      sourceUrl: src.sourceUrl,
      source: { kind: "pdf", hash: meta.hash, date: meta.date, identifier: meta.identifier },
      chapters,
    },
  };
}

/* ---------- reading the PDF ---------- */

function parse(file: string): Promise<Parsed> {
  let p = docs.get(file);
  if (!p) { p = parseUncached(file); docs.set(file, p); }
  return p;
}

async function parseUncached(file: string): Promise<Parsed> {
  const { doc, hash } = await openPdf(file);
  const pages: { items: Map<string, Item[]>; tree: Node | null; annots: Map<string, Annot>; fonts: Set<string> }[] = [];
  const destNames = new Set<string>();
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent({ includeMarkedContent: true });
    const items = new Map<string, Item[]>();
    const fonts = new Set<string>();
    const stack: (string | undefined)[] = [];
    for (const it of tc.items) {
      if (!("str" in it)) {
        if (it.type === "endMarkedContent") stack.pop(); else stack.push(it.id || undefined);
        continue;
      }
      const id = [...stack].reverse().find((s) => s);
      if (!id) continue; // artifacts: running heads, page numbers
      if (!items.has(id)) items.set(id, []);
      fonts.add(it.fontName);
      items.get(id)!.push({ str: it.str, font: it.fontName, size: Math.hypot(it.transform[2], it.transform[3]), x: it.transform[4], y: it.transform[5], w: it.width, eol: it.hasEOL });
    }
    const annots = new Map<string, Annot>();
    for (const a of await page.getAnnotations()) {
      if (a.subtype !== "Link") continue;
      annots.set(String(a.id), { url: a.url, dest: typeof a.dest === "string" ? a.dest : undefined });
      if (typeof a.dest === "string") destNames.add(a.dest);
    }
    pages.push({ items, tree: (await page.getStructTree()) as Node | null, annots, fonts });
  }

  // Font names come with the operator list. One page per font is enough, since fonts are shared.
  const fontNames = new Map<string, string>();
  for (let p = 0; p < pages.length; p++) {
    const missing = [...pages[p].fonts].filter((f) => !fontNames.has(f));
    if (!missing.length) continue;
    const page = await doc.getPage(p + 1);
    await page.getOperatorList();
    for (const f of missing) {
      let name = "";
      try { name = (page.commonObjs.get(f) as { name?: string } | undefined)?.name ?? ""; } catch { /* not loaded */ }
      fontNames.set(f, name.replace(/^[A-Z]{6}\+/, ""));
    }
  }

  const destPos = new Map<string, { page: number; y: number }>();
  for (const name of destNames) {
    const d = await doc.getDestination(name);
    if (!d || typeof d[0] !== "object") continue;
    destPos.set(name, { page: await doc.getPageIndex(d[0]), y: typeof d[3] === "number" ? d[3] : Infinity });
  }

  // The right edge of the text column for listings: a listing line that reaches it was wrapped.
  let codeRight = 0;
  for (const pg of pages) for (const list of pg.items.values()) for (const it of list) {
    if (it.str.trim() && it.size < 9 && MONO.test(fontNames.get(it.font) ?? "")) codeRight = Math.max(codeRight, it.x + it.w);
  }

  const sizes = new Map<number, number>();
  for (const pg of pages) for (const list of pg.items.values()) for (const it of list) sizes.set(Math.round(it.size * 2) / 2, (sizes.get(Math.round(it.size * 2) / 2) ?? 0) + it.str.length);
  const bodySize = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;

  const raws: Raw[] = [];
  pages.forEach((pg, p) => {
    if (!pg.tree) return;
    const w = new Walker(pg.items, pg.annots, fontNames, bodySize, p, codeRight);
    w.walk(pg.tree);
    w.out.forEach((r, k) => {
      const prev = raws.at(-1);
      // A paragraph, list or listing broken by the page continues on the next one.
      if (k === 0 && prev?.kind === "block" && r.kind === "block") {
        const a = prev.block, b = r.block;
        if (a.type === "paragraph" && b.type === "paragraph" && !/[.!?:)"”]$/.test(a.text) && !/^(Figure|Table) \d/.test(b.text)) {
          a.text = `${a.text} ${b.text}`;
          a.html = `${a.html!.replace(/<\/p>$/, "")} ${b.html!.replace(/^<p>/, "")}`;
          return;
        }
        if (a.type === "code" && b.type === "code") { a.code = `${a.code}\n${b.code}`; return; }
        if (a.type === "list" && b.type === "list" && a.html.slice(0, 4) === b.html.slice(0, 4)) {
          // An item broken by the page has no label on the second page.
          a.html = a.html.replace(/<\/[uo]l>$/, "").replace(/<\/li>$/, (m) => (b.html.slice(4).startsWith("<li data-cont>") ? "" : m))
            + b.html.replace(/^<[uo]l[^>]*>/, "").replace(/^<li data-cont>/, " ");
          return;
        }
        if (a.type === "table" && b.type === "table") {
          const head = (h: string) => h.match(/^<table><tr>(?:<th>.*?<\/th>)+<\/tr>/)?.[0];
          const rows = head(b.html) && head(b.html) === head(a.html) ? b.html.slice(head(b.html)!.length) : b.html.replace(/^<table>/, "");
          a.html = a.html.replace(/<\/table>$/, "") + rows;
          return;
        }
      }
      raws.push(r);
    });
  });

  // A NOTE, TIP or WARNING label and the paragraph after it are one callout.
  for (let k = raws.length - 2; k >= 0; k--) {
    const a = raws[k], b = raws[k + 1];
    if (a.kind !== "block" || b.kind !== "block" || a.block.type !== "paragraph" || b.block.type !== "paragraph") continue;
    const m = a.block.text.match(/^(NOTE|TIP|IMPORTANT|WARNING|CAUTION)$/);
    if (!m) continue;
    const tone = m[1] === "TIP" ? "tip" : m[1] === "NOTE" ? "note" : "warning";
    a.block = { type: "callout", tone, title: m[1][0] + m[1].slice(1).toLowerCase(), text: b.block.text, html: b.block.html };
    raws.splice(k + 1, 1);
  }

  // Heading ids: the named destination at the heading's position.
  const byPage = new Map<number, { name: string; y: number }[]>();
  for (const [name, pos] of destPos) if (!name.startsWith("idx_")) byPage.set(pos.page, [...(byPage.get(pos.page) ?? []), { name, y: pos.y }]);
  for (const r of raws) {
    if (r.kind !== "heading") continue;
    const near = (byPage.get(r.page) ?? []).filter((d) => d.y >= r.y - 1 && d.y - r.y < r.size * 3).sort((a, b) => Number(/^h\d+_/.test(b.name)) - Number(/^h\d+_/.test(a.name)) || a.y - b.y)[0];
    if (near) r.id = near.name;
  }
  return { doc, hash, raws, destPos, bodySize };
}

const MONO = /mono|consol|courier|menlo|code|inconsolata/i;
const BLOCK_ROLES = new Set(["P", "H", "H1", "H2", "H3", "H4", "H5", "H6", "L", "Table", "Figure", "BlockQuote", "Caption"]);

class Walker {
  out: Raw[] = [];
  constructor(
    private items: Map<string, Item[]>,
    private annots: Map<string, Annot>,
    private fonts: Map<string, string>,
    private bodySize: number,
    private page: number,
    private codeRight: number,
  ) {}
  private cell = false; // inside a table cell, where a line ending in a slash is not a broken URL

  private itemsOf(n: Node): Item[] {
    if (n.type === "content") return this.items.get(n.id!) ?? [];
    return (n.children ?? []).flatMap((c) => this.itemsOf(c));
  }

  private hasBlocks(n: Node): boolean {
    return (n.children ?? []).some((c) => (c.role && BLOCK_ROLES.has(c.role)) || (c.role && this.hasBlocks(c)));
  }

  private isCode(items: Item[]): boolean {
    const visible = items.filter((i) => i.str.trim());
    return visible.length > 0 && visible.every((i) => MONO.test(this.fonts.get(i.font) ?? "")) && visible.some((i) => i.size < this.bodySize * 0.9);
  }

  private push(r: RawBody, items: Item[]) {
    const first = items.find((i) => i.str.trim());
    this.out.push({ ...r, page: this.page, y: first?.y ?? 0, top: (first?.y ?? 0) + (first?.size ?? 0) } as Raw);
  }

  walk(n: Node): void {
    const role = n.role ?? "";
    if (/^H[1-6]$/.test(role)) {
      const items = this.itemsOf(n);
      const text = joinText(items);
      if (text) this.push({ kind: "heading", level: Number(role[1]), text, size: Math.max(...items.map((i) => i.size)) }, items);
      return;
    }
    if (role === "Figure") {
      this.push({ kind: "block", block: { type: "figure", caption: clean(n.alt ?? ""), page: this.page } }, this.itemsOf(n));
      return;
    }
    if (role === "Table") { this.push({ kind: "block", block: { type: "table", html: this.table(n) } }, this.itemsOf(n)); return; }
    if (role === "L") {
      this.listFigures = [];
      const html = this.list(n);
      const figures = this.listFigures;
      if (html) this.push({ kind: "block", block: { type: "list", html } }, this.itemsOf(n));
      for (const f of figures) this.walk(f);
      return;
    }
    if (role === "P" || role === "Caption" || role === "BlockQuote" || !this.hasBlocks(n)) {
      const items = this.itemsOf(n);
      if (!items.some((i) => i.str.trim())) return;
      if (this.isCode(items)) { this.push({ kind: "block", block: { type: "code", lang: "", code: codeText(items, this.codeRight) } }, items); return; }
      const text = joinText(items);
      if (/^(Figure|Table) \d+[.\d]* [–-]/.test(text) && this.out.at(-1)?.kind === "block") {
        const prev = this.out.at(-1) as Extract<Raw, { kind: "block" }>;
        if (prev.block.type === "figure" && clean(prev.block.caption) === text) return;
      }
      const html = dehyphen(this.inline(n).trim().replace(/\s+(<\/(?:strong|em|code|a)>)/g, "$1 ").replace(/(<(?:strong|em|code)>)\s+/g, " $1").replace(/\s+/g, " ").trim());
      this.push({ kind: "block", block: role === "BlockQuote" ? { type: "quote", html: `<blockquote><p>${html}</p></blockquote>` } : { type: "paragraph", text, html: `<p>${html}</p>` } }, items);
      return;
    }
    // A wrapper: inline runs between its block children become paragraphs.
    let run: Node[] = [];
    const flush = () => {
      if (run.length) this.walk({ role: "P", children: run });
      run = [];
    };
    for (const c of n.children ?? []) {
      if (c.role && (BLOCK_ROLES.has(c.role) || this.hasBlocks(c))) { flush(); this.walk(c); }
      else if (c.role === "Div" || c.role === "NonStruct" || c.role === "Sect") { flush(); this.walk(c); }
      else run.push(c);
    }
    flush();
  }

  // Inline HTML: bold, italic and monospace runs, links. Internal links carry the destination name
  // and are resolved to units once every unit is known.
  inline(n: Node): string {
    if (n.type === "content") return this.runs(this.items.get(n.id!) ?? []);
    if (n.type || n.role === "Figure") return "";
    const inner = (n.children ?? []).map((c) => this.inline(c)).join("");
    if (n.role === "Link") {
      const ref = (n.children ?? []).find((c) => c.type === "annotation")?.id?.replace(/^pdfjs_internal_id_/, "");
      const a = ref ? this.annots.get(ref) : undefined;
      if (a?.url) return `<a href="${esc(a.url)}">${inner}</a>`;
      if (a?.dest) return `<a data-dest="${esc(a.dest)}">${inner}</a>`;
    }
    return inner;
  }

  private runs(items: Item[]): string {
    let html = "";
    let open = "";
    for (const it of lineJoined(items, !this.cell)) {
      const name = this.fonts.get(it.font) ?? "";
      const tag = !it.str.trim() ? open : MONO.test(name) ? "code" : /bold|black|semibold/i.test(name) ? "strong" : /italic|oblique/i.test(name) ? "em" : "";
      if (tag !== open) { if (open) html += `</${open}>`; if (tag) html += `<${tag}>`; open = tag; }
      html += esc(it.str);
    }
    if (open) html += `</${open}>`;
    return html.replace(/\{\s*XE\s+(?:&quot;|")[^}]*\}/g, "").replace(/\s+/g, " ");
  }

  // Figures inside list items are collected here and placed after the list.
  private listFigures: Node[] = [];

  private list(n: Node): string {
    const kids = (n.children ?? []).filter((c) => c.role === "LI" || c.role === "L");
    if (!kids.length) return "";
    const lbl = (li: Node) => joinText(this.itemsOf((li.children ?? []).find((c) => c.role === "Lbl") ?? {}));
    const first = kids.find((c) => c.role === "LI");
    if (!first) return kids.map((l) => this.list(l)).join("");
    const ordered = /^\d+[.)]?$/.test(lbl(first));
    // An item's own text: figures move after the list, a figure's caption paragraph is dropped, and
    // lists nested at any depth are rendered after the text.
    const nested: Node[] = [];
    const split = (c: Node): Node => {
      if (c.role === "Figure") { this.listFigures.push(c); return {}; }
      if (c.role === "L") { nested.push(c); return {}; }
      if ((c.role === "P" || c.role === "Caption") && CAPTION.test(joinText(this.itemsOf(c)))) return {};
      return { ...c, children: (c.children ?? []).map(split) };
    };
    // A nested list placed directly in its parent list belongs to the item just above it on the page,
    // which is not always the item before it in the tree.
    const top = (x: Node) => this.itemsOf(x).find((i) => i.str.trim())?.y ?? -Infinity;
    const lis = kids.filter((c) => c.role === "LI");
    const after = new Map<Node, Node[]>();
    for (const l of kids.filter((c) => c.role === "L")) {
      const y = top(l);
      const owner = lis.filter((li) => top(li) > y).sort((a, b) => top(a) - top(b))[0] ?? lis[0];
      if (owner) after.set(owner, [...(after.get(owner) ?? []), l]);
    }
    const items: string[] = [];
    for (const li of lis) {
      nested.length = 0;
      const text = dehyphen((li.children ?? []).filter((c) => c.role !== "Lbl").map((c) => this.inline(split(c))).join("").trim());
      const inner = [...nested, ...(after.get(li) ?? [])].map((x) => this.list(x)).join("");
      items.push(`<li${lbl(li) ? "" : " data-cont"}>${text}${inner}</li>`);
    }
    // Only a list's first item can be the rest of an item from the previous page.
    const body = items.map((x, k) => (k > 0 ? x.replace(/^<li data-cont>/, "<li>") : x)).join("");
    return ordered ? `<ol>${body}</ol>` : `<ul>${body}</ul>`;
  }

  private table(n: Node): string {
    const rows: string[] = [];
    this.cell = true;
    const visit = (x: Node) => {
      if (x.role === "TR") {
        rows.push(`<tr>${(x.children ?? []).filter((c) => c.role === "TH" || c.role === "TD").map((c) => `<${c.role!.toLowerCase()}>${dehyphen(this.inline(c).trim())}</${c.role!.toLowerCase()}>`).join("")}</tr>`);
        return;
      }
      for (const c of x.children ?? []) visit(c);
    };
    visit(n);
    this.cell = false;
    return `<table>${rows.join("")}</table>`;
  }
}

function joinText(items: Item[]): string {
  return dehyphen(clean(lineJoined(items).map((i) => i.str).join("").replace(/\{\s*XE\s+"[^}]*\}/g, "")));
}

const CAPTION = /^(Figure|Table) \d+(\.\d+)* [–-]/;

// A word broken at a line end across two text runs ("guaranteed- consistent"). A hyphen before
// "and", "or" or "to" is kept, as in "pre- and post-processing".
function dehyphen(s: string): string {
  // A link or code span broken across lines comes back as two: two links to the same URL, and two
  // code spans after a slash or hyphen.
  for (let prev = ""; prev !== s;) { prev = s; s = s.replace(/<a href="([^"]+)">([\s\S]*?)<\/a>\s?<a href="\1">/g, '<a href="$1">$2'); }
  s = s.replace(/([/\-])<\/code>\s?<code>/g, "$1");
  return s.replace(/([A-Za-z][-‐‑])((?:<\/(?:strong|em|code)>)?) (?!(?:and|or|to|nor)\b)(?=[a-z])/g, "$1$2");
}

// Items with the line breaks turned into spaces, except after a hyphen or a slash, where the line
// broke inside a word or a URL.
function lineJoined(items: Item[], slashGlue = true): Item[] {
  const out: Item[] = [];
  let glue = false;
  for (const it of items) {
    let str = glue ? it.str.replace(/^\s+/, "") : it.str;
    if (glue && !str) continue;
    glue = false;
    if (it.eol) {
      // The break is often its own empty item, so look back at the text before it.
      const before = (out.map((o) => o.str).join("") + str).trimEnd();
      if (/[-‐‑]$/.test(before) || (slashGlue && /\/$/.test(before))) { str = str.trimEnd(); if (!str) for (let k = out.length - 1; k >= 0 && /\s$/.test(out[k].str); k--) out[k] = { ...out[k], str: out[k].str.trimEnd() }; glue = true; }
      else if (!/\s$/.test(str)) str += " ";
    }
    out.push({ ...it, str });
  }
  return out;
}

// A listing's lines from item positions: a new line where the baseline moves down, indentation and
// gaps from x in character widths, blank lines where the baseline skips.
function codeText(items: Item[], right: number): string {
  const vis = items.filter((i) => i.str.length);
  const widths = vis.filter((i) => i.str.trim() && i.w > 0).map((i) => i.w / i.str.length).sort((a, b) => a - b);
  const cw = widths[Math.floor(widths.length / 2)] || 4.4;
  const lines: { y: number; items: Item[] }[] = [];
  for (const it of vis) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - it.y) < it.size * 0.5) line.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  const minX = Math.min(...lines.map((l) => l.items.find((i) => i.str.trim())?.x ?? Infinity));
  const gaps = lines.slice(1).map((l, k) => lines[k].y - l.y).filter((g) => g > 0).sort((a, b) => a - b);
  const step = gaps[0] ?? 10;
  const out: string[] = [];
  let wrapped = false;
  lines.forEach((l, k) => {
    if (k > 0 && !wrapped) { const gap = lines[k - 1].y - l.y; for (let n = Math.round(gap / step) - 1; n > 0 && n < 4; n--) out.push(""); }
    let s = "";
    let x = minX;
    for (const it of l.items.sort((a, b) => a.x - b.x)) {
      const pad = Math.round((it.x - x) / cw);
      if (pad > 0) s += " ".repeat(pad);
      s += it.str;
      x = it.x + it.w;
    }
    s = s.replace(/\s+$/, "");
    // The page width wrapped a long line: it filled the line and the next starts at column 0.
    if (wrapped) out[out.length - 1] += ` ${s.trimStart()}`; else out.push(s);
    const next = lines[k + 1]?.items.find((i) => i.str.trim());
    const end = Math.max(...l.items.map((i) => i.x + i.w));
    wrapped = right > 0 && end >= right - cw * 1.5 && !!next && Math.abs(next.x - minX) < cw / 2 && /^\s/.test(s);
  });
  return out.join("\n").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/* ---------- figures ---------- */

// Figure images are pulled from the page on first view, since reading every image at load would
// double the load time. A figure gets the page's images in paint order, matched to the page's
// figures in reading order.
const figureCache = new Map<string, (string | undefined)[]>();

export async function loadFigures(file: string, blocks: Block[]): Promise<void> {
  const figs = blocks.filter((b): b is Extract<Block, { type: "figure" }> => b.type === "figure" && b.page !== undefined && !b.src);
  if (!figs.length) return;
  const { doc } = await parse(file);
  for (const pageIndex of new Set(figs.map((f) => f.page!))) {
    const key = `${file}#${pageIndex}`;
    if (!figureCache.has(key)) figureCache.set(key, await pageImages(doc, pageIndex));
    const imgs = figureCache.get(key)!;
    figs.filter((f) => f.page === pageIndex).forEach((f, k) => { f.src = imgs[k]; });
  }
}

async function pageImages(doc: PDFDocumentProxy, pageIndex: number): Promise<(string | undefined)[]> {
  const page = await doc.getPage(pageIndex + 1);
  const ops = await page.getOperatorList();
  const out: (string | undefined)[] = [];
  for (let k = 0; k < ops.fnArray.length; k++) {
    if (ops.fnArray[k] !== OPS.paintImageXObject) continue;
    const name = ops.argsArray[k][0] as string;
    const img = await new Promise<{ width: number; height: number; kind: number; data?: Uint8ClampedArray } | undefined>((resolve) => {
      try { page.objs.get(name, resolve); } catch { resolve(undefined); }
    });
    if (!img?.data || img.width < 32 || img.height < 32) continue;
    out.push(`data:image/png;base64,${png(img.width, img.height, img.kind, img.data).toString("base64")}`);
  }
  return out;
}

// pdf.js image kinds: 1 is 1 bit grey, 2 is RGB, 3 is RGBA.
function png(width: number, height: number, kind: number, data: Uint8ClampedArray): Buffer {
  const channels = kind === 3 ? 4 : 3;
  const rows = Buffer.alloc((width * channels + 1) * height);
  for (let y = 0; y < height; y++) {
    const o = y * (width * channels + 1);
    rows[o] = 0;
    if (kind === 1) {
      const stride = (width + 7) >> 3;
      for (let x = 0; x < width; x++) {
        const v = (data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0;
        rows.fill(v, o + 1 + x * 3, o + 4 + x * 3);
      }
    } else {
      rows.set(data.subarray(y * width * channels, (y + 1) * width * channels), o + 1);
    }
  }
  const chunk = (type: string, body: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, "ascii"), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb) >>> 0);
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = channels === 4 ? 6 : 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

/* ---------- helpers ---------- */

function slug(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
