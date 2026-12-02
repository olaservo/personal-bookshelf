import { App, applyDocumentTheme } from "@modelcontextprotocol/ext-apps";
import type { Block, Chapter, Cite, ToolField } from "../data/books.ts";
import { widgets } from "./widgets.ts";

type QuizTotals = { total: number; answered: number; correct: number };
type ChapterQuiz = QuizTotals & { number?: number; title: string };
type ShelfBook = {
  id: string; title: string; subtitle?: string; authors: string[]; year: number; pages: number;
  tags: string[]; accent: string; chapterCount: number; lastChapter: number | null; chapters: string[]; parts: string[]; quiz: QuizTotals;
};
type Depth = "learn" | "check" | "handoff";
type Explanation = { id: string; unit: number; text: string; at: string; verdict?: { result: "right" | "partly" | "wrong"; note: string; at: string } };
type TocEntry = { index: number; title: string; summary: string; part?: { number?: number; title: string }; locator?: string; depth?: Depth; flag?: "learn" | "review" };
type SearchResult = { ourn: string; title: string; authors: string[]; display_format: string; url: string; image_url: string; page_count: number | null };
type ChapterPayload = {
  kind: "chapter"; book: { id: string; title: string; subtitle?: string; authors: string[]; accent: string; sourceUrl?: string; sourceLabel?: string };
  index: number; chapter: Chapter; toc: TocEntry[]; quizProgress: ChapterQuiz[]; answers: Record<number, number>;
  due: Record<number, string>; dueCounts: Record<number, number>; // missed questions due for review: block -> last miss, unit -> count
  explanations: Explanation[];
  integrations?: Integrations;
  depth?: Depth; suggestion?: { kind: "learn" | "review"; text: string };
};
type Integrations = { search: string | null };
type Payload =
  | { kind: "shelf"; books: ShelfBook[]; integrations?: Integrations }
  | { kind: "home"; books: ShelfBook[]; reading: ChapterPayload | null; integrations?: Integrations }
  | { kind: "search"; query: string; note?: string; results: SearchResult[] }
  | { kind: "progress"; bookId: string; quizProgress: ChapterQuiz[]; quiz: QuizTotals; dueCounts: Record<number, number> }
  | { kind: "noted"; bookId: string; count: number }
  | { kind: "marked"; bookId: string; marks: Record<string, Depth> }
  | { kind: "verdict"; bookId: string; index: number; explanations: Explanation[] }
  | ChapterPayload;

const view = document.getElementById("view")!;
const crumbs = document.getElementById("crumbs")!;
const drawer = document.getElementById("drawer")!;
const backdrop = document.getElementById("backdrop")!;
const searchForm = document.getElementById("search-form") as HTMLFormElement;
const searchInput = document.getElementById("search-input") as HTMLInputElement;

let shelf: ShelfBook[] = [];
let pendingSearch: Extract<Payload, { kind: "search" }> | null = null;
let reading: ChapterPayload | null = null; // the chapter on screen; the shelf is a drawer while set
let displayMode: "inline" | "fullscreen" | "pip" = "inline";

const app = new App({ name: "Personal Bookshelf", version: "0.1.0" }, { availableDisplayModes: ["inline", "fullscreen"] }, { autoResize: true });

app.ontoolresult = (result) => {
  if (result.isError) {
    view.innerHTML = `<p class="bs-muted">${esc(textOf(result))}</p>`;
    return;
  }
  render(result.structuredContent as Payload | undefined);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.displayMode) displayMode = ctx.displayMode;
};

// Server calls from the UI. The model does not see these results.
async function call(name: string, args: Record<string, unknown>) {
  const result = await app.callServerTool({ name, arguments: args });
  if (result.isError) {
    view.innerHTML = `<p class="bs-muted">${esc(textOf(result))}</p>`;
    return;
  }
  render(result.structuredContent as Payload | undefined);
}

// The search box shows only when the server has a search integration (O'Reilly, optional).
function showIntegrations(i: Integrations | undefined) {
  if (!i) return;
  searchForm.hidden = !i.search;
  if (i.search) { searchInput.placeholder = `Search ${i.search}`; searchInput.setAttribute("aria-label", `Search ${i.search}`); }
}

