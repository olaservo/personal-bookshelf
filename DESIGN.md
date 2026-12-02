# Personal Bookshelf: MCP App concepts

A personal bookshelf rendered as an MCP App: books the reader owns, from any publisher, each made into an interactive experience. Open a book, get text plus interactive content. Convention: full data goes in `structuredContent` (UI only), short summaries go in `content` (what the model sees). How books are read and how derived content is made and recorded is in `ARCHITECTURE.md`. Open work is in `TODO.md`.

The project started as a demo for O'Reilly, styled after oreilly.com. It is now publisher-neutral. O'Reilly's catalog search is an optional integration, and the O'Reilly books on the shelf are three of four.

## Look

Neutral, with system fonts (`--bs-*` tokens in `src/styles.css`). The open book's cover colour (`accent` in the catalog) is the accent for primary buttons, the active section, progress bars and the shelf's current book, set on `:root` as `--bs-accent` when a chapter renders and lifted towards white in dark mode. Red is kept for errors and wrong quiz answers, blue for links. The header carries a plain book mark and the word "Bookshelf".

## Three concepts, side by side

| | A. Shelf + Reader | B. Card Wall | C. Reading Room |
|---|---|---|---|
| Landing view | Horizontal wooden-shelf rows, spines + cover placeholder, header bar | Grid of cover cards with tags/progress, like a store's "My library" page | Single-book focus: cover left, chapter list right, "continue reading" |
| Open a book | Slide-in reader panel; chapter nav sidebar, prose + embedded interactive blocks | Card flips into full-view reader modal | Reader is the default; shelf is a drawer |
| Interactive content | `interactive` block type in chapter JSON: quiz, runnable code, chart | Same | Same |
| Model sees | `content`: one or two line summary ("Opened *Fluent Python*, ch. 3, 6 sections, 2 interactives") | Same | Same |
| UI gets | `structuredContent`: full chapter body, blocks, TOC | Same | Same |
| Catalog search (optional) | "Find" button → a store's search, drops results as ghost books on the shelf | Search bar top; results appear as new cards | Search in chapter sidebar as "related titles" |
| Demo strength | Most on-brief ("looks like a bookshelf"), best fullscreen story | Closest to a store's library page; easiest to build | Best for showing text + interactive together |
| Risk | Shelf visuals need care to not look cheesy | Less "bookshelf" | Weak landing moment |

## Choosing what to learn yourself

The bookshelf is built around one idea. With a model that can read any book for you, you get to choose which topics you learn yourself, the slow way, and which you hand to the model as context. The reader makes that choice explicit per section, with three depths: learn it myself, know enough to check, hand it off. The middle depth exists because handing a topic off has a cost: you can't judge what the model says about something you don't understand. The model is told about each mark and asked to tutor on "learn" sections, not answer from them. The usage log drives suggestions, so the choice is revisited as you read. Each book's memory file keeps the record of what you chose and how often you or the model read each section. `docs/reader.md` has the behaviour, and `data/depth.ts` the code.

## What was built

The landing view is C. `bookshelf_show` opens the reader on the book read most recently, at chapter 1 for a book not yet started, and the shelf is a drawer behind "My bookshelf" in the header, with each book's position and quiz totals. With the O'Reilly integration on, search results land in the drawer as B's cards. A's full-page shelf is the fallback when there is nothing to read. The theme follows the host (light or dark).

Highlight a passage in the reader and "Send to chat with citation" sends it to the model through `ui/message`, quoted, with book, author, chapter, section, nearest heading, block number, the book's online link if it has one, and the locator of the nearest heading as the anchor. Quiz answers go to the app-only `quiz_answer` tool and come back with the chapter, so they persist across navigation, and the TOC shows a correct/total pill per chapter. Passages sent to chat are recorded with `note_passage`.

State lives in a memory directory (`data/memory.ts`, root `./memory`, `MEMORY_ROOT` to move it) shaped after Letta's Agent Memory spec draft: a root index, `learning/<isbn>/MEMORY.md`, one `ch-NN.md` per chapter with provenance frontmatter, and `state.json` as the canonical sidecar. The intent is a personal learning record that acp-memory-server (ai-disclosures-oreilly/agent_memory_mcp) can index next to chat transcripts.

