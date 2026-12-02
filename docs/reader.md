# The reader

## Depth marks

Each section in the reader has a "How deep?" choice:

| Choice | What the model is asked to do |
|---|---|
| Learn it myself | Tutor: point you to the section, ask you to explain it back, quiz you. It doesn't summarize the section or answer from it unless you ask. |
| Know enough to check | Answer, then name the section and the idea to verify, and offer a question that tests it. |
| Hand it off | Read the section and answer from it. Unmarked sections behave this way. |

The model sees the marks in `bookshelf_show`, `book_open`, the `book://` contents and each marked section it reads. It can set a mark with `learning_mark` when you say in chat that you want to learn a topic yourself. The marks are requests to the model and nothing enforces them. You can override one by asking.

The reader suggests a mark when the model has read the text of an unmarked section three times (`book://` reads and passages sent to chat). It suggests a review when a marked section hasn't been opened for 30 days. Both suggestions show in the section's "How deep?" strip and as a dot in the contents. Each book's `MEMORY.md` lists the marked sections with how often you opened each one and how often the model read it.

## Quiz review

A quiz question you miss comes back on a spaced schedule: 1 day after the miss, then 3 and 7 days after each right retry. A miss on a retry starts again at 1 day. Due questions show only on "learn" and "check" sections, where the quiz shows unanswered with the date you missed it, the section opens with a count, and the contents show `↻` and the count. The model is told how many are due and asked to let you answer first. Every miss is recorded, so marking a section later brings its misses back. The chapter's `ch-NN.md` lists each attempt and the next review date.

## Explain it back

"Learn" and "check" sections end with an "Explain it back" box. You write what the section says in your own words. `explain_back` records it, and the reader sends it to chat with the section's `book://` locator, asking the model to say what you got right and what you missed without retelling the section. The model records its verdict (right, partly or wrong, with a short note) with `explain_verdict`, and the box shows it. The chapter's `ch-NN.md` keeps each explanation with the verdict, and the "Chosen depth" table in `MEMORY.md` shows the latest one per section.

## Shelf, quizzes and passages

`bookshelf_show` is the landing view. It opens the reader on the book read most recently (a book not yet started opens at chapter 1), and the shelf is a drawer behind "My bookshelf" in the header, with each book's last position and quiz totals. Search results land in the drawer too. The full-page shelf only appears when there is nothing to read. Quiz answers are recorded on the server (`quiz_answer`) and come back with the chapter, so answered quizzes stay answered and the contents show a per-chapter pill (correct/total).

Highlight text in the reader and click "Send to chat with citation" to send the passage to the model via `ui/message`, quoted, with book, author, chapter, section, nearest heading, block number, the book's online link if it has one, and the locator of the nearest heading (`book:<isbn>/<file>#<id>`) as the anchor. Sending a passage also records it (`note_passage`).

Block types (`data/books.ts`): `heading`, `paragraph`, `callout` (note/tip/warning/sidebar), `quote`, `list`, `table`, `figure`, `code` (`runnable: true` evaluates in the sandboxed iframe), `quiz`, `chart`, `widget`, `tool`.

## Memory

Reading position, quiz answers, depth marks, explanations and passages sent to chat are written to a memory directory shaped after the Agent Memory spec draft (Letta, 2026-08): a root `MEMORY.md`, `learning/MEMORY.md` indexing books, and `learning/<isbn>/MEMORY.md` with a per-chapter table plus one `ch-NN.md` per chapter that has answers or passages. Chapter files carry frontmatter (`source`, `written_by`, `derived_from`, `book`, `chapter`, `topics`, `created`, `updated`) so the provenance of anything quoted from a book is explicit. `state.json` in each book folder is the canonical state; the Markdown is rendered from it and never parsed.

The root defaults to `./memory` (gitignored) and can be moved with `MEMORY_ROOT`. Book folders are named by ISBN. A folder written under an old id (`ddia-2e`, `ai-agents-with-mcp`) is renamed the next time that book is saved. The reading position is stored as a unit index and as a locator, and the locator wins when the book's units change. It is not a harness's own memory root: nothing here is auto-loaded into a context window, and a memory search is how it gets found.

Every delivery of book text or of a bundle artifact appends a line to `learning/<isbn>/usage.jsonl`: what was delivered (locator, unit hash, and the EPUB, PDF, bundle file or companion code file), to whom (reader, model, resource read) and the event (retrieved, grounded, cited, displayed, engaged). It stays local.

## Theme

The app follows the host's `theme` from the host context (light by default, dark when the host says so). The look is neutral and system fonts. The open book's cover colour is the accent for buttons, the active section and progress bars, lifted in dark mode.
