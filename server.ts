import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer, ProtocolError, ProtocolErrorCode, ResourceTemplate } from "@modelcontextprotocol/server";
import type { CallToolResult } from "@modelcontextprotocol/server";
import { SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { contentsMarkdown, findUnit, toLocator, toUri, unitMarkdown } from "./data/book-resources.js";
import { codeFiles, codeMarkdown, codeUri } from "./data/code.js";
import type { Book } from "./data/books.js";
import { aliases, canonicalId, getBooks, getLibrary } from "./data/library.js";
import { bookDir, bookState, loadState, MEMORY_ROOT, quizKey, saveBook } from "./data/memory.js";
import { DEPTH_GUIDANCE, DEPTH_LABEL, INSTRUCTIONS, marksSummary, suggestion, tally, unitLabel, unitsFor } from "./data/depth.js";
import { loadSkills, skillSource } from "./data/skills.js";
import { cite, citationsMeta, type Cited } from "./data/citations.js";
import { extensionOrigin } from "./data/trust.js";
import { logUsage } from "./data/usage.js";
import { attachGroups, shelfGroups } from "./data/groups.js";
import { isDue, recordAnswer } from "./data/retry.js";
import { prepareUnit } from "./data/source.js";
import { oreillyEnabled, searchOreilly, type OreillyResult } from "./integrations/oreilly.js";

const DIST_DIR = path.join(import.meta.dirname, "dist");
const RESOURCE_URI = "ui://personal-bookshelf/app.html";

// Reading state lives in the memory directory (data/memory.ts) and is loaded once at startup.
const state = loadState(aliases);
console.error(`[bookshelf] memory root ${MEMORY_ROOT} (${Object.keys(state.books).length} books)`);
const progress = {
  // The saved locator wins over the unit index, which shifts if a book's units are divided differently.
  get: (book: Book) => {
    const s = state.books[book.id];
    const byLocator = s?.lastLocator ? book.chapters.findIndex((c) => c.locator === s.lastLocator) : -1;
    return byLocator >= 0 ? byLocator : s?.lastChapter !== undefined ? Math.min(s.lastChapter, book.chapters.length - 1) : undefined;
  },
  has: (id: string) => state.books[id]?.lastChapter !== undefined,
};
const shelfExtras: Book[] = []; // titles added from the optional O'Reilly search
// Books load at startup so extension tools, skills and book resources can be registered on every
// per-request server.
const library = await getLibrary();
const { extensions } = library;
const realBooks = library.books.filter((b) => b.source);
const skills = loadSkills(realBooks.map((b) => b.id));
// Skill listings change only when the server restarts with different bundle files. The SDK sends the
// cache hint on 2026-07-28 connections only.
// Groups (io.modelcontextprotocol/groups, draft): books, then chapters, then a chapter's sections as resources.
// GROUPS_TOP=chapters lists the chapters in groups/list instead of the books.
const GROUPS = shelfGroups(realBooks, (book) => skills.find((s) => s.root.startsWith(`skill://${book.id}/`))?.entry.frontmatter.description, process.env.GROUPS_TOP === "chapters" ? "chapters" : "books");
const SKILLS = new SkillsExtension({ source: skillSource(skills), cacheHint: { ttlMs: 300_000, cacheScope: "public" } });

// Convention: `content` is the short summary the model reads; `structuredContent` is the full payload for the UI.
// `meta` carries the citations for a client that declared the extension (`citationsMeta`).
function reply(text: string, structuredContent: Record<string, unknown>, meta: { _meta?: Record<string, unknown> } = {}): CallToolResult {
  return { content: [{ type: "text", text }], structuredContent, ...meta } as CallToolResult;
}

// Quiz progress per book chapter: how many quiz blocks the chapter has, how many the user has
// answered, and how many of those were right. Answers are keyed by reading unit and block index.
export interface ChapterQuiz { number?: number; title: string; total: number; answered: number; correct: number }

function quizProgress(book: Book): ChapterQuiz[] {
  const answers = state.books[book.id]?.quiz;
  const byTitle = new Map<string, ChapterQuiz>();
  book.chapters.forEach((c, unit) => {
    const title = c.part?.title ?? c.title;
    let q = byTitle.get(title);
    if (!q) { q = { number: c.part?.number, title, total: 0, answered: 0, correct: 0 }; byTitle.set(title, q); }
    c.blocks.forEach((b, i) => {
      if (b.type !== "quiz") return;
      q!.total++;
      const chosen = answers?.[quizKey(book, unit, i)];
      if (chosen === undefined) return;
      q!.answered++;
      if (chosen === b.answer) q!.correct++;
    });
  });
  return [...byTitle.values()].filter((q) => q.total > 0);
}

// Missed quiz questions due for review, per block, in a unit marked learn or check: block index -> date of the last miss.
function dueQuizzes(book: Book, unit: number, now = Date.now()): Record<number, string> {
  const s = state.books[book.id];
  const loc = book.chapters[unit].locator;
  const depth = loc ? s?.marks[loc]?.depth : undefined;
  if (!s || (depth !== "learn" && depth !== "check")) return {};
  const out: Record<number, string> = {};
  book.chapters[unit].blocks.forEach((b, i) => {
    const r = s.retries[quizKey(book, unit, i)];
    if (b.type === "quiz" && isDue(r, now)) out[i] = [...r.history].reverse().find((a) => !a.correct)!.at;
  });
  return out;
}

// The reader's explanations of one unit, oldest first. Matched by locator so they survive changes to how units are divided.
function explanationsFor(book: Book, unit: number) {
  const loc = book.chapters[unit]?.locator;
  return (state.books[book.id]?.explanations ?? []).filter((e) => (loc ? e.locator === loc : e.unit === unit));
}

function dueCounts(book: Book): Record<number, number> {
  return Object.fromEntries(book.chapters.flatMap((_, i) => { const n = Object.keys(dueQuizzes(book, i)).length; return n ? [[i, n]] : []; }));
}

function quizTotals(qs: ChapterQuiz[]) {
  return qs.reduce((a, q) => ({ total: a.total + q.total, answered: a.answered + q.answered, correct: a.correct + q.correct }), { total: 0, answered: 0, correct: 0 });
}

async function allBooks() {
  return [...(await getBooks()), ...shelfExtras];
}

async function shelfBooks() {
  const all = await allBooks();
  return all.map((b) => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      authors: b.authors,
      year: b.year,
      pages: b.pages,
      tags: b.tags,
      accent: b.accent,
      chapterCount: b.chapters.length,
      lastChapter: progress.get(b) ?? null,
      chapters: b.chapters.map((c) => c.title),
      // Book chapters (a chapter may span several sections when loaded from Markdown).
      parts: [...new Set(b.chapters.map((c) => c.part?.title ?? c.title))],
      quiz: quizTotals(quizProgress(b)),
    }));
}

