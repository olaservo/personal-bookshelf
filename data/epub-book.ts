// Loads an O'Reilly EPUB (HTMLBook markup) into the Book shape. The EPUB is read in place and never
// copied. Reading units are each chapter's opening text plus one unit per sect1, and every unit and
// heading is addressed by the publisher's own ids: book:<isbn13>/<spine-file>#<id>.

import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { unzipSync } from "fflate";
import { DOMParser } from "linkedom";
import type { Block, Book, Chapter } from "./books.js";
import type { Rights } from "./bundle.js";

export interface EpubSource {
  file: string;
  isbn: string; // canonical ISBN-13, digits only
  aliases?: string[];
  accent?: string;
  tags?: string[];
  pages?: number;
  sourceUrl?: string;
}

export interface EpubMeta {
  file: string;
  hash: string; // sha256 of the EPUB bytes; a locator is only meaningful with it
  identifier: string; // OPF dc:identifier as published
  isbn?: string; // ISBN-13 digits from the OPF, when it has one
  title: string;
  authors: string[];
  date?: string;
  description?: string;
  publisher?: string;
  language?: string;
}

// Spine items that hold reading content. Cover, title page, copyright, dedication, toc, index and
// colophon are left out.
const CONTENT_TYPES = new Set(["preface", "foreword", "introduction", "chapter", "appendix", "afterword", "glossary"]);
const TONES: Record<string, "note" | "tip" | "warning"> = { note: "note", tip: "tip", warning: "warning", caution: "warning", important: "warning" };
const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml" };

export function locator(isbn: string, file: string, id: string): string {
  return `book:${isbn}/${file}#${id}`;
}

// The part of the DOM Element API this loader uses, as linkedom provides it.
interface Element {
  tagName: string;
  textContent: string | null;
  innerHTML: string;
  outerHTML: string;
  children: ArrayLike<Element>;
  classList: { contains(c: string): boolean };
  getAttribute(name: string): string | null;
  getAttributeNames(): string[];
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  querySelector(selectors: string): Element | null;
  querySelectorAll(selectors: string): ArrayLike<Element>;
  closest(selectors: string): Element | null;
  cloneNode(deep: boolean): Element;
  remove(): void;
}

type Zip = Record<string, Uint8Array>;
const text = (zip: Zip, name: string) => new TextDecoder().decode(zip[name]);

async function openZip(file: string): Promise<{ zip: Zip; hash: string }> {
  const buf = await fs.readFile(file);
  return { zip: unzipSync(buf), hash: createHash("sha256").update(buf).digest("hex") };
}

interface Opf { dir: string; meta: Omit<EpubMeta, "file" | "hash">; spine: string[] }

function readOpf(zip: Zip): Opf {
  const container = text(zip, "META-INF/container.xml");
  const opfPath = container.match(/full-path="([^"]+)"/)?.[1];
  if (!opfPath || !zip[opfPath]) throw new Error("no OPF package document");
  const opf = text(zip, opfPath);
  const dc = (tag: string) => [...opf.matchAll(new RegExp(`<dc:${tag}[^>]*>([^<]*)</dc:${tag}>`, "g"))].map((m) => decode(m[1]).trim());
  const identifier = dc("identifier")[0] ?? "";
  const digits = identifier.replace(/[^0-9Xx]/g, "");
  const items = new Map([...opf.matchAll(/<item\b([^>]*)\/?>/g)].map((m) => [attr(m[1], "id"), attr(m[1], "href")] as const));
  const spine = [...opf.matchAll(/<itemref\b([^>]*)\/?>/g)].map((m) => items.get(attr(m[1], "idref"))).filter((h): h is string => !!h);
  return {
    dir: path.posix.dirname(opfPath),
    meta: {
      identifier,
      isbn: /^97[89]\d{10}$/.test(digits) ? digits : undefined,
      title: dc("title")[0] ?? "",
      authors: dc("creator").flatMap((c) => c.split(/,\s*|\s+and\s+/)).filter(Boolean),
      date: dc("date")[0],
      description: dc("description")[0],
      publisher: dc("publisher")[0],
      language: dc("language")[0],
    },
    spine,
  };
}

/** OPF metadata and source hash, without parsing chapters. */
export async function readEpubMeta(file: string): Promise<EpubMeta> {
  const { zip, hash } = await openZip(file);
  return { file, hash, ...readOpf(zip).meta };
}

