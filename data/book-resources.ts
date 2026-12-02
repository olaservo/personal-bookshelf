// The book as MCP resources, so a connected host (or a skill running in it) can read a section on
// request, the same act as the reader opening it. book://<isbn13> is the contents: every chapter and
// unit with its locator and summary. book://<isbn13>/<file>#<id> is one unit's text. The URI is
// the locator with `book:` replaced by `book://`. Only the book's own blocks are included, not overlays.

import type { Block, Book } from "./books.js";
import { attribution } from "./citations.js";
import { codeFiles, codeUri } from "./code.js";
import { DEPTH_GUIDANCE, DEPTH_LABEL } from "./depth.js";
import type { Mark } from "./memory.js";

export const toUri = (locator: string) => locator.replace(/^book:/, "book://");
export const toLocator = (uri: string) => uri.replace(/^book:\/\//, "book:");

// `marks` are the reader's depth choices by unit locator; marked units carry theirs in the list.
export function contentsMarkdown(book: Book, marks: Record<string, Mark> = {}): string {
  const lines = [
    `# ${book.title}`,
    "",
    `${book.authors.join(", ")}.${book.publisher ? ` ${book.publisher.name.replace(/\.$/, "")}.` : ""} ISBN ${book.id}.${book.source ? ` Source ${book.source.kind.toUpperCase()} sha256:${book.source.hash}.` : ""}${book.sourceUrl ? ` Read online${book.sourceLabel ? ` on ${book.sourceLabel}` : ""}: ${book.sourceUrl}` : ""}`,
    "",
    `Read a unit with resources/read at its URI. Units are a chapter's opening and each of its top-level sections.`,
    ...(Object.values(marks).some((m) => m.depth !== "handoff") ? ["", "Sections tagged [Learn it myself] or [Know enough to check] are ones the reader chose to keep. Reading one returns how to treat it."] : []),
    ...(book.rights ? ["", `When an answer draws on this book, include this attribution once: ${attribution(book)}`] : []),
  ];
  const code = codeFiles(book.id);
  if (code.length) lines.push("", "Chapters with companion code list it as Code: code:// URIs. Read one with resources/read.");
  let part = "";
  for (const c of book.chapters) {
    const key = c.part?.title ?? c.title;
    if (key !== part) {
      part = key;
      lines.push("", `## ${c.part?.number ? `${c.part.number}. ` : ""}${key}`, "");
      for (const nb of code.filter((n) => c.part?.number && n.chapter === c.part.number)) lines.push(`- Code: \`${codeUri(book.id, nb.path)}\``);
    }
    const m = marks[c.locator!];
    lines.push(`- ${m && m.depth !== "handoff" ? `[${DEPTH_LABEL[m.depth]}] ` : ""}${c.title}: \`${toUri(c.locator!)}\`${c.summary ? `. ${c.summary}` : ""}`);
  }
  return lines.join("\n") + "\n";
}

// The unit at a locator, or for a heading's locator (as tools and overlays cite) the unit containing it.
export function findUnit(book: Book, locator: string) {
  const [file, id] = locator.split("#");
  return book.chapters.find((u) => u.locator === locator) ?? book.chapters.find((u) => u.locator?.startsWith(`${file}#`) && u.blocks.some((b) => b.type === "heading" && b.id === id));
}

export function unitMarkdown(book: Book, locator: string, marks: Record<string, Mark> = {}): string | undefined {
  const c = findUnit(book, locator);
  if (!c) return undefined;
  const where = `${c.part?.number ? `ch. ${c.part.number} ` : ""}${c.part?.title ?? c.title}${c.part && c.part.title !== c.title ? ` › ${c.title}` : ""}`;
  const body = c.blocks.map(blockMarkdown).filter(Boolean).join("\n\n");
  const loc = c.locator === locator ? `Locator ${locator}` : `Locator ${c.locator}, which contains ${locator}`;
  const m = marks[c.locator!];
  const note = m && m.depth !== "handoff" ? `> **${DEPTH_LABEL[m.depth]}.** ${DEPTH_GUIDANCE[m.depth]}\n\n` : "";
  return `${note}${body}\n\n---\n${book.title}, ${where}. ${loc}.${book.sourceUrl ? ` ${book.sourceUrl}` : ""}\n${book.rights ? `${attribution(book)}\n` : ""}`;
}

function blockMarkdown(b: Block): string {
  switch (b.type) {
    case "heading": return `${"#".repeat(Math.min(b.level ?? 1, 6))} ${b.text}`;
    case "paragraph": return b.text;
    case "callout": return `> **${b.title ?? b.tone}**\n> ${b.text}`;
    case "quote": return `> ${text(b.html)}`;
    case "list": return listText(b.html);
    case "table": return text(b.html);
    case "code": return "```" + b.lang + "\n" + b.code + "\n```";
    case "figure": return `[Figure: ${b.caption}]`;
    default: return ""; // quiz, chart, widget and tool blocks are ours, not the book's
  }
}

function text(html: string): string {
  return decode(html.replace(/<\/(p|tr|dt|dd|li)>/g, "\n").replace(/<\/t[dh]>/g, " | ").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

function listText(html: string): string {
  return decode(html.replace(/<li[^>]*>/g, "\n- ").replace(/<dt[^>]*>/g, "\n- ").replace(/<dd[^>]*>/g, ": ").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

function decode(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