function render(p: Payload | undefined) {
  if (!p) return;
  if (p.kind === "home" || p.kind === "shelf" || p.kind === "chapter") showIntegrations(p.integrations);
  if (p.kind === "home") {
    shelf = p.books; pendingSearch = null; reading = p.reading;
    if (reading) { closeDrawer(); renderChapter(reading); } else renderShelf();
  } else if (p.kind === "shelf") { shelf = p.books; pendingSearch = null; reading ? openDrawer() : renderShelf(); }
  else if (p.kind === "search") { pendingSearch = p; if (!shelf.length) call("bookshelf_show", {}); else reading ? openDrawer() : renderShelf(); }
  else if (p.kind === "noted") { /* nothing to draw */ }
  else if (p.kind === "marked") {
    // Marks change in place, from the reader or from the model. Redraw the chapter with them.
    if (reading && reading.book.id === p.bookId) {
      for (const t of reading.toc) { t.depth = t.locator ? p.marks[t.locator] : undefined; if (t.depth) t.flag = undefined; }
      reading.depth = reading.toc[reading.index].depth;
      reading.suggestion = undefined;
      renderChapter(reading, false);
    } else if (!shelf.length) call("bookshelf_show", {});
  }
  else if (p.kind === "verdict") {
    // The model checked an explanation; show its verdict if the reader is still on that section.
    if (reading && reading.book.id === p.bookId && reading.index === p.index) { reading.explanations = p.explanations; refreshExplain(reading); }
    else if (!shelf.length) call("bookshelf_show", {});
  }
  else if (p.kind === "progress") {
    const b = shelf.find((x) => x.id === p.bookId);
    if (b) b.quiz = p.quiz;
    if (reading && reading.book.id === p.bookId) { reading.quizProgress = p.quizProgress; reading.dueCounts = p.dueCounts; refreshTocQuiz(); }
  }
  else { reading = p; closeDrawer(); renderChapter(p); }
}

/* ---------- Shelf ---------- */

// Full-page shelf: only when there is no book to continue reading. Otherwise the shelf is the drawer.
function renderShelf() {
  reading = null;
  closeDrawer();
  crumbs.innerHTML = `<span class="current">My bookshelf</span>`;
  const rows = chunk(shelf, 5);
  let html = `<div class="shelf-title"><h1>My bookshelf</h1><span class="bs-muted">${shelf.length} titles</span></div>`;
  html += searchRow(ghostBook, "shelf");
  html += rows.map((row) => `<div class="shelf">${row.map(bookEl).join("")}</div>`).join("");
  view.innerHTML = html;
  wireShelf(view);
}

function searchRow(item: (r: SearchResult, i: number) => string, cls: string) {
  if (!pendingSearch) return "";
  const s = pendingSearch;
  let html = `<div class="shelf-title"><h1>Results for “${esc(s.query)}”</h1><span><button class="bs-btn bs-btn-ghost clear-search" type="button">Clear</button></span></div>`;
  html += `<div class="${cls}">${s.results.map(item).join("")}</div>`;
  if (s.note) html += `<p class="results-note">${esc(s.note)}</p>`;
  return html;
}

function wireShelf(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-id]").forEach((el) =>
    el.addEventListener("click", () => call("book_open", { bookId: el.dataset.id })),
  );
  root.querySelectorAll<HTMLElement>(".ghost .add").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = pendingSearch!.results[Number(el.dataset.i)];
      call("oreilly_add", { result: r });
    }),
  );
  root.querySelectorAll<HTMLElement>(".ghost .open").forEach((el) =>
    el.addEventListener("click", (e) => { e.stopPropagation(); app.openLink({ url: el.dataset.url! }); }),
  );
  root.querySelector(".clear-search")?.addEventListener("click", () => {
    pendingSearch = null;
    reading ? openDrawer() : renderShelf();
  });
}

function bookEl(b: ShelfBook) {
  const pct = b.lastChapter === null ? 0 : Math.round(((b.lastChapter + 1) / b.chapterCount) * 100);
  return `<div class="book" data-id="${b.id}" style="background:${b.accent}" title="${esc(b.title)}">
    ${b.lastChapter !== null ? `<span class="badge">Ch. ${b.lastChapter + 1}</span>` : ""}
    <div><div class="title">${esc(b.title)}</div>${b.subtitle ? `<div class="subtitle">${esc(b.subtitle)}</div>` : ""}</div>
    <div class="meta">${esc(b.authors.join(", "))}<br>${b.year} · ${b.pages} pp${b.quiz.total ? ` · quiz ${b.quiz.correct}/${b.quiz.total}` : ""}<div class="progress"><i style="width:${pct}%"></i></div></div>
  </div>`;
}

/* ---------- Shelf drawer (while reading) ---------- */

function openDrawer() {
  const current = reading?.book.id;
  let html = `<div class="drawer-head"><h2>My bookshelf</h2><span class="bs-muted">${shelf.length} titles</span><button class="bs-btn bs-btn-ghost close" type="button" aria-label="Close">✕</button></div>`;
  html += searchRow(ghostRow, "drawer-list");
  html += `<div class="drawer-list">${shelf.map((b) => bookRow(b, b.id === current)).join("")}</div>`;
  drawer.innerHTML = html;
  drawer.hidden = false;
  backdrop.hidden = false;
  drawer.querySelector(".close")!.addEventListener("click", closeDrawer);
  wireShelf(drawer);
}