// Optional integrations the reader shows controls for.
const integrations = () => ({ search: oreillyEnabled() ? "O'Reilly" : null });

async function shelfPayload() {
  return { kind: "shelf" as const, books: await shelfBooks(), integrations: integrations() };
}

// A book not yet started opens at chapter 1, past any front matter.
function firstChapter(book: Book): number {
  return Math.max(0, book.chapters.findIndex((c) => c.part?.number === 1));
}

// The book the landing view opens: the one read most recently, else the first real one.
async function continueBook(): Promise<Book | undefined> {
  const all = await allBooks();
  return all.find((b) => b.id === state.lastOpened) ?? all.find((b) => progress.has(b.id)) ?? all.find((b) => b.source) ?? all[0];
}

async function persist(book: Book) {
  try { saveBook(state, book, await allBooks()); } catch (err) { console.error(`[bookshelf] memory: ${(err as Error).message}`); }
}

function chapterPayload(book: Book, index: number) {
  const chapter = book.chapters[index];
  const interactives = chapter.blocks.filter((b) => b.type === "quiz" || b.type === "chart" || b.type === "widget" || b.type === "tool" || (b.type === "code" && b.runnable)).length;
  const figures = chapter.blocks.filter((b) => b.type === "figure").length;
  const s = bookState(state, book.id);
  // Counted before this opening is logged, so a section left unread still shows as unread.
  const counts = tally(bookDir(book.id));
  const mark = chapter.locator ? s.marks[chapter.locator] : undefined;
  const suggest = chapter.locator ? suggestion(s, chapter.locator, counts.get(chapter.locator)) : undefined;
  const moved = s.lastChapter !== index || state.lastOpened !== book.id;
  s.lastChapter = index;
  s.lastLocator = chapter.locator;
  state.lastOpened = book.id;
  if (moved) { s.opened = new Date().toISOString(); void persist(book); }
  // A question due for review goes back to the reader unanswered.
  const due = dueQuizzes(book, index);
  const dueCount = Object.keys(due).length;
  const answers: Record<number, number> = {};
  chapter.blocks.forEach((b, i) => {
    const chosen = b.type === "quiz" && !(i in due) ? s.quiz[quizKey(book, index, i)] : undefined;
    if (chosen !== undefined) answers[i] = chosen;
  });
  const where = chapter.part
    ? `${chapter.part.number ? `chapter ${chapter.part.number} "${chapter.part.title}"` : chapter.part.title}${chapter.part.title === chapter.title ? "" : `, section "${chapter.title}"`} (unit ${index + 1} of ${book.chapters.length})`
    : `chapter ${index + 1} of ${book.chapters.length}: "${chapter.title}"`;
  // The reader shows the unit's text; the model gets its summary from the bundle.
  let cited: Cited | undefined;
  if (chapter.locator) {
    const covers = `${chapter.part?.number ? `ch. ${chapter.part.number} › ` : ""}${chapter.part?.title ?? chapter.title}${chapter.part && chapter.part.title !== chapter.title ? ` › ${chapter.title}` : ""}`;
    cited = cite(book, [{ locator: chapter.locator, covers }]);
    logUsage(book.id, { event: "displayed", locator: chapter.locator, via: book.source?.kind ?? "epub", consumer: "reader" });
    logUsage(book.id, { event: "retrieved", locator: chapter.locator, via: "bundle", artifact: "index.md", consumer: "model" });
  }
  const depthNote = (mark && mark.depth !== "handoff" ? ` ${DEPTH_GUIDANCE[mark.depth]}` : "")
    + (dueCount ? ` ${dueCount} quiz question${dueCount > 1 ? "s" : ""} the reader missed ${dueCount > 1 ? "are" : "is"} due for review in this section. Let the reader answer before you discuss ${dueCount > 1 ? "them" : "it"}.` : "");
  return {
    summary: `Opened "${book.title}", ${where}. ${chapter.summary} ${chapter.blocks.length} blocks, ${figures} figures, ${interactives} interactive.${depthNote}${cited ? `\n\n${cited.markdown}` : ""}`,
    citations: cited?.citations,
    data: {
      kind: "chapter" as const,
      book: { id: book.id, title: book.title, subtitle: book.subtitle, authors: book.authors, accent: book.accent, sourceUrl: book.sourceUrl, sourceLabel: book.sourceLabel },
      index,
      chapter,
      toc: book.chapters.map((c, i) => ({
        index: i, title: c.title, summary: c.summary, part: c.part, locator: c.locator,
        depth: c.locator ? s.marks[c.locator]?.depth : undefined,
        flag: c.locator ? suggestion(s, c.locator, counts.get(c.locator))?.kind : undefined,
      })),
      quizProgress: quizProgress(book),
      answers,
      due,
      dueCounts: dueCounts(book),
      explanations: explanationsFor(book, index),
      integrations: integrations(),
      depth: mark?.depth,
      suggestion: suggest,
    },
  };
}