Books load from their EPUBs (`data/epub-book.ts`) or tagged PDFs (`data/pdf-book.ts`). Every unit and heading has a locator (`book:<isbn>/<file>#<id>`), and citations name one. Summaries, overlays, quizzes and rule tools live in per-book bundles under `books/<isbn>/`, written and checked by `npm run derive`. Extensions load only when trusted in `trust.json`.

## Tools

| Tool | `content` (model) | `structuredContent` (UI) |
|---|---|---|
| `bookshelf_show` | "Bookshelf with N books, M in progress. Titles: ... Continue reading: {chapter summary} Quizzes: a of b answered, c correct." | `{ kind: "home", books: [...], reading: <chapter payload> }` books carry `quiz` totals |
| `book_open` | "Opened {title}, chapter n of m: {title}. {summary}. k blocks, j interactive." | `{ kind: "chapter", book, index, chapter: { blocks }, toc, quizProgress, answers }` |
| `book_chapter` (app-only) | same | same |
| `quiz_answer` (app-only) | "Quiz progress for {title}: a of b answered, c correct." | `{ kind: "progress", bookId, quizProgress, quiz }` |
| `note_passage` (app-only) | "Noted a passage from {title} (n in memory)." | `{ kind: "noted", bookId, count }` |
| `oreilly_search` (with `OREILLY_MCP_TOKEN`) | "Found N O'Reilly titles for '{q}': ..." | `{ kind: "search", results }` full records (`ourn`, `image_url`, `url`, authors, page_count) |
| `oreilly_add` (app-only, with `OREILLY_MCP_TOKEN`) | "Added {title} to the shelf" | shelf |
| `learning_mark` | "Marked {section} as {depth}." plus the guidance for that depth | `{ kind: "marked", bookId, marks }` |
| `explain_back` (app-only) | "Recorded an explanation of {section}." | the message the reader sends to chat, the section's explanations |
| `explain_verdict` | "Recorded '{result}' for the explanation of {section}." | `{ kind: "verdict", bookId, index, explanations }` |
| `quorum_check` | verdict text ending in ch. 6 citations | `{ kind: "verdict", holds, overlap, writeTolerance, readTolerance, caveats, sources }` |
| `isolation_diagnostic` | verdict text ending in ch. 8 citations | `{ kind: "verdict", anomaly, minimumLevel, prevents, doesNotHelp, sources }` |
| `trifecta_check` | verdict text ending in AI Agents with MCP ch. 7 citations | `{ kind: "verdict", complete, present, missing, mitigations, sources }` |
| `mcp_color` | verdict text ending in ch. 7 citations | `{ kind: "verdict", red, blue, label, mixes, sources }` |
| `transport_pick` | verdict text ending in ch. 8 citations | `{ kind: "verdict", pick, reasons, checklist, sources }` |
| `freshness_pick` | verdict text ending in MCP Engineering Handbook ch. 3 citations | `{ kind: "verdict", scope, plan, client, caveats, sources }` |
| `wrap_approach` | verdict text ending in ch. 5 citations | `{ kind: "verdict", pick, reasons, warnings, tradeoffs, sources }` |
| `auth_strategy` | verdict text ending in ch. 9 citations | `{ kind: "verdict", clientToServer, downstream, registration, always, sources }` |

App-only tools carry `_meta.ui.visibility: ["app"]` so the model never sees them in `tools/list`.