function closeDrawer() {
  drawer.hidden = true;
  backdrop.hidden = true;
}

function bookRow(b: ShelfBook, current: boolean) {
  const pct = b.lastChapter === null ? 0 : Math.round(((b.lastChapter + 1) / b.chapterCount) * 100);
  const where = b.lastChapter === null ? "Not started" : `${current ? "Reading" : "Continue"}: ${esc(b.chapters[b.lastChapter])}`;
  return `<div class="book-row ${current ? "current" : ""}" data-id="${b.id}">
    <i style="background:${b.accent}"></i>
    <div class="info"><b>${esc(b.title)}</b><small>${esc(b.authors.join(", "))}</small>
      <small class="where">${where}</small>
      <div class="progress"><i style="width:${pct}%"></i></div>
      ${b.quiz.total ? `<small class="quiz">${quizLabel(b.quiz)}</small>` : ""}
    </div>
  </div>`;
}

function ghostRow(r: SearchResult, i: number) {
  return `<div class="book-row ghost">
    <i></i>
    <div class="info"><b>${esc(r.title)}</b><small>${esc(r.authors.slice(0, 2).join(", "))} · ${esc(r.display_format)}${r.page_count ? ` · ${r.page_count} pp` : ""}</small>
      <div><button class="bs-btn bs-btn-primary add" data-i="${i}">Add to shelf</button> <button class="bs-btn bs-btn-ghost open" data-url="${esc(r.url)}">↗</button></div></div>
  </div>`;
}

function quizLabel(q: QuizTotals) {
  return q.answered ? `Quizzes: ${q.answered}/${q.total} answered, ${q.correct} correct` : `Quizzes: ${q.total} to try`;
}

// Per-chapter pill in the TOC: correct/total once anything is answered.
function quizPill(q: ChapterQuiz | undefined) {
  if (!q || !q.total) return "";
  const cls = q.answered === 0 ? "" : q.correct === q.total ? "done" : "part";
  return `<span class="qp ${cls}" title="${quizLabel(q)}">${q.answered ? `${q.correct}/${q.total}` : `${q.total}?`}</span>`;
}

function refreshTocQuiz() {
  if (!reading) return;
  view.querySelectorAll<HTMLElement>(".toc li[data-i]").forEach((li) => {
    li.querySelector(".rq")?.remove();
    const mark = retryMark(reading!.dueCounts[Number(li.dataset.i)]);
    if (mark) (li.querySelector(".dm") ?? li.querySelector("span:nth-child(2)"))!.insertAdjacentHTML("afterend", mark);
  });
  view.querySelectorAll<HTMLElement>(".toc li[data-part]").forEach((li) => {
    const q = reading!.quizProgress.find((x) => x.title === li.dataset.part);
    li.querySelector(".qp")?.remove();
    li.insertAdjacentHTML("beforeend", quizPill(q));
  });
}

function ghostBook(r: SearchResult, i: number) {
  return `<div class="book ghost" title="${esc(r.title)}">
    <div><div class="title">${esc(r.title)}</div><div class="subtitle">${esc(r.display_format)}</div></div>
    <div class="meta">${esc(r.authors.slice(0, 2).join(", "))}${r.page_count ? `<br>${r.page_count} pp` : ""}
      <div><button class="bs-btn bs-btn-primary add" data-i="${i}">Add to shelf</button>
      <button class="bs-btn bs-btn-ghost open" data-url="${esc(r.url)}">↗</button></div></div>
  </div>`;
}

/* ---------- Reader ---------- */

