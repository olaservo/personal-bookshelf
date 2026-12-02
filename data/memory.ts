// Reading state as an agent memory directory (Agent Memory spec draft, Letta, 2026-08):
//
//   memory/
//   ├── MEMORY.md                       root: one line per book
//   └── learning/
//       ├── MEMORY.md                   index of books
//       └── <book>/
//           ├── MEMORY.md               position, quiz totals per chapter, index of chapter files
//           ├── ch-06.md                quiz answers, explanations and passages sent to chat, with provenance frontmatter
//           └── state.json              canonical state; the Markdown is rendered from it and never parsed
//
// The root is separate from any harness's own memory so nothing here is auto-loaded into a context
// window; a memory search (acp-memory) is how it gets discovered. Book text stays out: passages are
// only what the reader highlighted and sent to chat, and each file names the book they came from.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Book } from "./books.js";
import { DEPTH_LABEL, suggestion, tally, unitLabel } from "./depth.js";
import { retryLine, type Retry } from "./retry.js";

export const MEMORY_ROOT = process.env.MEMORY_ROOT ?? path.resolve(import.meta.dirname, "../memory");

export interface Passage { unit: number; block: number; heading?: string; anchor: string; text: string; at: string }

// The reader's own explanation of a section, and the model's check of it against the text.
export type VerdictResult = "right" | "partly" | "wrong";
export interface Explanation { id: string; unit: number; locator?: string; text: string; at: string; verdict?: { result: VerdictResult; note: string; at: string } }

// How deep the reader wants to go on a section. "learn": learn it myself, the model tutors.
// "check": know enough to check the model's answers. "handoff": the model may read it for me.
// An unmarked section behaves as "handoff"; an explicit "handoff" also records that the choice was made.
export type Depth = "learn" | "check" | "handoff";
export interface Mark { depth: Depth; at: string }

export interface BookState {
  lastChapter?: number; // reading unit index
  lastLocator?: string; // the same unit by locator, when the book came from its EPUB
  quiz: Record<string, number>; // quizKey() -> chosen option, the latest answer
  retries: Record<string, Retry>; // quizKey() -> a missed question's attempts and next review (data/retry.ts)
  passages: Passage[];
  explanations: Explanation[];
  marks: Record<string, Mark>; // unit locator -> the reader's choice
  opened?: string; // when the reader last opened a chapter; picks the book to continue
  updated?: string;
}

export interface State { lastOpened?: string; books: Record<string, BookState> }

const STATE_FILE = "state.json";

// Quiz answers are keyed by the unit's locator and a hash of the question, so they survive changes to
// how units are divided and where overlays sit. Books without locators fall back to the unit index.
export function quizKey(book: Book, unit: number, block: number): string {
  const c = book.chapters[unit];
  const b = c?.blocks[block];
  const q = b?.type === "quiz" ? createHash("sha256").update(b.question).digest("hex").slice(0, 12) : `b${block}`;
  return `${c?.locator ?? unit}|${q}`;
}

export function bookDir(id: string) { return path.join(MEMORY_ROOT, "learning", id); }

export function bookState(state: State, id: string): BookState {
  return (state.books[id] ??= { quiz: {}, retries: {}, passages: [], explanations: [], marks: {} });
}