// Set or clear the reader's depth for the units a locator names. Returns the units changed.
async function setDepth(book: Book, locator: string, depth: "learn" | "check" | "handoff" | null, wholeChapter: boolean) {
  const units = unitsFor(book, locator, wholeChapter).filter((i) => book.chapters[i].locator);
  const s = bookState(state, book.id);
  const at = new Date().toISOString();
  for (const i of units) {
    const loc = book.chapters[i].locator!;
    if (depth) s.marks[loc] = { depth, at };
    else delete s.marks[loc];
  }
  if (units.length) await persist(book);
  return units;
}

async function lookup(bookId: string): Promise<Book | undefined> {
  const id = canonicalId(bookId);
  return (await getBooks()).find((b) => b.id === id) ?? shelfExtras.find((b) => b.id === id);
}

export function createServer(): McpServer {
  const server = new McpServer(
    { name: "Personal Bookshelf", version: "0.1.0" },
    {
      // INSTRUCTIONS=off sends no server instructions.
      instructions: process.env.INSTRUCTIONS === "off" ? undefined : [
        skills.length ? `Each book on the shelf has a navigation skill served by this server: ${skills.map((s) => s.entry.uri).join(", ")}. Book sections are readable as book:// resources.` : "",
        INSTRUCTIONS,
      ].filter(Boolean).join(" "),
    },
  );
  server.server.registerCapabilities({ resources: {} });
  const ui = { resourceUri: RESOURCE_URI };

  registerAppTool(
    server,
    "bookshelf_show",
    {
      title: "Show bookshelf",
      description: "Show the user's personal bookshelf of books they own. Opens on the book they were reading last, with the shelf as a drawer.",
      inputSchema: {},
      _meta: { ui },
    },
    async () => {
      const book = await continueBook();
      const at = book ? Math.min(progress.get(book) ?? firstChapter(book), book.chapters.length - 1) : 0;
      if (book) await prepareUnit(book, book.chapters[at].blocks);
      const reading = book ? chapterPayload(book, Math.min(progress.get(book) ?? firstChapter(book), book.chapters.length - 1)) : null;
      const books = await shelfBooks(); // after chapterPayload, so the shelf shows the book as in progress
      const inProgress = books.filter((b) => b.lastChapter !== null).length;
      const titles = books.map((b) => `${b.title} (${b.id})`).join("; ");
      const quiz = book ? quizTotals(quizProgress(book)) : null;
      const cont = reading ? ` Continue reading: ${reading.summary}${quiz?.total ? ` Quizzes: ${quiz.answered} of ${quiz.total} answered, ${quiz.correct} correct.` : ""}` : "";
      const marks = (await allBooks()).map((b) => marksSummary(b, state.books[b.id])).filter(Boolean);
      return reply(`Bookshelf with ${books.length} books, ${inProgress} in progress. Titles: ${titles}.${cont}${marks.length ? `\n\n${marks.join("\n")}` : ""}`, { kind: "home", books, reading: reading?.data ?? null, integrations: integrations() });
    },
  );

  registerAppTool(
    server,
    "book_open",
    {
      title: "Open a book",
      description: "Open a book from the shelf at a reading unit (1-based; a book chapter may span several units, see the shelf's chapter list). Defaults to where the user left off.",
      inputSchema: { bookId: z.string(), chapter: z.number().int().min(1).optional() },
      _meta: { ui },
    },
    async ({ bookId, chapter }, ctx) => {
      const book = await lookup(bookId);
      if (!book) return { content: [{ type: "text", text: `No book with id "${bookId}".` }], isError: true };
      const index = Math.min((chapter ?? (progress.get(book) ?? 0) + 1) - 1, book.chapters.length - 1);
      await prepareUnit(book, book.chapters[index].blocks);
      const { summary, data, citations } = chapterPayload(book, index);
      return reply(summary, data, citationsMeta(server, ctx, citations));
    },
  );

  // App-only: the reader's chapter navigation. Hidden from the model.
  registerAppTool(
    server,
    "book_chapter",
    {
      title: "Go to chapter",
      description: "Navigate to a chapter (0-based index) from the reader UI.",
      inputSchema: { bookId: z.string(), index: z.number().int().min(0) },
      _meta: { ui: { ...ui, visibility: ["app"] } },
    },
    async ({ bookId, index }, ctx) => {
      const book = await lookup(bookId);
      if (!book) return { content: [{ type: "text", text: `No book with id "${bookId}".` }], isError: true };
      const at = Math.min(index, book.chapters.length - 1);
      await prepareUnit(book, book.chapters[at].blocks);
      const { summary, data, citations } = chapterPayload(book, at);
      return reply(summary, data, citationsMeta(server, ctx, citations));
    },
  );

  // App-only: record a quiz answer from the reader. Returns the book's per-chapter quiz progress.
  registerAppTool(
    server,
    "quiz_answer",
    {
      title: "Answer a quiz",
      description: "Record the option chosen for a quiz block (reading unit index and block index, both 0-based).",
      inputSchema: { bookId: z.string(), index: z.number().int().min(0), block: z.number().int().min(0), choice: z.number().int().min(0) },
      _meta: { ui: { ...ui, visibility: ["app"] } },
    },
    async ({ bookId, index, block, choice }) => {
      const book = await lookup(bookId);
      const q = book?.chapters[index]?.blocks[block];
      if (!book || !q || q.type !== "quiz") return { content: [{ type: "text", text: "No such quiz." }], isError: true };
      const s = bookState(state, book.id);
      const key = quizKey(book, index, block);
      s.quiz[key] = choice;
      const r = recordAnswer(s.retries[key], choice, choice === q.answer);
      if (r) s.retries[key] = r;
      await persist(book);
      const unit = book.chapters[index].locator;
      if (unit) logUsage(book.id, { event: "engaged", locator: unit, via: "bundle", artifact: "overlays/quizzes.json", consumer: "reader" });
      const qp = quizProgress(book);
      const t = quizTotals(qp);
      return reply(`Quiz progress for "${book.title}": ${t.answered} of ${t.total} answered, ${t.correct} correct.`, { kind: "progress", bookId, quizProgress: qp, quiz: t, dueCounts: dueCounts(book) });
    },
  );

  // App-only: a passage the reader sent to chat. Kept in the book's memory file with its anchor.
  registerAppTool(
    server,
    "note_passage",
    {
      title: "Note a passage",
      description: "Record a passage the user sent to chat from the reader (reading unit and block, both 0-based).",
      inputSchema: { bookId: z.string(), index: z.number().int().min(0), block: z.number().int().min(0), heading: z.string().optional(), anchor: z.string(), text: z.string().max(4000) },
      _meta: { ui: { ...ui, visibility: ["app"] } },
    },
    async ({ bookId, index, block, heading, anchor, text }) => {
      const book = await lookup(bookId);
      if (!book) return { content: [{ type: "text", text: `No book with id "${bookId}".` }], isError: true };
      const s = bookState(state, book.id);
      s.passages.push({ unit: index, block, heading, anchor, text, at: new Date().toISOString() });
      await persist(book);
      const unit = book.chapters[index]?.locator;
      if (unit) logUsage(book.id, { event: "grounded", locator: anchor.startsWith("book:") ? anchor : unit, unit, via: book.source?.kind ?? "epub", consumer: "model" });
      return { content: [{ type: "text", text: `Noted a passage from "${book.title}" (${s.passages.length} in memory).` }], structuredContent: { kind: "noted", bookId, count: s.passages.length } };
    },
  );

  // The reader's choice of depth for a section or chapter. Called from the reader, and by the model
  // when the reader says in chat that they want to learn a topic themselves or hand it off.
  registerAppTool(
    server,
    "learning_mark",
    {
      title: "Choose how deep to go",
      description: "Record how deep the reader wants to go on a book section: 'learn' (learn it myself; tutor, do not answer from the text), 'check' (know enough to check your answers), 'handoff' (you may read it and answer), or null to clear. Use the section's locator from book://<isbn>; set wholeChapter to apply to every section of its chapter. Only call this when the reader asks.",
      inputSchema: {
        bookId: z.string(),
        locator: z.string().describe("book:<isbn>/<file>#<id>, a section or chapter locator"),
        depth: z.enum(["learn", "check", "handoff"]).nullable(),
        wholeChapter: z.boolean().optional(),
      },
      _meta: { ui },
    },
    async ({ bookId, locator, depth, wholeChapter }) => {
      const book = await lookup(bookId);
      if (!book) return { content: [{ type: "text", text: `No book with id "${bookId}".` }], isError: true };
      const units = await setDepth(book, locator, depth, !!wholeChapter);
      if (!units.length) return { content: [{ type: "text", text: `No section at ${locator}. Read book://${book.id} for the locators.` }], isError: true };
      const what = units.length === 1 ? unitLabel(book, units[0]) : `${units.length} sections of ${book.chapters[units[0]].part?.title ?? book.chapters[units[0]].title}`;
      const text = depth ? `Marked ${what} in "${book.title}" as "${DEPTH_LABEL[depth].toLowerCase()}". ${DEPTH_GUIDANCE[depth]}` : `Cleared the mark on ${what} in "${book.title}".`;
      const marks = Object.fromEntries(Object.entries(bookState(state, book.id).marks).map(([k, m]) => [k, m.depth]));
      return reply(text, { kind: "marked", bookId: book.id, marks });
    },
  );

  // App-only: the reader's explanation of a section in their own words. Recorded, then sent to chat by
  // the app with the message returned here, which asks the model to check it and call explain_verdict.
  registerAppTool(
    server,
    "explain_back",
    {
      title: "Explain a section back",
      description: "Record the reader's own explanation of a reading unit (0-based index).",
      inputSchema: { bookId: z.string(), index: z.number().int().min(0), text: z.string().min(1).max(4000) },
      _meta: { ui: { ...ui, visibility: ["app"] } },
    },
    async ({ bookId, index, text }) => {
      const book = await lookup(bookId);
      const c = book?.chapters[index];
      if (!book || !c) return { content: [{ type: "text", text: "No such section." }], isError: true };
      const s = bookState(state, book.id);
      const e = { id: `e${Date.now().toString(36)}`, unit: index, locator: c.locator, text, at: new Date().toISOString() };
      s.explanations.push(e);
      await persist(book);
      const source = c.locator ? ` Read ${toUri(c.locator)} for the text.` : "";
      const message = [
        `Here is my explanation of ${unitLabel(book, index)} in "${book.title}". Check it against the section.${source} Tell me what I got right and what I missed or got wrong, without retelling the section. Then call explain_verdict with bookId "${book.id}" and id "${e.id}".`,
        "",
        text.split("\n").map((l) => `> ${l}`).join("\n"),
      ].join("\n");
      return reply(`Recorded an explanation of ${unitLabel(book, index)}.`, { kind: "explained", bookId: book.id, index, message, explanations: explanationsFor(book, index) });
    },
  );

  registerAppTool(
    server,
    "explain_verdict",
    {
      title: "Check an explanation",
      description: "Record your check of the reader's explanation of a book section, after comparing it with the section text. result: 'right' (the main ideas are correct), 'partly' (correct but missing or blurring something important), 'wrong' (a main idea is wrong). note: one or two sentences on what was right and what was missed, addressed to the reader. Call it only for an explanation id the reader sent.",
      inputSchema: { bookId: z.string(), id: z.string(), result: z.enum(["right", "partly", "wrong"]), note: z.string().max(1000) },
      _meta: { ui },
    },
    async ({ bookId, id, result, note }) => {
      const book = await lookup(bookId);
      const e = book && state.books[book.id]?.explanations.find((x) => x.id === id);
      if (!book || !e) return { content: [{ type: "text", text: `No explanation "${id}" in "${bookId}".` }], isError: true };
      e.verdict = { result, note, at: new Date().toISOString() };
      await persist(book);
      return reply(`Recorded "${result}" for the explanation of ${unitLabel(book, e.unit)}.`, { kind: "verdict", bookId: book.id, index: e.unit, explanations: explanationsFor(book, e.unit) });
    },
  );

  // Optional: search O'Reilly's catalog through its Content MCP server. Registered only when
  // OREILLY_MCP_TOKEN is set (integrations/oreilly.ts).
  if (oreillyEnabled()) {
    registerAppTool(
      server,
      "oreilly_search",
      {
        title: "Search O'Reilly",
        description: "Search the O'Reilly learning platform for titles to add to the shelf.",
        inputSchema: {
          query: z.string().max(500),
          contentTypes: z.array(z.enum(["articles", "books", "videos", "courses", "interactive", "certifications", "audiobooks", "playlists", "live"])).optional(),
        },
        _meta: { ui },
      },
      async ({ query, contentTypes }) => {
        const outcome = await searchOreilly(query, { content_types: contentTypes });
        const names = outcome.results.slice(0, 5).map((r) => r.title).join("; ");
        return reply(
          outcome.note ?? `Found ${outcome.results.length} O'Reilly titles for "${query}": ${names}.`,
          { kind: "search", query, note: outcome.note, results: outcome.results },
        );
      },
    );

    // App-only: "Add to shelf" from a search result.
    registerAppTool(
      server,
      "oreilly_add",
      {
        title: "Add to shelf",
        description: "Add an O'Reilly search result to the shelf as a placeholder.",
        inputSchema: { result: z.object({ ourn: z.string(), title: z.string(), authors: z.array(z.string()), url: z.string(), image_url: z.string(), page_count: z.number().nullable() }).passthrough() },
        _meta: { ui: { ...ui, visibility: ["app"] } },
      },
      async ({ result }) => {
        const r = result as unknown as OreillyResult;
        const id = r.ourn.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
        if (!(await lookup(id))) {
          shelfExtras.push({
            id,
            title: r.title,
            authors: r.authors,
            year: new Date().getFullYear(),
            pages: r.page_count ?? 0,
            tags: ["From O'Reilly"],
            accent: "#0071EB",
            sourceUrl: r.url,
            sourceLabel: "O'Reilly",
            chapters: [{ title: "Preview", summary: "Placeholder preview.", blocks: [
              { type: "heading", text: r.title },
              { type: "paragraph", text: "A title added from O'Reilly search is a placeholder. To read it here, buy the DRM-free EPUB and put it in the books folder." },
              { type: "callout", tone: "note", text: `Read on O'Reilly: ${r.url}` },
            ] }],
          });
        }
        const shelf = await shelfPayload();
        return reply(`Added "${r.title}" to the shelf (${shelf.books.length} books).`, shelf);
      },
    );
  }

  // Extensions from the books' bundles (books/<isbn>/extensions/), loaded only when trusted in
  // trust.json. Visible to the model and called from `tool` overlay blocks in the reader. Plain tools,
  // no UI: the answer is the text, ending with the sections it came from.
  for (const ext of extensions) {
    server.registerTool(ext.name, { title: ext.title, description: ext.description, inputSchema: ext.inputSchema }, async (args, ctx) => {
      const r = ext.run(args);
      const origin = extensionOrigin.get(ext.name);
      const book = realBooks.find((b) => b.id === origin?.isbn);
      const sources = r.sources.map((l) => ext.sources.find((s) => s.locator === l) ?? { locator: l, covers: "the book" });
      const cited = cite(book, sources);
      // Tool calls are logged with consumer "model": the server cannot tell a reader's form from a model's call.
      if (origin) for (const s of sources) logUsage(origin.isbn, { event: "cited", locator: s.locator, unit: book && findUnit(book, s.locator)?.locator, via: "bundle", artifact: origin.file, consumer: "model" });
      return {
        content: [{ type: "text", text: `${r.text}\n\n${cited.markdown}` }],
        structuredContent: { kind: "verdict", tool: ext.name, ...r.data, sources: r.sources },
        ...citationsMeta(server, ctx, cited.citations),
        ...(r.isError ? { isError: true } : {}),
      } as CallToolResult;
    });
  }

  // The book as resources: book://<isbn> is the contents, book://<isbn>/<file>#<id> one unit's text.
  for (const book of realBooks) {
    const uri = `book://${book.id}`;
    server.registerResource(`${book.title}: contents`, uri, { mimeType: "text/markdown", description: `Chapters and sections of ${book.title}, each with its book:// URI and a summary.` }, async () => {
      logUsage(book.id, { event: "retrieved", locator: `book:${book.id}`, via: "bundle", artifact: "index.md", consumer: "resource" });
      return { contents: [{ uri, mimeType: "text/markdown", text: contentsMarkdown(book, state.books[book.id]?.marks) }] };
    });
  }
  server.registerResource(
    "Book section",
    new ResourceTemplate("book://{isbn}/{file}{#id}", { list: undefined }),
    { mimeType: "text/markdown", description: "One reading unit of a book on the shelf: a chapter's opening or one of its top-level sections. The URI is the unit's locator with book: replaced by book://." },
    async (url) => {
      const locator = toLocator(url.href);
      const book = realBooks.find((b) => locator.startsWith(`book:${b.id}/`));
      const text = book && unitMarkdown(book, locator, state.books[book.id]?.marks);
      if (!book || !text) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `No book section at ${url.href}. Read book://<isbn> for the list of sections.`);
      logUsage(book.id, { event: "retrieved", locator, unit: findUnit(book, locator)?.locator, via: book.source?.kind ?? "epub", consumer: "resource" });
      return { contents: [{ uri: toUri(locator), mimeType: "text/markdown", text }] };
    },
  );

  // Companion code, code://<isbn>/<path>, from the repo pinned in the bundle's code.json.
  for (const book of realBooks) {
    for (const nb of codeFiles(book.id)) {
      const uri = codeUri(book.id, nb.path);
      const chapter = book.chapters.find((c) => c.part?.number === nb.chapter)?.part?.locator ?? `book:${book.id}`;
      server.registerResource(`${book.title}: ${nb.path}`, uri, { mimeType: "text/markdown", description: `Chapter ${nb.chapter} code from the book's companion repo.` }, async () => {
        let text: string | undefined;
        try { text = await codeMarkdown(book, nb.path); } catch (e) { throw new ProtocolError(ProtocolErrorCode.InternalError, `Could not fetch ${nb.path}: ${(e as Error).message}`); }
        if (!text) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `No notebook at ${uri}.`);
        logUsage(book.id, { event: "retrieved", locator: chapter, via: "repo", artifact: nb.path, consumer: "resource" });
        return { contents: [{ uri, mimeType: "text/markdown", text }] };
      });
    }
  }

  // Skills over MCP (io.modelcontextprotocol/skills, SEP-2640): the SDK's extension over the bundle
  // entries, attached to every per-request server.
  SKILLS.attach(server);
  attachGroups(server, GROUPS);

  registerAppResource(server, RESOURCE_URI, RESOURCE_URI, { mimeType: RESOURCE_MIME_TYPE }, async () => {
    const html = await fs.readFile(path.join(DIST_DIR, "mcp-app.html"), "utf-8");
    return { contents: [{ uri: RESOURCE_URI, mimeType: RESOURCE_MIME_TYPE, text: html }] };
  });

  return server;
}