function renderChapter(p: ChapterPayload, top = true) {
  document.documentElement.style.setProperty("--bs-accent", p.book.accent);
  crumbs.innerHTML = `<a href="#" id="crumb-shelf" title="Open the shelf">☰ My bookshelf</a><span>›</span><span class="current">${esc(p.book.title)}</span>`;
  crumbs.querySelector("#crumb-shelf")!.addEventListener("click", (e) => { e.preventDefault(); drawer.hidden ? openDrawer() : closeDrawer(); });

  const toc = `<aside class="toc">
    <div class="cover"><i style="background:${p.book.accent}"></i><div><b>${esc(p.book.title)}</b><small>${esc(p.book.authors.join(", "))}</small></div></div>
    <h4>Contents</h4>
    <ol>${tocItems(p.toc, p.index, p.quizProgress, p.dueCounts)}</ol>
  </aside>`;

  const cur = p.toc[p.index];
  const kicker = cur.part
    ? `${cur.part.number ? `Chapter ${cur.part.number} · ` : ""}${esc(cur.part.title)}`
    : `Chapter ${p.index + 1} of ${p.toc.length}`;
  // The explain-back box goes after the section's text, before any footnotes and references.
  const explainBox = p.depth === "learn" || p.depth === "check" ? `<div class="explain-back">${explainInner(p)}</div>` : "";
  const explainAt = p.chapter.blocks.findIndex((b) => b.type === "heading" && /^(footnotes|references|notes)$/i.test(b.text));
  const article = `<article class="article">
    <div class="kicker">${kicker}</div>
    ${cur.locator ? depthStrip(p) : ""}
    ${retryNote(p)}
    ${p.chapter.blocks.map((b, i) => `${i === explainAt ? explainBox : ""}<div class="block" id="b${i + 1}" data-block="${i + 1}">${blockEl(b, i)}</div>`).join("")}
    ${explainAt < 0 ? explainBox : ""}
    <div class="pager">
      <button class="bs-btn bs-btn-secondary" id="prev" ${p.index === 0 ? "disabled" : ""}>← Previous</button>
      <button class="bs-btn bs-btn-primary" id="next" ${p.index === p.toc.length - 1 ? "disabled" : ""}>Next chapter →</button>
    </div>
  </article>`;

  const scroll = view.scrollTop;
  const tocScroll = view.querySelector(".toc")?.scrollTop ?? 0;
  view.innerHTML = `<div class="reader">${toc}${article}</div>`;
  view.scrollTop = top ? 0 : scroll;
  if (!top) view.querySelector(".toc")!.scrollTop = tocScroll;
  wireDepth(p);
  wireExplain(p);
  view.querySelector(".retry-go")?.addEventListener("click", (e) => {
    e.preventDefault();
    view.querySelector<HTMLElement>(".quiz.due")?.scrollIntoView({ block: "center" });
  });

  const go = (i: number) => call("book_chapter", { bookId: p.book.id, index: i });
  view.querySelectorAll<HTMLElement>(".toc li").forEach((li) => li.addEventListener("click", () => go(Number(li.dataset.i))));
  view.querySelector("#prev")!.addEventListener("click", () => go(p.index - 1));
  view.querySelector("#next")!.addEventListener("click", () => go(p.index + 1));
  if (top) view.querySelector<HTMLElement>(".toc li.active")?.scrollIntoView({ block: "nearest" });
  // External links in book text open in the host's browser, not inside the iframe. In-book links
  // (cross-references, footnotes) carry the target's unit and go there.
  view.querySelector(".article")!.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href^='http'], a[data-unit]");
    if (!a) return;
    e.preventDefault();
    if (!a.dataset.unit) { app.openLink({ url: a.href }); return; }
    const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
    if (Number(a.dataset.unit) === p.index) scrollToAnchor(id);
    else { pendingAnchor = id; go(Number(a.dataset.unit)); }
  });
  if (pendingAnchor) { scrollToAnchor(pendingAnchor); pendingAnchor = undefined; }
  wireWidgets(p);
  wireOverlays(p.chapter.blocks);
  wireSelection(p);
}

let pendingAnchor: string | undefined;

/* ---------- How deep: the reader's choice per section ---------- */

const DEPTH_LABEL: Record<Depth, string> = { learn: "Learn it myself", check: "Know enough to check", handoff: "Hand it off" };
const DEPTH_HINT: Record<Depth, string> = {
  learn: "The model tutors you on this section and won't answer from it for you.",
  check: "The model answers, then names what to verify here.",
  handoff: "The model may read this section and answer from it.",
};

function depthStrip(p: ChapterPayload) {
  const cur = p.toc[p.index];
  const group = p.toc.filter((t) => cur.part && t.part?.title === cur.part.title);
  const buttons = (Object.keys(DEPTH_LABEL) as Depth[]).map((d) =>
    `<button type="button" class="d-opt d-${d}" data-d="${d}" aria-pressed="${p.depth === d}" title="${esc(DEPTH_HINT[d])}">${DEPTH_LABEL[d]}</button>`).join("");
  return `<div class="depth" role="group" aria-label="How deep do you want to go on this section?">
    <span class="d-q">How deep?</span>${buttons}
    ${group.length > 1 ? `<label class="d-all"><input type="checkbox"> whole chapter</label>` : ""}
    ${p.depth ? `<button type="button" class="d-clear bs-btn-ghost" title="Clear the mark">Clear</button>` : ""}
    <div class="d-note">${p.suggestion ? esc(p.suggestion.text) : p.depth ? esc(DEPTH_HINT[p.depth]) : "Choose what you want to learn yourself and what the model can read for you."}</div>
  </div>`;
}