Block types in a chapter (`data/books.ts`): `heading`, `paragraph`, `callout`, `quote`, `list`, `table`, `figure` (the book's image, or its caption when there is none), `code` (with `runnable: true` → sandboxed JS eval in the iframe), `quiz` (multiple choice with explanation), `chart` (inline SVG from data), `widget` and `tool`.

## Optional O'Reilly integration

`search_oreilly_content` at `https://api.oreilly.com/api/search/v1/mcp` (OAuth DCR or bearer token). Two ways to wire it, and both can coexist:

1. Host-side: the host has `oreilly` installed next to the bookshelf; the model calls `search_oreilly_content` itself. No token in our server, and nothing in it changes.
2. Server-side proxy (`integrations/oreilly.ts`): with `OREILLY_MCP_TOKEN` set, our server registers `oreilly_search` and `oreilly_add`, calls the upstream MCP over streamable HTTP with the client SDK, and reshapes results into `structuredContent`. Works in any host. The home and shelf payloads carry `integrations: { search: "O'Reilly" }`, which shows the reader's search box. Without a token the tools are not registered and the box is hidden.

## AI Agents with MCP: demo overlays

Second real book on the shelf (Kyle Stratis, O'Reilly 2026, 275 pp, 9 chapters + appendix). Same pattern as DDIA: quizzes at every chapter Summary, plus a few blocks that turn a rule in the text into something that runs. Each block cites its chapter, section and heading. The overlays are in `books/9798341639553/overlays/`, the tools in `books/9798341639553/extensions/`, and all their anchors resolve against the loaded book.

### Quizzes

Three per chapter written from each Summary, 27 total, in `overlays/quizzes.json`. They drive the TOC pills and shelf totals. Ch. 9 has no Summary, so its three sit at the end of "What Comes Next For MCP?".

### Widgets (client-side, `src/widgets.ts`)

- `mxn-connectors`, ch. 1 › The Model Context Protocol's Role in Agentic AI. Sliders for M models and N tools, draws the bipartite graph, shows M×N connectors versus M+N with MCP. First thing a reader sees; sister of `quorum-overlap`.
- `task-state-machine`, ch. 9 › MCP Tasks. Clickable diagram of the Tasks extension: working, input_required, completed, failed, cancelled. Buttons for the events (poll, provide input, cancel, finish, fail) and only legal transitions light up.
- `json-rpc-classifier`, ch. 8 › Response Messages. Paste a message, get request / notification / result / error from the presence of id, method, result, error, plus which layer an error code belongs to.

### Tools (server-side, called from `tool` overlays)

- `trifecta_check`, ch. 7 › The Lethal Trifecta. Three yes/no selects: reads private data, ingests untrusted content, communicates with third parties. Verdict: trifecta complete or not, which capability to remove, and the layer 1/2/3 mitigations the chapter pairs with each.
- `mcp_color`, ch. 7 › MCP Colors. Handles untrusted content, takes a critical action, gives the red/blue/neither label and warns on mixing.
- `transport_pick`, ch. 8 › The Right Transport for Your Use Case (Table 8-3). Selects: runs remotely, needs auth, needs horizontal scale, sub-ms latency, production. Verdict: stdio or Streamable HTTP, the rows that decided it, and the per-transport security checklist (TLS, per-request auth, 127.0.0.1 and Origin checks for HTTP; subprocess trust and secrets for stdio).

Widgets were checked on a standalone page with the app CSS; the tools were checked by calling the rule functions directly. Stretch items (`registry_lookup`, a Code Mode token chart) are in `TODO.md`.

### Loader changes made for this book

Example captions (h5 "Example 8-1. ...") become caption paragraphs above their listing instead of headings. Heading ids repeated within a file get a numeric suffix (`sending-messages-2`) so anchors and citations are unambiguous.

## MCP Engineering Handbook: demo overlays

Fourth book on the shelf and the first from a PDF (Peder Holdgaard Pedersen, Packt 2026, 13 chapters). The PDF is tagged, so chapters, sections, lists, tables and figures come from its structure tree, and sections are addressed by the publisher's named destinations (`h1_105`). Figure images are read from the page on first view.

- Quizzes: three per chapter, 39 in all, at each chapter's Summary but drawing on the whole chapter.
- Widgets: `json-rpc-classifier` at 4.6.1 Error codes and `task-state-machine` at 7.3 The Tasks extension, reused from AI Agents with MCP after checking that the book's error table and task states match them.
- Tools: `freshness_pick` (ch. 3), `wrap_approach` (ch. 5) and `auth_strategy` (ch. 9). The book gives trade-offs more than tables, so each tool orders the checks itself and its file says so.
- Code: the book's companion repo, `PacktPublishing/The-MCP-Engineer-Handbook`, pinned, linked at the start of each chapter that has examples.

The book's M×N framing in 1.1 does not define M and N or give the M + N arithmetic, so `mxn-connectors` is not reused here.