/** Copyright year and holder from the copyright page, and the hyphenated form of `isbn13` as the book prints it. */
export async function readRights(file: string, isbn13: string): Promise<Rights | undefined> {
  const { zip } = await openZip(file);
  const opf = readOpf(zip);
  const page = opf.spine.map((href) => path.posix.join(opf.dir, href))
    .map((name) => zip[name] ? clean(decode(text(zip, name).replace(/<[^>]+>/g, " ")).replace(/&#169;|&copy;/g, "©")) : "")
    .find((t) => /Copyright\s*©/.test(t));
  const m = page?.match(/Copyright\s*©\s*(\d{4})\s+([^.]+(?:, (?:LLC|Inc|Ltd)\.)?)/);
  if (!page || !m) return undefined;
  const isbn = [...page.matchAll(/97[89][\d-]{10,14}\d/g)].map((x) => x[0]).find((s) => s.replace(/-/g, "") === isbn13) ?? isbn13;
  return { copyright_year: Number(m[1]), copyright_holder: m[2].replace(/\.$/, "").trim(), isbn, ...(/All\s+rights\s+reserved/i.test(page) ? { license: "All rights reserved" } : {}) };
}

export async function loadEpubBook(src: EpubSource): Promise<{ book: Book; meta: EpubMeta }> {
  const { zip, hash } = await openZip(src.file);
  const opf = readOpf(zip);
  const meta: EpubMeta = { file: src.file, hash, ...opf.meta };
  const isbn = src.isbn;

  // Parse every content file first so cross-references can be resolved to the unit holding their target.
  const docs = opf.spine.flatMap((href) => {
    const name = opf.dir === "." ? href : `${opf.dir}/${href}`;
    if (!zip[name]) return [];
    const doc = new DOMParser().parseFromString(expandSelfClosing(text(zip, name)), "text/html") as unknown as Element;
    const top = doc.querySelector("body > section[data-type]");
    const type = top?.getAttribute("data-type") ?? "";
    return top && CONTENT_TYPES.has(type) ? [{ href, name, top, type }] : [];
  });

  const chapters: Chapter[] = [];
  const unitOf = new Map<string, number>(); // "<spine-file>#<id>" -> unit index

  for (const { href, name, top } of docs) {
    const root = top.querySelector(":scope > div[id]") ?? top;
    const h1 = root.querySelector(":scope > h1");
    const labelText = h1?.querySelector("span.label")?.textContent?.trim() ?? "";
    const number = Number(labelText.match(/^Chapter\s+(\d+)/)?.[1]) || undefined;
    const partTitle = clean(h1?.textContent ?? "").replace(labelText, "").trim() || clean(top.getAttribute("data-pdf-bookmark") ?? "");
    const chapterId = root.getAttribute("id") ?? href.replace(/\.x?html$/, "");
    const part = { number, title: partTitle, locator: locator(isbn, href, chapterId) };

    const ctx: Ctx = { isbn, file: href, dir: path.posix.dirname(name), zip };
    const units: { id: string; title: string; nodes: Element[] }[] = [{ id: chapterId, title: partTitle, nodes: [] }];
    for (const child of Array.from(root.children) as Element[]) {
      if (child.tagName === "SECTION" && child.getAttribute("data-type") === "sect1") {
        const inner = child.querySelector(":scope > div[id]") ?? child;
        units.push({ id: inner.getAttribute("id") ?? `${chapterId}-${units.length}`, title: clean(inner.querySelector(":scope > h1")?.textContent ?? ""), nodes: [child] });
      } else if (units.length > 1 && child.getAttribute("data-type") === "footnotes") {
        units[units.length - 1].nodes.push(child); // chapter-end notes follow the last section
      } else {
        units[0].nodes.push(child);
      }
    }
    // A chapter whose opening is only its title reads as part of its first section.
    if (units.length > 1 && !units[0].nodes.some((n) => n !== h1)) {
      units[1].nodes.unshift(...units[0].nodes);
      units.shift();
    }

    for (const u of units) {
      const index = chapters.length;
      const blocks: Block[] = [];
      for (const n of u.nodes) toBlocks(n, 1, blocks, ctx);
      for (const n of u.nodes) {
        for (const el of [n, ...Array.from(n.querySelectorAll("[id]"))] as Element[]) {
          const id = el.getAttribute("id");
          if (id) unitOf.set(`${href}#${id}`, index);
        }
      }
      unitOf.set(`${href}#${u.id}`, index);
      chapters.push({
        title: u.title || partTitle,
        summary: "",
        blocks,
        part,
        locator: locator(isbn, href, u.id),
      });
    }
    unitOf.set(href, chapters.length - units.length);
    unitOf.set(`${href}#${chapterId}`, chapters.length - units.length);
  }

  // Resolve in-book links now that every target's unit is known.
  for (const c of chapters) for (const b of c.blocks) {
    if ("html" in b && b.html) b.html = resolveLinks(b.html, unitOf);
  }
  for (const c of chapters) {
    c.summary = firstParagraph(c.blocks);
  }

  return {
    meta,
    book: {
      id: isbn,
      aliases: src.aliases,
      title: meta.title,
      authors: meta.authors,
      year: Number(meta.date?.slice(0, 4)) || new Date().getFullYear(),
      pages: src.pages ?? 0,
      tags: src.tags ?? [],
      accent: src.accent ?? "#4A4A4A",
      sourceUrl: src.sourceUrl,
      source: { kind: "epub", hash, date: meta.date, identifier: meta.identifier },
      chapters,
    },
  };
}

/* ---------- XHTML to blocks ---------- */

interface Ctx { isbn: string; file: string; dir: string; zip: Zip }

function toBlocks(el: Element, depth: number, out: Block[], ctx: Ctx): void {
  const tag = el.tagName;
  const type = el.getAttribute("data-type") ?? "";

  if (tag === "SECTION" && /^sect[1-5]$/.test(type)) {
    const inner = el.querySelector(":scope > div[id]") ?? el;
    const id = inner.getAttribute("id") ?? undefined;
    for (const child of Array.from(inner.children) as Element[]) {
      if (/^H[1-6]$/.test(child.tagName)) out.push({ type: "heading", text: clean(child.textContent ?? ""), level: Number(type.slice(4)) + 1, id });
      else toBlocks(child, depth + 1, out, ctx);
    }
    return;
  }
  if (tag === "H1" && depth === 1) {
    out.push({ type: "heading", text: clean(el.textContent ?? "").replace(/^(Chapter \d+|Appendix [A-Z])\.\s*/, ""), level: 1, id: el.closest("[id]")?.getAttribute("id") ?? undefined });
    return;
  }
  if (/^H[1-6]$/.test(tag)) {
    out.push({ type: "heading", text: clean(el.textContent ?? ""), level: Math.min(Number(tag[1]) + 1, 4), id: el.getAttribute("id") ?? undefined });
    return;
  }
  if (tag === "P") {
    const html = inline(el, ctx);
    if (clean(el.textContent ?? "")) out.push({ type: "paragraph", text: clean(el.textContent ?? ""), html });
    return;
  }
  if (TONES[type] || type === "sidebar") {
    const box = type === "sidebar" ? el.querySelector(":scope > div") ?? el : el;
    const head = box.querySelector(":scope > h1, :scope > h5, :scope > h6");
    const title = head ? clean(head.textContent ?? "") : undefined;
    const parts = (Array.from(box.children) as Element[]).filter((c) => c !== head).map((c) => inline(c, ctx));
    const html = parts.join("");
    out.push({ type: "callout", tone: type === "sidebar" ? "sidebar" : TONES[type], title, text: clean(box.textContent ?? "").replace(title ?? "", "").trim(), html });
    return;
  }
  if (tag === "FIGURE" || (tag === "DIV" && el.classList.contains("figure"))) {
    const img = el.querySelector("img");
    const cap = el.querySelector("h6, figcaption");
    const id = (el.getAttribute("id") ? el : el.querySelector("[id]"))?.getAttribute("id") ?? undefined;
    out.push({ type: "figure", caption: clean(cap?.textContent ?? ""), src: img ? image(img.getAttribute("src") ?? "", ctx) : undefined, alt: img?.getAttribute("alt") ?? undefined, id });
    return;
  }
  if (type === "example") {
    const cap = el.querySelector(":scope > h5");
    if (cap) out.push({ type: "paragraph", text: clean(cap.textContent ?? ""), html: `<p class="example-caption"${idAttr(el)}>${inline(cap, ctx, true)}</p>` });
    for (const pre of Array.from(el.querySelectorAll("pre")) as Element[]) toBlocks(pre, depth + 1, out, ctx);
    return;
  }
  if (tag === "PRE") {
    out.push({ type: "code", lang: el.getAttribute("data-code-language") ?? "", code: (el.textContent ?? "").replace(/\n$/, "") });
    return;
  }
  if (tag === "TABLE") { out.push({ type: "table", html: inline(el, ctx) }); return; }
  if (tag === "UL" || tag === "OL" || tag === "DL") { out.push({ type: "list", html: inline(el, ctx) }); return; }
  if (tag === "BLOCKQUOTE" || type === "epigraph") { out.push({ type: "quote", html: inline(el, ctx) }); return; }
  if (type === "footnotes") {
    const head = el.querySelector(":scope > h5");
    if (head) out.push({ type: "heading", text: clean(head.textContent ?? ""), level: 2, id: el.getAttribute("id") ?? undefined });
    for (const c of Array.from(el.children) as Element[]) if (c !== head) toBlocks(c, depth + 1, out, ctx);
    return;
  }
  if (type === "indexterm") return;
  // Plain wrappers: descend.
  for (const child of Array.from(el.children) as Element[]) toBlocks(child, depth + 1, out, ctx);
}

// Serialize an element for the reader: index-term anchors dropped, EPUB-only attributes removed,
// images inlined, in-book links marked for resolution once every unit is known.
function inline(el: Element, ctx: Ctx, inner = false): string {
  const copy = el.cloneNode(true) as Element;
  for (const a of Array.from(copy.querySelectorAll('a[data-type="indexterm"]'))) a.remove();
  for (const e of [copy, ...Array.from(copy.querySelectorAll("*"))] as Element[]) {
    for (const name of e.getAttributeNames()) {
      if (name.includes(":") || name === "data-pdf-bookmark" || name === "data-primary" || name === "data-secondary" || name === "data-tertiary") e.removeAttribute(name);
    }
  }
  for (const a of Array.from(copy.querySelectorAll("a[href]")) as Element[]) {
    const href = a.getAttribute("href")!;
    if (/^[a-z]+:/i.test(href)) continue;
    const target = href.startsWith("#") ? `${ctx.file}${href}` : path.posix.normalize(path.posix.join(path.posix.dirname(ctx.file), href));
    a.setAttribute("href", `#${target.split("#")[1] ?? ""}`);
    a.setAttribute("data-target", target);
  }
  for (const img of Array.from(copy.querySelectorAll("img")) as Element[]) {
    const src = image(img.getAttribute("src") ?? "", ctx);
    if (src) img.setAttribute("src", src); else img.remove();
  }
  return inner ? copy.innerHTML : copy.outerHTML;
}

// In-book links become data-unit/href="#id" pairs the reader navigates; unresolvable ones become text.
function resolveLinks(html: string, unitOf: Map<string, number>): string {
  return html.replace(/<a ([^>]*?)data-target="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (_m, pre: string, target: string, post: string, body: string) => {
    const unit = unitOf.get(target) ?? unitOf.get(target.split("#")[0]);
    return unit === undefined ? body : `<a ${pre}data-unit="${unit}"${post}>${body}</a>`;
  });
}

const images = new Map<string, string | undefined>();

function image(src: string, ctx: Ctx): string | undefined {
  if (!src || src.startsWith("data:")) return src || undefined;
  const name = path.posix.normalize(path.posix.join(ctx.dir, src));
  const key = `${ctx.isbn}:${name}`;
  if (!images.has(key)) {
    const bytes = ctx.zip[name];
    images.set(key, bytes ? `data:${MIME[path.posix.extname(name).toLowerCase()] ?? "application/octet-stream"};base64,${Buffer.from(bytes).toString("base64")}` : undefined);
  }
  return images.get(key);
}

/* ---------- helpers ---------- */

// The content files are XHTML, parsed here as HTML. HTML ignores the slash in `<a id="x"/>`, so an
// index-term anchor would swallow the rest of its paragraph. Void elements stay as they are.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

function expandSelfClosing(xhtml: string): string {
  return xhtml.replace(/<([a-zA-Z][\w:-]*)(\s[^<>]*?)?\s*\/>/g, (m, tag: string, attrs = "") => (VOID.has(tag.toLowerCase()) ? m : `<${tag}${attrs}></${tag}>`));
}

export function firstParagraph(blocks: Block[]): string {
  const p = blocks.find((b) => b.type === "paragraph");
  if (!p || p.type !== "paragraph") return "";
  const m = p.text.match(/^.{40,280}?[.!?](\s|$)/);
  return (m ? m[0] : p.text.slice(0, 280)).trim();
}

function idAttr(el: Element): string {
  const id = el.getAttribute("id");
  return id ? ` id="${id}"` : "";
}

function attr(attrs: string, name: string): string {
  return attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
}

function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function decode(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
}