function wireDepth(p: ChapterPayload) {
  const strip = view.querySelector<HTMLElement>(".depth");
  const locator = p.toc[p.index].locator;
  if (!strip || !locator) return;
  const send = (depth: Depth | null) => call("learning_mark", {
    bookId: p.book.id, locator, depth, wholeChapter: !!strip.querySelector<HTMLInputElement>(".d-all input")?.checked,
  });
  strip.querySelectorAll<HTMLElement>(".d-opt").forEach((b) => b.addEventListener("click", () => send(b.dataset.d as Depth)));
  strip.querySelector(".d-clear")?.addEventListener("click", () => send(null));
}

/* ---------- Explain it back: the reader's own words, checked by the model ---------- */

const VERDICT_LABEL = { right: "Right", partly: "Partly right", wrong: "Not right" } as const;

function explainInner(p: ChapterPayload) {
  const past = p.explanations.map((e) => `<li><div class="eb-when">${new Date(e.at).toLocaleDateString()}${e.verdict ? ` · <b class="eb-${e.verdict.result}">${VERDICT_LABEL[e.verdict.result]}</b>` : " · not checked yet"}</div>
    <blockquote>${esc(e.text)}</blockquote>${e.verdict ? `<div class="eb-note">${esc(e.verdict.note)}</div>` : ""}</li>`).join("");
  return `<div class="label">Explain it back</div>
    <p class="eb-hint">Write what this section says in your own words. The model checks it against the text and tells you what you missed.</p>
    <textarea class="eb-text" rows="4" maxlength="4000" placeholder="In my own words…"></textarea>
    <button type="button" class="bs-btn bs-btn-primary eb-send">Send to chat to check</button>
    ${past ? `<ol class="eb-past">${past}</ol>` : ""}`;
}

function refreshExplain(p: ChapterPayload) {
  const box = view.querySelector<HTMLElement>(".explain-back");
  if (!box) return;
  const draft = box.querySelector<HTMLTextAreaElement>(".eb-text")?.value ?? "";
  box.innerHTML = explainInner(p);
  box.querySelector<HTMLTextAreaElement>(".eb-text")!.value = draft;
  wireExplain(p);
}

function wireExplain(p: ChapterPayload) {
  const box = view.querySelector<HTMLElement>(".explain-back");
  if (!box) return;
  const input = box.querySelector<HTMLTextAreaElement>(".eb-text")!;
  const send = box.querySelector<HTMLButtonElement>(".eb-send")!;
  send.addEventListener("click", async () => {
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    send.disabled = true;
    try {
      const r = await app.callServerTool({ name: "explain_back", arguments: { bookId: p.book.id, index: p.index, text } });
      if (r.isError) { showToast(textOf(r)); return; }
      const sc = r.structuredContent as { message: string; explanations: Explanation[] };
      p.explanations = sc.explanations;
      input.value = "";
      refreshExplain(p);
      try {
        const m = await app.sendMessage({ role: "user", content: [{ type: "text", text: sc.message }] });
        showToast(m.isError ? "Saved. The host declined the message." : "Sent to chat. The verdict shows here when the model replies.");
      } catch {
        showToast("Saved. This host does not support sending messages.");
      }
    } finally {
      send.disabled = false;
    }
  });
}

// Missed quiz questions due again in this section (data/retry.ts).
function retryNote(p: ChapterPayload) {
  const n = Object.keys(p.due).length;
  return n ? `<div class="retry-note">${n} question${n > 1 ? "s" : ""} you missed ${n > 1 ? "are" : "is"} due for review in this section. <a href="#" class="retry-go">Go to ${n > 1 ? "the first" : "it"}</a></div>` : "";
}

function retryMark(n: number | undefined) {
  return n ? `<span class="rq" title="${n} missed question${n > 1 ? "s" : ""} due for review">↻${n}</span>` : "";
}

// TOC marker: the chosen depth, or a dot when the server suggests a choice.
function depthMark(t: TocEntry) {
  if (t.depth && t.depth !== "handoff") return `<span class="dm dm-${t.depth}${t.flag === "review" ? " review" : ""}" title="${DEPTH_LABEL[t.depth]}${t.flag === "review" ? ", not opened in a while" : ""}"></span>`;
  if (t.flag === "learn") return `<span class="dm dm-suggest" title="The model has read this section several times for you"></span>`;
  return "";
}

function scrollToAnchor(id: string) {
  view.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start" });
}

