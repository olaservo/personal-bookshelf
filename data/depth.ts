// The reader's choice of how deep to go on each section: learn it myself, know enough to check, or
// hand it off to the model. Marks live in the book's state.json (data/memory.ts). This module resolves
// locators to units, counts who has read each unit from usage.jsonl, suggests marks, and writes the
// text that tells the model how to treat a marked section.

import fs from "node:fs";
import path from "node:path";
import type { Book } from "./books.js";
import type { BookState, Depth } from "./memory.js";

export const DEPTHS: Depth[] = ["learn", "check", "handoff"];
export const DEPTH_LABEL: Record<Depth, string> = { learn: "Learn it myself", check: "Know enough to check", handoff: "Hand it off" };

// What the model is asked to do with a marked section. The request is advisory: nothing enforces it.
export const DEPTH_GUIDANCE: Record<Depth, string> = {
  learn: "The reader chose to learn this section themselves. Help them do that: point them to the section, ask them to explain the idea back, quiz them, and correct their explanation against the text. Do not summarize the section or answer from it for them unless they ask you to.",
  check: "The reader wants to know enough of this section to check your answers. Answer, then name the section and the idea they should verify, and offer one short question that tests it.",
  handoff: "The reader is happy for you to read this section and answer from it.",
};

export const INSTRUCTIONS = "The reader can mark book sections as 'learn it myself', 'know enough to check' or 'hand it off'. Tool results and book:// reads say which sections are marked and how to treat them. Respect the marks; the reader can override one by asking. When the reader says they want to learn a topic themselves, or are happy to hand one off, call learning_mark.";

// A model read this many times prompts a suggestion to learn the section; a marked section unopened this long prompts a review.
export const SUGGEST_AFTER_READS = 3;
export const REVIEW_AFTER_DAYS = 30;

// Units a locator refers to: every unit of a chapter when `wholeChapter` is set, else the unit that
// contains the locator (a heading locator resolves to its unit).
export function unitsFor(book: Book, locator: string, wholeChapter = false): number[] {
  const [file, id] = locator.split("#");
  let i = book.chapters.findIndex((u) => u.locator === locator || u.part?.locator === locator);
  if (i < 0) i = book.chapters.findIndex((u) => u.locator?.startsWith(`${file}#`) && u.blocks.some((b) => b.type === "heading" && b.id === id));
  if (i < 0) return [];
  if (!wholeChapter) return [i];
  const part = book.chapters[i].part?.title ?? book.chapters[i].title;
  return book.chapters.flatMap((u, j) => ((u.part?.title ?? u.title) === part ? [j] : []));
}

export interface UnitTally { readerReads: number; lastRead?: string; modelReads: number }

// Per unit locator: how often the reader opened it, when last, and how often its text went to the model
// (book:// reads and passages sent to chat). Summaries sent with a chapter are not counted as text.
export function tally(dir: string): Map<string, UnitTally> {
  const out = new Map<string, UnitTally>();
  const file = path.join(dir, "usage.jsonl");
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
    if (!line.trim()) continue;
    let u: { at: string; event: string; locator: string; unit?: string; via: string; consumer: string };
    try { u = JSON.parse(line); } catch { continue; }
    const key = u.unit ?? u.locator;
    const t = out.get(key) ?? { readerReads: 0, modelReads: 0 };
    if (u.event === "displayed" && u.consumer === "reader") { t.readerReads++; if (!t.lastRead || u.at > t.lastRead) t.lastRead = u.at; }
    else if ((u.via === "epub" || u.via === "pdf") && u.consumer !== "reader" && (u.event === "retrieved" || u.event === "grounded")) t.modelReads++;
    out.set(key, t);
  }
  return out;
}

export interface Suggestion { kind: "learn" | "review"; text: string }

export function suggestion(s: BookState | undefined, locator: string, t: UnitTally | undefined, now = Date.now()): Suggestion | undefined {
  const mark = s?.marks[locator];
  if (!mark && t && t.modelReads >= SUGGEST_AFTER_READS) {
    return { kind: "learn", text: `The model has read this section ${t.modelReads} times for you. Learn it yourself?` };
  }
  if (mark && mark.depth !== "handoff") {
    const since = [mark.at, t?.lastRead].filter(Boolean).sort().at(-1)!;
    if (now - Date.parse(since) > REVIEW_AFTER_DAYS * 86_400_000) {
      return { kind: "review", text: `Marked "${DEPTH_LABEL[mark.depth].toLowerCase()}" on ${mark.at.slice(0, 10)} and not opened since ${since.slice(0, 10)}. Keep the mark or hand it off?` };
    }
  }
  return undefined;
}

export function unitLabel(book: Book, i: number): string {
  const c = book.chapters[i];
  return `${c.part?.number ? `ch. ${c.part.number} ` : ""}${c.part?.title ?? c.title}${c.part && c.part.title !== c.title ? ` › ${c.title}` : ""}`;
}

// One line per depth for the model: marked sections, with a whole chapter named once when every unit
// in it has the same mark.
export function marksSummary(book: Book, s: BookState | undefined): string {
  if (!s || !Object.keys(s.marks).length) return "";
  const lines: string[] = [];
  for (const depth of ["learn", "check"] as Depth[]) {
    const names: string[] = [];
    const seen = new Set<string>();
    book.chapters.forEach((c, i) => {
      if (!c.locator || s.marks[c.locator]?.depth !== depth) return;
      const part = c.part?.title ?? c.title;
      const units = book.chapters.filter((u) => (u.part?.title ?? u.title) === part);
      if (units.length > 1 && units.every((u) => u.locator && s.marks[u.locator]?.depth === depth)) {
        if (!seen.has(part)) { seen.add(part); names.push(`${c.part?.number ? `ch. ${c.part.number} ` : ""}${part} (whole chapter)`); }
      } else names.push(`${unitLabel(book, i)} (${c.locator})`);
    });
    if (names.length) lines.push(`${DEPTH_LABEL[depth]}: ${names.join("; ")}.`);
  }
  return lines.length ? `In "${book.title}", the reader marked sections. ${lines.join(" ")} For "learn it myself", tutor and do not answer from the text. For "know enough to check", answer and name what to verify.` : "";
}