// `aliases` maps old book ids to ISBNs, so a folder written under an old id loads under the new one.
export function loadState(aliases: Record<string, string> = {}): State {
  const state: State = { books: {} };
  const learning = path.join(MEMORY_ROOT, "learning");
  if (!fs.existsSync(learning)) return state;
  migrateAliasFolders(learning, aliases);
  for (const id of fs.readdirSync(learning)) {
    const f = path.join(learning, id, STATE_FILE);
    if (!fs.existsSync(f)) continue;
    try {
      const s = JSON.parse(fs.readFileSync(f, "utf-8")) as BookState & { lastOpened?: boolean };
      const key = aliases[id] ?? id;
      if (state.books[key] && key !== id) continue; // the ISBN folder wins over a leftover alias folder
      state.books[key] = { lastChapter: s.lastChapter, lastLocator: s.lastLocator, quiz: s.quiz ?? {}, retries: s.retries ?? {}, passages: s.passages ?? [], explanations: s.explanations ?? [], marks: s.marks ?? {}, opened: s.opened, updated: s.updated };
    } catch (err) {
      console.error(`[bookshelf] memory: could not read ${f} (${(err as Error).message})`);
    }
  }
  // The book opened most recently is the one to continue. State written before `opened` existed falls back to `updated`.
  const latest = Object.entries(state.books).sort((a, b) => (b[1].opened ?? b[1].updated ?? "").localeCompare(a[1].opened ?? a[1].updated ?? ""))[0];
  if (latest) state.lastOpened = latest[0];
  return state;
}

// A folder written under an old id moves to the book's ISBN. When the ISBN folder already exists (the
// usage log may have created it), files it lacks move across and the old folder is removed once empty.
function migrateAliasFolders(learning: string, aliases: Record<string, string>) {
  for (const [alias, isbn] of Object.entries(aliases)) {
    const from = path.join(learning, alias);
    const to = path.join(learning, isbn);
    if (!fs.existsSync(from)) continue;
    try {
      if (!fs.existsSync(to)) { fs.renameSync(from, to); continue; }
      for (const f of fs.readdirSync(from)) if (!fs.existsSync(path.join(to, f))) fs.renameSync(path.join(from, f), path.join(to, f));
      if (!fs.readdirSync(from).length) fs.rmdirSync(from);
      else console.error(`[bookshelf] memory: ${from} still has files that also exist in ${to}; left in place`);
    } catch (err) {
      console.error(`[bookshelf] memory: could not move ${from} to ${to} (${(err as Error).message})`);
    }
  }
}

// Write one book's state and re-render every Markdown file that depends on it.
export function saveBook(state: State, book: Book, books: Book[]) {
  const s = bookState(state, book.id);
  s.updated = new Date().toISOString();
  const dir = bookDir(book.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, STATE_FILE), JSON.stringify(s, null, 2) + "\n");
  renderBook(s, book, dir);
  renderIndexes(state, books);
}

function renderBook(s: BookState, book: Book, dir: string) {
  const chapters = chapterNumbers(book);
  const lines = [`# ${book.title}`, ""];
  const pos = s.lastChapter !== undefined ? book.chapters[s.lastChapter] : undefined;
  lines.push(pos ? `Reading: ${where(book, s.lastChapter!)} (unit ${s.lastChapter! + 1} of ${book.chapters.length}).` : "Not started.");
  lines.push("");
  lines.push("| Chapter | Quizzes | Answered | Correct | Explained | Passages | File |", "|---|---|---|---|---|---|---|");
  for (const [n, units] of chapters) {
    const stats = chapterStats(s, book, units);
    const file = chapterFile(n);
    const has = stats.answered || stats.passages || stats.explained;
    if (has) fs.writeFileSync(path.join(dir, file), renderChapter(s, book, n, units));
    else if (fs.existsSync(path.join(dir, file))) fs.rmSync(path.join(dir, file));
    lines.push(`| ${typeof n === "number" ? `${n} ` : ""}${titleOf(book, units)} | ${stats.total} | ${stats.answered} | ${stats.correct} | ${stats.explained} | ${stats.passages} | ${has ? `[${file}](${file})` : "–"} |`);
  }
  lines.push(...renderDepth(s, book, dir));
  fs.writeFileSync(path.join(dir, "MEMORY.md"), lines.join("\n") + "\n");
}