// Group the TOC by book chapter. A chapter loaded as one file is a single row; one split into
// sections gets a header row plus numbered section rows. Chapter rows carry the quiz pill.
function tocItems(toc: TocEntry[], active: number, quiz: ChapterQuiz[], due: Record<number, number>): string {
  let html = "", lastPart = "", k = 0;
  for (const c of toc) {
    const key = c.part?.title ?? "";
    const n = c.part?.number;
    const group = toc.filter((t) => (t.part?.title ?? "") === key);
    const partTitle = c.part?.title ?? c.title;
    const pill = quizPill(quiz.find((q) => q.title === partTitle));
    if (key && key !== lastPart) {
      k = 0;
      if (group.length > 1) html += `<li class="group" data-part="${esc(key)}">${n ? `<span class="n">${n}</span>` : ""}<span>${esc(key)}</span>${pill}</li>`;
    }
    lastPart = key;
    k++;
    const sub = group.length > 1;
    // A book that numbers its own sections ("2.1 What a tool is") keeps its numbers; unnumbered
    // units in it, such as the chapter opening, get a dot.
    const own = c.title.match(/^(\d+(?:\.\d+)+)\s+(.+)$/);
    const numbered = group.some((t) => /^\d+(?:\.\d+)+\s/.test(t.title));
    const label = sub ? (numbered ? (own ? own[1] : "·") : n ? `${n}.${k}` : "·") : (n ?? "–");
    const title = own && numbered ? own[2] : c.title;
    html += `<li class="${c.index === active ? "active" : ""} ${sub ? "sub" : ""}" data-i="${c.index}"${sub ? "" : ` data-part="${esc(partTitle)}"`} title="${esc(c.summary)}"><span class="n">${label}</span><span>${esc(title)}</span>${depthMark(c)}${retryMark(due[c.index])}${sub ? "" : pill}</li>`;
  }
  return html;
}

function blockEl(b: Block, i: number): string {
  switch (b.type) {
    case "heading": {
      const lvl = Math.min(b.level ?? 1, 4);
      return `<h${lvl}${b.id ? ` id="${esc(b.id)}"` : ""}>${esc(b.text)}</h${lvl}>`;
    }
    case "paragraph": return b.html ?? `<p>${esc(b.text)}</p>`;
    case "callout": return `<div class="callout ${b.tone}">${b.title ? `<b>${esc(b.title)}</b>` : ""}${b.html ?? esc(b.text)}</div>`;
    case "quote": case "list": case "table": return b.html;
    case "figure":
      if (!b.src) return `<div class="figure">${esc(b.caption)}</div>`;
      return `<figure class="fig"${b.id ? ` id="${esc(b.id)}"` : ""}><img src="${b.src}" alt="${esc(b.alt ?? b.caption)}"><figcaption>${esc(b.caption)}</figcaption></figure>`;
    case "code":
      if (!b.runnable) return `<pre><code>${esc(b.code)}</code></pre>`;
      return `<div class="widget runner" data-i="${i}"><div class="label">Runnable ${esc(b.lang)} <button class="bs-btn bs-btn-primary run">Run</button></div><pre><code>${esc(b.code)}</code></pre><div class="out bs-muted">Output appears here.</div></div>`;
    case "quiz":
      return `<div class="widget quiz" data-i="${i}"><div class="label">Check your understanding</div><div class="q">${esc(b.question)}</div>${b.options.map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join("")}<div class="explain"></div>${citeEl(b.cite)}</div>`;
    case "chart":
      return `<div class="widget chart"><div class="label">${esc(b.title)}</div>${barChart(b.series, b.unit)}</div>`;
    case "widget":
      return `<div class="widget custom" data-i="${i}"><div class="label">${esc(b.title)}</div><div class="body"></div>${citeEl(b.cite)}</div>`;
    case "tool":
      return `<div class="widget tool" data-i="${i}"><div class="label">${esc(b.title)}</div>${b.description ? `<p class="desc">${esc(b.description)}</p>` : ""}
        <form class="fields">${b.fields.map(fieldEl).join("")}<button class="bs-btn bs-btn-primary" type="submit">Run</button></form>
        <div class="out bs-muted">Result appears here.</div>${citeEl(b.cite)}</div>`;
  }
}

function citeEl(c?: Cite) {
  if (!c) return "";
  return `<div class="cite">From ch. ${c.chapter} › ${esc(c.section)}${c.heading ? ` › § ${esc(c.heading)}` : ""}</div>`;
}

