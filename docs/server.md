# Server

## Transports

`main.ts` serves Streamable HTTP and stdio from one server factory (`createMcpHandler` and `serveStdio`, MCP TypeScript SDK v2). Both serve the 2026-07-28 protocol revision to clients that negotiate it and 2025-11-25 to the rest. Over HTTP, a 2025-era client gets a session from its `initialize`, so the server keeps the capabilities it declared there.

The HTTP server listens on the IPv4 and IPv6 loopback addresses, `127.0.0.1` and `::1` (`HOST` and `PORT` override it), since anyone who can reach it can read the books. With `HOST` set to a LAN address, requests whose Host header names anything else get a 403. With `BOOKSHELF_TOKEN` set, every HTTP request must send `Authorization: Bearer <token>` or it gets a 401. Set it before putting the server behind a tunnel or a proxy. The server reads `.env` at startup over both transports. A variable already set in the environment wins.

## Tools

| Tool | Visible to | `content` (model reads) | `structuredContent` (UI renders) |
|---|---|---|---|
| `bookshelf_show` | model, app | "Bookshelf with N books, M in progress. Titles: ... Continue reading: ... Quizzes: a of b answered, c correct." | all books with metadata, progress and quiz totals, plus the chapter to continue |
| `book_open` | model, app | one-line chapter summary, block and interactive counts | full chapter blocks + TOC, per-chapter quiz progress, answers already given |
| `book_chapter` | app only | same | same |
| `quiz_answer` | app only | "Quiz progress for X: a of b answered, c correct." | per-chapter quiz progress |
| `note_passage` | app only | "Noted a passage from X (n in memory)." | count |
| `oreilly_search` | model, app, with `OREILLY_MCP_TOKEN` | "Found N O'Reilly titles for 'q': ..." | full result records |
| `oreilly_add` | app only, with `OREILLY_MCP_TOKEN` | "Added X to the shelf" | shelf |
| `learning_mark` | model, app | "Marked X as ..." plus how to treat it | marks for the book, by locator |
| `explain_back` | app only | "Recorded an explanation of X." | the message the reader sends to chat, the section's explanations |
| `explain_verdict` | model, app | "Recorded 'partly' for the explanation of X." | the section's explanations with verdicts |
| extension tools (`docs/bundles.md`) | model, app, when trusted | verdict text ending in the book sections it drew on, by label and locator | verdict fields and `sources` |

## Citations

`book_open`, `book_chapter` and the extension tools end their text with markdown reference links to the sections they draw on and the publisher's attribution line. For a client that declares the `io.github.olaservo/citations` extension, they also put citation entries in the result's `_meta`. The details are in `ARCHITECTURE.md`, Server.

## Skills and book resources

Each bundle's `skills/<name>/SKILL.md` is served over MCP per the Skills extension (`io.modelcontextprotocol/skills`, SEP-2640): `skills/list`, `skills/get`, `resources/directory/read`, and each file through `resources/read` at `skill://<isbn>/<origin>/<name>/<file>`. Entries carry the verbatim frontmatter and a sha256 digest and size for every file. The server's instructions name the skill URIs, for hosts that do not implement the extension.

The reading method is one skill for the whole shelf, `skills/read-a-book/SKILL.md`, served at `skill://shelf/community/read-a-book/`. It tells the model to read `book://<isbn>` for the contents, then `book://<isbn>/<file>#<id>` for the sections it needs, and to cite by locator. It sits outside any bundle, so its entry carries no credential and its reads are not logged against a book. Each book's skill points to it, with a one-sentence version for hosts that load the book skill alone, and keeps what is particular to the book: its description, a chapter table in `references/where-to-start.md`, its code and its tools.

The methods come from the SDK's `SkillsExtension` (2.4.0), fed by `skillSource` in `data/skills.ts`. Frontmatter `metadata.sources` is one string with a source per line, since the SDK allows only string values in `metadata`. The SDK's `SkillsClient` accepts all the entries and verifies each file's digest.

A skill can have files in subfolders, and `resources/directory/read` lists every level from `skill://<isbn>` down.

`skill://shelf/reader/reading-state/` is a dynamic skill (`data/reading-state.ts`). `SKILL.md` is fixed and `books/<isbn>.md` is written on each read from the reader's last position and chosen depth, so the entry publishes `"resources": "dynamic"` with no digests and a host finds the files through `resources/directory/read`. The skills cache hint is `private` because these files are the reader's own.

A book with `code.json` also serves each code file as `code://<isbn>/<path>`. The contents resource lists them under each chapter. The server fetches a file from GitHub at the pinned commit on first read, checks it against the blob hash, and caches it in `CODE_CACHE` (default `./cache/code`, gitignored). Notebooks come back as markdown and fenced code without outputs, other files as one fenced block, each headed by the repo, commit, license, permission and attribution line. Nothing from the repo is committed here. Reads are logged with `via: "repo"`.

## Layout

- `main.ts` the Streamable HTTP and stdio transports
- `server.ts` tool + resource registration
- `integrations/oreilly.ts` the optional O'Reilly search client
- `data/books.ts` the block, chapter and book types
- `data/source.ts` picks the loader by file type; `data/epub-book.ts` EPUB → reading units and blocks; `data/pdf-book.ts` tagged PDF → reading units and blocks, and figure images; `data/library.ts` the catalog of books
- `books/<isbn>/` one bundle per book: `book.json`, `index.md`, `overlays/*.json`, `extensions/*.ts`; `data/bundle.ts` reads it and `derive.ts` writes and verifies it
- `data/overlays.ts` splices a bundle's overlays in at heading locators; `src/widgets.ts` the named widgets they reference
- `data/trust.ts` and `trust.ts` the extension trust list
- `data/skills.ts` skill entries from the bundles; `data/book-resources.ts` the `book://` contents and section text
- `data/citations.ts` citations in the result's `_meta` and the publisher attribution line; `data/usage.ts` the usage log
- `data/code.ts` companion code as `code://` resources, fetched at the pinned commit and hash-checked
- `data/memory.ts` reading state as a memory directory (`docs/reader.md`, Memory); `data/depth.ts` the reader's depth marks, suggestions and model guidance; `data/retry.ts` the review schedule for missed quiz questions
- `mcp-app.html`, `src/mcp-app.ts`, `src/styles.css` the app, bundled to one file by Vite