// The sections the reader chose a depth for, with who has read each one, and the marks worth revisiting.
function renderDepth(s: BookState, book: Book, dir: string): string[] {
  const t = tally(dir);
  const out: string[] = [];
  const marked = book.chapters.map((c, i) => ({ c, i, m: c.locator ? s.marks[c.locator] : undefined })).filter((x) => x.m);
  if (marked.length) {
    out.push("", "## Chosen depth", "", "| Section | Choice | Marked | You opened it | Model read the text | Explained back |", "|---|---|---|---|---|---|");
    for (const { c, i, m } of marked) {
      const u = t.get(c.locator!);
      out.push(`| ${unitLabel(book, i)} | ${DEPTH_LABEL[m!.depth]} | ${m!.at.slice(0, 10)} | ${u?.readerReads ?? 0}${u?.lastRead ? ` (last ${u.lastRead.slice(0, 10)})` : ""} | ${u?.modelReads ?? 0} | ${explainedCell(s, c.locator!, i)} |`);
    }
  }
  const suggestions = book.chapters.flatMap((c, i) => {
    const sg = c.locator ? suggestion(s, c.locator, t.get(c.locator)) : undefined;
    return sg ? [`- ${unitLabel(book, i)}: ${sg.text}`] : [];
  });
  if (suggestions.length) out.push("", "## Suggestions", "", ...suggestions);
  return out;
}

// The latest explanation of a section: the model's verdict and date, or "not checked".
function explainedCell(s: BookState, locator: string, unit: number): string {
  const e = s.explanations.filter((x) => (x.locator ?? "") === locator || (!x.locator && x.unit === unit)).at(-1);
  return e ? `${e.verdict?.result ?? "not checked"} ${e.at.slice(0, 10)}` : "–";
}

function renderChapter(s: BookState, book: Book, n: number | string, units: number[]): string {
  const answers = units.flatMap((u) => book.chapters[u].blocks.map((b, i) => ({ u, i, b, chosen: s.quiz[quizKey(book, u, i)] })).filter((x) => x.b.type === "quiz" && x.chosen !== undefined));
  const passages = s.passages.filter((p) => units.includes(p.unit));
  const explanations = s.explanations.filter((e) => units.includes(e.unit));
  const times = [...answers.map(() => s.updated ?? ""), ...passages.map((p) => p.at), ...explanations.map((e) => e.at)].filter(Boolean).sort();
  const out = [
    "---",
    `source: tool`,
    `written_by: personal-bookshelf`,
    `derived_from: ${book.sourceUrl ?? book.id} (chapter ${n})`,
    ...(book.chapters[units[0]].part?.locator ? [`locator: ${book.chapters[units[0]].part!.locator}`] : []),
    `book: ${book.title}`,
    `chapter: ${n}`,
    `topics: [${titleOf(book, units).toLowerCase().replace(/[^a-z0-9 ]+/g, "")}]`,
    `created: ${times[0] ?? s.updated}`,
    `updated: ${s.updated}`,
    "---",
    "",
    `# ${book.title}, ch. ${n}: ${titleOf(book, units)}`,
    "",
  ];
  if (answers.length) {
    out.push("## Quiz answers", "");
    for (const a of answers) {
      const q = a.b as Extract<Book["chapters"][number]["blocks"][number], { type: "quiz" }>;
      const ok = a.chosen === q.answer;
      const r = s.retries[quizKey(book, a.u, a.i)];
      out.push(`- ${ok ? "Correct" : "Wrong"}: ${q.question} Chose "${q.options[a.chosen]}".${ok ? "" : ` Answer: "${q.options[q.answer]}".`} ${q.explanation}${q.cite ? ` (ch. ${q.cite.chapter} › ${q.cite.section}${q.cite.heading ? ` › ${q.cite.heading}` : ""})` : ""}${r ? ` ${retryLine(r)}` : ""}`);
    }
    out.push("");
  }
  if (explanations.length) {
    out.push("## Explained back", "");
    for (const e of explanations) {
      out.push(`${where(book, e.unit)}, ${e.at.slice(0, 10)}:`, "", `> ${e.text.split("\n").join("\n> ")}`, "");
      out.push(e.verdict ? `Model's check (${e.verdict.at.slice(0, 10)}): ${e.verdict.result}. ${e.verdict.note}` : "Not checked yet.", "");
    }
  }
  if (passages.length) {
    out.push("## Passages sent to chat", "");
    for (const p of passages) {
      out.push(`> ${p.text.split("\n").join("\n> ")}`, "", `— ${where(book, p.unit)}${p.heading ? ` › ${p.heading}` : ""}, ${p.at.slice(0, 10)}, ${p.anchor}`, "");
    }
  }
  return out.join("\n");
}