function fieldEl(f: ToolField) {
  const v = f.default ?? "";
  const input = f.type === "select"
    ? `<select name="${esc(f.name)}">${(f.options ?? []).map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
    : `<input name="${esc(f.name)}" type="${f.type}" value="${esc(String(v))}"${f.min !== undefined ? ` min="${f.min}"` : ""}${f.max !== undefined ? ` max="${f.max}"` : ""}>`;
  return `<label><span>${esc(f.label)}</span>${input}</label>`;
}

// Overlay blocks (data/overlays/): named client-side widgets and forms that call a server tool.
function wireOverlays(blocks: Block[]) {
  view.querySelectorAll<HTMLElement>(".widget.custom").forEach((el) => {
    const b = blocks[Number(el.dataset.i)] as Extract<Block, { type: "widget" }>;
    const body = el.querySelector<HTMLElement>(".body")!;
    const w = widgets[b.name];
    if (!w) { body.innerHTML = `<p class="bs-muted">Unknown widget "${esc(b.name)}".</p>`; return; }
    w(body, b.params ?? {});
  });
  // The result stays in the block; the model does not see it.
  view.querySelectorAll<HTMLElement>(".widget.tool").forEach((el) => {
    const b = blocks[Number(el.dataset.i)] as Extract<Block, { type: "tool" }>;
    const form = el.querySelector<HTMLFormElement>("form")!;
    const out = el.querySelector<HTMLElement>(".out")!;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const args: Record<string, unknown> = {};
      for (const f of b.fields) {
        const raw = (form.elements.namedItem(f.name) as HTMLInputElement | HTMLSelectElement).value;
        args[f.name] = f.type === "number" ? Number(raw) : raw;
      }
      out.classList.remove("bs-muted");
      out.textContent = "Running…";
      try {
        const r = await app.callServerTool({ name: b.tool, arguments: args });
        out.textContent = textOf(r);
        out.classList.toggle("error", !!r.isError);
      } catch (err) {
        out.textContent = "Error: " + (err as Error).message;
      }
    });
  });
}

function wireWidgets(p: ChapterPayload) {
  const blocks = p.chapter.blocks;
  view.querySelectorAll<HTMLElement>(".quiz").forEach((el) => {
    const i = Number(el.dataset.i);
    const b = blocks[i] as Extract<Block, { type: "quiz" }>;
    const show = (j: number) => {
      const opts = el.querySelectorAll<HTMLButtonElement>(".opt");
      opts.forEach((o) => { o.disabled = true; o.classList.remove("correct", "wrong"); });
      opts[b.answer].classList.add("correct");
      if (j !== b.answer) opts[j].classList.add("wrong");
      el.querySelector(".explain")!.textContent = (j === b.answer ? "Correct. " : "Not quite. ") + b.explanation;
    };
    // Answers recorded on the server come back with the chapter, so a quiz stays answered. A question
    // due for review comes back unanswered.
    if (p.answers[i] !== undefined) show(p.answers[i]);
    else if (p.due[i]) {
      el.classList.add("due");
      el.querySelector(".label")!.textContent = `Review: you missed this on ${new Date(p.due[i]).toLocaleDateString()}`;
    }
    el.querySelectorAll<HTMLButtonElement>(".opt").forEach((opt) =>
      opt.addEventListener("click", async () => {
        const j = Number(opt.dataset.j);
        show(j);
        p.answers[i] = j;
        if (p.due[i]) {
          delete p.due[i];
          el.classList.remove("due");
          view.querySelector(".retry-note")?.replaceWith(...(Object.keys(p.due).length ? [document.createRange().createContextualFragment(retryNote(p))] : []));
        }
        try {
          const r = await app.callServerTool({ name: "quiz_answer", arguments: { bookId: p.book.id, index: p.index, block: i, choice: j } });
          if (!r.isError) render(r.structuredContent as Payload);
        } catch { /* the answer is already shown; only the progress pill is lost */ }
      }),
    );
  });
  view.querySelectorAll<HTMLElement>(".runner").forEach((el) => {
    const b = blocks[Number(el.dataset.i)] as Extract<Block, { type: "code" }>;
    const out = el.querySelector<HTMLElement>(".out")!;
    el.querySelector(".run")!.addEventListener("click", () => {
      out.classList.remove("bs-muted");
      try {
        // Runs inside the sandboxed app iframe only.
        const value = new Function(b.code)();
        out.textContent = String(value ?? "(no return value)");
      } catch (err) {
        out.textContent = "Error: " + (err as Error).message;
      }
    });
  });
}

function barChart(series: { label: string; value: number }[], unit?: string) {
  const w = 640, rowH = 34, labelW = 220, h = series.length * rowH + 8;
  const max = Math.max(...series.map((s) => s.value), 1);
  const bars = series.map((s, i) => {
    const y = i * rowH + 4, bw = Math.max(4, ((w - labelW - 90) * s.value) / max);
    return `<text x="${labelW - 10}" y="${y + 21}" text-anchor="end">${esc(s.label)}</text>
      <rect class="bar ${i % 2 ? "alt" : ""}" x="${labelW}" y="${y + 6}" width="${bw}" height="22" rx="3"/>
      <text class="val" x="${labelW + bw + 8}" y="${y + 21}">${s.value.toLocaleString()}${unit ? " " + esc(unit) : ""}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" role="img">${bars}</svg>`;
}

/* ---------- Send a highlighted passage to the model, with a citation ---------- */

const popover = document.getElementById("cite-popover")!;
const toast = document.getElementById("toast")!;

function wireSelection(p: Extract<Payload, { kind: "chapter" }>) {
  const article = view.querySelector<HTMLElement>(".article")!;
  let current: { text: string; block: number } | null = null;

  const update = () => {
    const sel = document.getSelection();
    const text = sel?.toString().trim() ?? "";
    const node = sel?.anchorNode;
    const blockEl = node && (node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest<HTMLElement>("[data-block]");
    if (!text || !sel || sel.isCollapsed || !blockEl || !article.contains(blockEl)) {
      current = null;
      popover.hidden = true;
      return;
    }
    current = { text, block: Number(blockEl.dataset.block) };
    const r = sel.getRangeAt(0).getBoundingClientRect();
    popover.hidden = false;
    popover.style.left = `${Math.max(8, r.left + r.width / 2 - popover.offsetWidth / 2)}px`;
    popover.style.top = `${Math.max(8, r.top - popover.offsetHeight - 8 + window.scrollY)}px`;
  };
  document.addEventListener("selectionchange", update);
  article.addEventListener("mouseup", () => setTimeout(update, 0));

  popover.onmousedown = (e) => e.preventDefault(); // keep the selection
  popover.onclick = async () => {
    if (!current) return;
    const ch = p.toc[p.index];
    const heading = nearestHeading(p.chapter.blocks, current.block);
    const chNum = ch.part?.number ?? p.index + 1;
    const anchor = ch.locator
      ? `${ch.locator.split("#")[0]}#${heading?.id ?? ch.locator.split("#")[1]}`
      : `bookshelf://${p.book.id}/ch/${chNum}/${p.index + 1}#${heading?.id ?? `b${current.block}`}`;
    const source = p.book.sourceUrl ? `${p.book.sourceUrl} (chapter ${chNum})` : anchor;
    const quote = current.text.split("\n").map((l) => `> ${l}`).join("\n");
    const where = ch.part
      ? `ch. ${chNum} “${ch.part.title}”${ch.part.title === ch.title ? "" : ` › “${ch.title}”`}${heading && heading.text !== ch.title ? ` › § ${heading.text}` : ""}`
      : `ch. ${chNum} “${ch.title}”`;
    const cite = `— *${p.book.title}*${p.book.authors.length ? `, ${p.book.authors.join(", ")}` : ""}, ${where}, block ${current.block}`;
    const text = [quote, "", cite, `Source: ${source}`, `Anchor: ${anchor}`].join("\n");
    popover.hidden = true;
    const passage = { bookId: p.book.id, index: p.index, block: current.block - 1, heading: heading?.text, anchor, text: current.text };
    try {
      const r = await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
      showToast(r.isError ? "Host declined the message." : "Sent to chat with citation.");
      if (!r.isError) app.callServerTool({ name: "note_passage", arguments: passage }).catch(() => {});
    } catch {
      showToast("This host does not support sending messages.");
    }
    document.getSelection()?.removeAllRanges();
  };
}

// Closest heading at or above a 1-based block number.
function nearestHeading(blocks: Block[], block: number): { text: string; id?: string } | undefined {
  for (let i = block - 1; i >= 0; i--) {
    const b = blocks[i];
    if (b.type === "heading") return { text: b.text, id: b.id };
  }
  return undefined;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
function showToast(msg: string) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2500);
}

/* ---------- Header actions ---------- */

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (q) call("oreilly_search", { query: q });
});
document.getElementById("logo")!.addEventListener("click", (e) => { e.preventDefault(); call("bookshelf_show", {}); });
backdrop.addEventListener("click", closeDrawer);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
document.getElementById("fullscreen-btn")!.addEventListener("click", async () => {
  const mode = displayMode === "fullscreen" ? "inline" : "fullscreen";
  try { const r = await app.requestDisplayMode({ mode }); displayMode = r.mode; } catch { /* host may not support it */ }
});

/* ---------- Helpers ---------- */

function esc(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); }
function textOf(r: { content?: { type: string; text?: string }[] }) { return r.content?.find((c) => c.type === "text")?.text ?? "Error"; }
function chunk<T>(a: T[], n: number): T[][] { const out: T[][] = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

app.connect().then(() => {
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.displayMode) displayMode = ctx.displayMode;
});