function renderIndexes(state: State, books: Book[]) {
  const known = books.filter((b) => state.books[b.id]);
  const learning = path.join(MEMORY_ROOT, "learning");
  fs.mkdirSync(learning, { recursive: true });
  const rows = known.map((b) => {
    const s = state.books[b.id];
    const stats = totals(s, b);
    const pos = s.lastChapter !== undefined ? where(b, s.lastChapter) : "not started";
    return `- [${b.title}](${b.id}/MEMORY.md) — ${pos}; quizzes ${stats.correct}/${stats.answered} correct of ${stats.total}; ${stats.passages} passages`;
  });
  fs.writeFileSync(path.join(learning, "MEMORY.md"), ["# Learning", "", "Reading progress, quiz results and passages sent to chat, per book. Written by the personal bookshelf MCP app.", "", ...rows, ""].join("\n"));
  fs.writeFileSync(path.join(MEMORY_ROOT, "MEMORY.md"), [
    "# Bookshelf memory",
    "",
    "Memory root of the personal bookshelf app. Nothing here is a harness's own memory; discover it by search.",
    "",
    ...known.map((b) => `- [${b.title}](learning/${b.id}/MEMORY.md) — ${state.books[b.id].lastChapter !== undefined ? where(b, state.books[b.id].lastChapter!) : "not started"}`),
    "",
  ].join("\n"));
}

/* ---------- helpers ---------- */

// Reading units grouped by book chapter number (or the unit's own title for books without parts).
function chapterNumbers(book: Book): [number | string, number[]][] {
  const m = new Map<number | string, number[]>();
  book.chapters.forEach((c, i) => {
    const key = c.part?.number ?? c.part?.title ?? c.title;
    (m.get(key) ?? m.set(key, []).get(key)!).push(i);
  });
  return [...m.entries()];
}

function chapterFile(n: number | string) {
  return typeof n === "number" ? `ch-${String(n).padStart(2, "0")}.md` : `${String(n).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
}

function titleOf(book: Book, units: number[]) {
  const c = book.chapters[units[0]];
  return c.part?.title ?? c.title;
}

function where(book: Book, unit: number) {
  const c = book.chapters[unit];
  if (!c) return `unit ${unit + 1}`;
  return c.part ? `${c.part.number ? `ch. ${c.part.number} ` : ""}"${c.part.title}"${c.part.title === c.title ? "" : ` › "${c.title}"`}` : `"${c.title}"`;
}

function chapterStats(s: BookState, book: Book, units: number[]) {
  let total = 0, answered = 0, correct = 0;
  for (const u of units) book.chapters[u].blocks.forEach((b, i) => {
    if (b.type !== "quiz") return;
    total++;
    const chosen = s.quiz[quizKey(book, u, i)];
    if (chosen === undefined) return;
    answered++;
    if (chosen === b.answer) correct++;
  });
  return { total, answered, correct, explained: s.explanations.filter((e) => units.includes(e.unit)).length, passages: s.passages.filter((p) => units.includes(p.unit)).length };
}

function totals(s: BookState, book: Book) {
  return chapterNumbers(book).map(([, units]) => chapterStats(s, book, units)).reduce((a, x) => ({ total: a.total + x.total, answered: a.answered + x.answered, correct: a.correct + x.correct, passages: a.passages + x.passages }), { total: 0, answered: 0, correct: 0, passages: 0 });
}
