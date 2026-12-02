# Architecture: the reader's ebook as source, derivations as content

Companion to `DESIGN.md` (the app). The rights posture each bundle assumes is its `policy` in `book.json`. This file says how the bookshelf gets books, how derived content is made from them, and what record every step leaves behind. Open work is in `TODO.md`.

## Intent

A purchased ebook, a DRM-free EPUB or a tagged PDF, is the canonical book. The server reads it directly and never copies its text anywhere. Everything else the bookshelf shows, summaries, quizzes, widgets, rule tools and skills, is a derivation: made from the book, in our own words or as code, addressed back into the book by the publisher's own anchors, and recorded with who made it, from what, and when. Readers, authors and publishers can add derivations. The record is what lets any of them, or a gateway or a client hook, answer "what was used, from where, and when" without trusting a comment.

Non-goals: DRM, hosting book text for other people, enforcing rights. The design records use. Enforcement is what the record makes possible elsewhere (interceptors, gateways, client hooks).

## What the EPUB already gives us

Checked against `AI_Agents_with_MCP.epub` (O'Reilly, 2026-09-23 package date). It is HTMLBook, the Atlas output format, so the structure the reader needs is present in the source.

| Need | Where it is in the EPUB |
|---|---|
| Title, authors, ISBN, publisher, date, blurb, cover | `content.opf`, `dc:*` and `meta name="cover"` |
| Chapter order | OPF `spine`; one XHTML file per chapter (`ch01.html`, `preface01.html`, `app01.html`) |
| Reading units | `section data-type="chapter"` and `div data-type="sect1"`, each with an `id` |
| Callouts, sidebars, footnotes, examples, figures, code | `data-type="note|tip|warning|sidebar|footnote|example|figure"`, `pre data-type="programlisting" data-code-language` |
| Anchors | `id` on every section, figure, example and cross-reference target (`pre-agent-augmentation`, `id5`) |
| Cross-references | `a data-type="xref" href="ch01.html#id253"` |

Ids are mostly opaque (`id243`) but they are the publisher's, stable within an edition, and the same ids the platform uses in chapter URLs (to confirm with O'Reilly). That is why they, and not our slugs, are the addressing scheme.

## What a tagged PDF gives us

Checked against the *MCP Engineering Handbook* PDF (Packt, 2026-11-05, produced by WeasyPrint from the publisher's HTML). A tagged PDF (`/MarkInfo /Marked true`) carries a structure tree, which pdf.js returns per page.

| Need | Where it is in the PDF |
|---|---|
| Title, ISBN, copyright | The copyright page's text. The PDF's metadata title is a production code and it names no author, so the catalog supplies title, authors and publisher |
| Chapters and reading units | Structure roles: `H1` at chapter-title size starts a part (with a bare-number `H1` before it as the chapter label), `H1` at body size starts a unit, `H2` and `H3` are headings inside it |
| Paragraphs, lists, tables, figures | `P`, `L`/`LI`/`Lbl`/`LBody`, `Table`/`TR`/`TH`/`TD`, `Figure` with the caption as alternate text |
| Code | Runs set entirely in the monospace font below body size |
| Inline formatting | Font names (bold, italic, monospace), loaded once per font |
| Anchors | Named destinations from the publisher's HTML ids (`h1_105`, `h2_33`), reached through the link annotations of the table of contents and cross-references. 452 of the 483 heading destinations are linked; headings without one get a slug (`s-who-this-book-is-for`) |
| Cross-references | `Link` structure elements whose annotation names a destination |
| Running heads and page numbers | Outside the structure tree, so they never reach the reader |

Untagged PDFs are not supported. Layout analysis without a structure tree is a different loader.

## The locator

Every unit of a book is addressed as

```
book:<isbn13>/<file>#<id>
book:9798341639553/ch01.html#pre-agent-augmentation   EPUB: spine file and element id
book:9781806025831/ch05#h1_109                         PDF: chapter key and named destination
```

with a display label (chapter number, section heading) carried alongside, never used as the key. Citations, overlay anchors, memory files, skill and extension `sources` blocks and usage records all use this form. The platform URL has the form `https://learning.oreilly.com/library/view/-/<isbn>/<spine-file>#<id>`, but the platform's ISBN is not always the EPUB's. For the three O'Reilly books on the shelf it differs (EPUB `9798341639553`, platform `9798341639546`; DDIA 2e EPUB ISBN `9781098119065`, platform `9781098119058`; *AI Agents: The Definitive Guide* EPUB `9798341666931`, platform `0642572247775`), so the catalog carries `sourceUrl` per book. Because the locator comes from the EPUB, a derivation made by the author, the publisher or a reader points at the same place.

The ISBN comes from the OPF `dc:identifier` unless the catalog overrides it. The DDIA 2e EPUB (2026-02-18) still carries the first edition's `9781449373320` in the OPF. Its copyright page has `978-1-098-11906-5`, which the catalog uses, and the loader logs the mismatch.

For a PDF the file part is a chapter key the loader derives (`ch05`, `preface`, `foreword`), since a PDF has no files. The ISBN comes from the copyright page.

The edition is pinned by the source file's SHA-256 and date (OPF `dc:date`, or the PDF's creation date). A locator is only meaningful together with that pin, so every record that cites a locator also names the source hash it was resolved against.

## Layers

| Layer | Contents | Who writes it | Leaves the machine? |
|---|---|---|---|
| 0. Source | The EPUB or PDF, unmodified | Publisher | Never. Not copied, not cached as text. |
| 1. Navigation | Per-unit summaries, "reach for this when", tags | Publisher (abstracts), or a model run recorded as such | Yes, as a bundle |
| 2. Interactive | Overlays: quizzes, charts, widgets, tool forms anchored by locator | Publisher, authors, readers, us | Yes, as a bundle |
| 3. Executable | Extensions: rules from the book as functions; skills that navigate the book | Publisher, authors, readers, us | Yes, as a bundle |
| 4. Record | Reading state, answers, passages sent to chat, every delivery of book text or of a derivation | The server, on the reader's behalf | Reader's choice |

Layers 1 to 3 are the same three the skillbook separates. Here they are keyed by locator and packaged as one bundle per book edition, with a derivation record.

## Components

### Source loader (`data/epub-book.ts`)

Opens the EPUB in place from `BOOKS_DIR` (default `./books`, `*.epub` and `*.pdf` gitignored). It reads the OPF spine and keeps preface, chapter, appendix and glossary files. Each chapter becomes its opening text plus one reading unit per `sect1`, and a chapter whose opening is only its title joins its first section. XHTML is parsed with linkedom into the `Block` types from the HTMLBook `data-type` markup. Cross-references and footnote links become `data-unit` links the reader follows to the target unit. Images are inlined from the zip as data URIs. Index-term anchors are dropped. Parsing takes about 1.1 s per book, so there is no parsed-block cache and nothing derived from the text is written to disk.

The source file is required. A catalog book whose file is missing shows as a stub saying where to put it. There is no Markdown loader.

### PDF loader (`data/pdf-book.ts`)

Opens a tagged PDF in place with pdf.js (`pdfjs-dist`, legacy build for Node). It reads every page's text with its marked-content ids, the structure tree and the link annotations, then walks the tree in reading order and builds the same `Block` types as the EPUB loader (see "What a tagged PDF gives us"). A paragraph, list, table or listing broken by a page is joined back together. A line that ends in a hyphen joins the next without a space, and one that ends in a slash does too outside table cells, since URLs break there. Listing lines are rebuilt from item positions, and a line that reaches the column's right edge joins the next. A NOTE, TIP or WARNING label and the paragraph after it become a callout. Links to named destinations become `data-unit` links like the EPUB's cross-references. Loading the 470-page Packt book takes about 14 s, most of it pdf.js reading text. Figure images are not read at load: `prepareUnit` (`data/source.ts`) pulls them from the page the first time the reader opens a unit, encodes them as PNG data URIs and keeps them in memory, about 1 to 2 s per unit with figures. `data/source.ts` picks the loader by file extension for the library and the deriver.

Book id is the ISBN-13. The earlier ids (`ddia-2e`, `ai-agents-with-mcp`) stay as aliases. Tool calls accept them, overlays are looked up by them, and a memory folder under an old id is renamed to the ISBN on the next save. The reading position is stored as a locator as well as a unit index. Summaries come from the book's bundle (`books/<isbn>/index.md`): a chapter entry goes on the chapter's first unit, and units without an entry fall back to their first paragraph, computed at load and never written out.

### Bundle (`books/<isbn13>/`, committed)

One directory per book edition, no book text inside.

```
books/9798341639553/
  book.json          metadata copied from the OPF or the catalog, source kind, hash and date, origin, unit list with locators and labels, derivation record
  index.md           layer 1: one entry per unit, summary and when-to-reach-for-it
  overlays/*.json    layer 2: { anchor: "book:.../ch07.html#id412", position, block }
  extensions/*.ts    layer 3: rule functions, each result ending in the locators it came from
  skills/<slug>/SKILL.md   layer 3: navigation skill that reads units through this server's resources
  code.json          companion repo pinned to a commit: code file paths and git blob hashes, no code (optional)
  bundle.c2pa        detached content credential over the bundle files (optional, see Provenance)
```

`book.json` `derivation` is a list of steps, each `{ step, at, by, inputs, outputs }`: `ingest` (source hash to unit list, deterministic), `summarize` (model id and prompt hash per unit, or `publisher` when abstracts were supplied), `author` (a person adding or editing overlays, extensions or skills). This is the C2PA shape, ingredient and actions, written as JSON so it can be read without a C2PA library and signed with one when wanted. `book.json` is the record itself, so `ingest` lists `book.json#chapters` (a hash of the chapter and unit list) as its output, and every other file must match the latest hash any step recorded for it. Each unit in `book.json` carries a hash of its text as loaded, so a changed unit shows up in a re-ingest.

Every overlay, extension and skill carries `sources` in the form the skillbook uses, with `covers` replaced by locators.

### Bundle origins and trust

The bundle is one format for everyone. The publisher, the author, a community group and the reader each produce the same shape for the same ISBN, What tells them apart is `book.json` `origin` (`publisher`, `author`, `community`, `reader`) and the signature on `bundle.c2pa`: a publisher key, an author identity carried as a CAWG identity assertion, or no signature. The plan is for the server to load several bundles for one book, merge them, keep each artifact's origin, and label blocks in the reader by it (official, by the author, community, mine). Today it loads one bundle per ISBN, from `books/<isbn>/`, and the reader shows no origin labels.

Origin also decides what a bundle is allowed to do, since some artifacts are code:

| Artifact | Data or code | Who may supply it |
|---|---|---|
| Summaries, quiz and chart blocks, tool forms | Data | Any bundle |
| Widget blocks naming a built-in component with parameters | Data | Any bundle. The catalog of components lives in `src/widgets.ts` |
| Widgets shipped as HTML in the bundle | Code in the reader's iframe | Signed bundles on the reader's trust list |
| Extensions | Code in the server process | Signed bundles on the reader's trust list |
| Skills | Data, served per SEP-2640 with digests | Any bundle; the credential travels with the skill |

A publisher-signed skill is the case the format is for. Served over MCP it carries its file digests and the bundle credential, so a client hook or a gateway can record that the official skill for a given ISBN and section was loaded, and a marketplace has a signed artifact to pay against.

Today the eight rule tools are one file each under `extensions/`, loaded only when the file's hash is in the reader's `trust.json`, with `npm run trust` to add them. All four bundles are `origin: community` with an unsigned `authored_by`.

### Deriver (`npm run derive -- <book.epub|book.pdf>`)

The official transform. It is the only writer of `book.json` and `index.md`, and it runs on the reader's own copy. With no step named it runs `ingest` then `verify`.

1. `ingest`: pin the source hash, list units and locators. Deterministic, no model.
2. `summarize`: if the publisher supplied abstracts (see Asks), copy them and record `by: publisher`. Otherwise `summarize --model <id>` writes an entry for every unit that lacks one, skipping units that open a chapter, since those show the chapter entry. It makes one call per unit at effort `medium` and retries once if a summary reuses a 12-word run of the section. Each entry records the model id and prompt hash, and the step records `by: { model, prompt_sha256 }`. `summarize --from <INDEX.md>` migrates a skillbook index instead: its book summary and one entry per chapter, recorded as `by: claude` with the date the skillbook was built and the `INDEX.md` hash.
3. `verify`: every `book:` locator in the bundle resolves to the book, a chapter, a unit or a heading; no bundle file contains a verbatim run of book text over the limit; every overlay and extension has a `sources` block; every skill's frontmatter is well formed (name equals directory, naming rules, description, `metadata.sources`, `metadata.source_hash` equal to `book.json`) and every `book://` URI in it resolves; and the derivation record covers every file. It fails loudly. The verbatim limit is 12 words, stored in `book.json` `policy` and checked against every file, headings excluded, since titles label the entries. Extensions are read as text.
4. `code --repo <owner/name>` (optional): pin the book's companion repo at a commit, write `code.json` and a links overlay per chapter, and add a `policy.code` clause citing the section where the book names the repo ("Using Code Examples" in O'Reilly books, "Download the example code files" in Packt's, or `--permission <locator>`). Files map to chapters by a `chNN` or `chapterNN` folder or file name. The step records `inputs: [{ source: "git:<repo url>@<commit>" }]`. `code.json` is a bundle file, so the credential signs the commit and every file's blob hash. The repo is not a C2PA ingredient, since c2pa-python takes ingredients as files.
5. `sign` (optional): produce `bundle.c2pa`.

Authors and readers add layers 2 and 3 by hand or with a model, then re-run `verify --author <name>`, which appends an `author` step for the changed files. It records nothing while any other check fails.

`sign` runs `sign/sign_bundle.py` (c2pa-python through `uv`), since the Node binding does not document detached signing. The signed asset is a canonical JSON list of every bundle file with its SHA-256 and size, plus the ISBN, origin and source. The same list is a `org.personal-bookshelf.bundle` assertion (credentials signed before the rename carry `org.oreilly-bookshelf.bundle`, which `verify` still reads). The manifest's `c2pa.created` action has digitalSourceType `compositeWithTrainedAlgorithmicMedia`, because the bundle mixes model-written summaries with hand-written overlays, tools and skills. The EPUB or PDF is attached as an `inputTo` ingredient, which records its hash, not its content. Signing covers `book.json`, so any later derivation step makes the credential stale. `verify` then fails with "re-run sign", so the order is edit, `verify --author`, `sign`. The three O'Reilly bundles are signed with the C2PA test certificate: validation reports `Valid` with `signingCredential.untrusted`. An edited bundle file reports `assertion.dataHash.mismatch`.

`export-skill --out <dir>` copies each skill directory with `bundle.c2pa` beside `SKILL.md`, then checks every copied file against the digest the credential signed. The exported skill still reads the book through this server's `book://` resources, so the host needs the server connected.

### Server (`server.ts`)

Loads every EPUB and PDF in `BOOKS_DIR`, then any bundle whose ISBN matches, and merges: summaries into the TOC and the model-facing `content`, overlays spliced at locators, extensions registered as tools, skills exposed as resources per SEP-2640 with per-file digests. A book without a bundle still opens, with first-paragraph summaries and no interactive blocks.

Units are also exposed as resources `book://<isbn13>/<file>#<id>` so a host the reader has connected can read a section on request. That is the same act as the reader opening it, and it is logged the same way. `book://<isbn13>` is the contents, listing every unit's URI and summary. A heading's locator, as tools and overlays cite it, returns the unit that contains the heading. Only the book's own blocks are served, not overlays. A book with `code.json` also serves each code file as `code://<isbn13>/<path>`, fetched at the pinned commit, checked against its blob hash and cached locally.

Every tool result that contains book text or a derivation carries its sources twice: in `content` as the citation line the model reads, and as structured entries for the host. The entries follow SEP-3094, which was closed on 2026-11-08 to come back as an extension, in the shape `../citation-audit-demo` uses: they go in the result's `_meta["io.github.olaservo/citations"]`, and each binds to the text with a reference-style markdown link. The key is a stand-in under our own prefix until a working group names the extension, since `io.modelcontextprotocol/` is reserved for MCP. `book_open`, `book_chapter` and every extension result end with `From <label> [s1]` lines, the publisher's attribution line, and `[s1]: <url> "<title>"` definitions. The entries have `id`, `name`, `url`, `identifier` = the locator, `author`, `publisher`, `license` from the copyright page ("All rights reserved" for all four books), and `isPartOf` = the book with `copyrightYear` and `copyrightHolder`. The URL is the chapter file on the book's online edition without a fragment where the site has a page per file (O'Reilly's platform), or the book's page otherwise. A book with no online home gets no link: the text names its sources without markers, and its entries have no `id` or `url`. The entries go only to clients that declare the `io.github.olaservo/citations` client extension, as the SEP has servers omit them otherwise. On 2026-07-28 the declaration arrives with every request. Over stdio in the 2025 era it comes from `initialize`. Over HTTP in the 2025 era a client gets a session from its `initialize`, and the server keeps that session's declaration. The result passes the four citation-audit-demo checks with no findings. Claude Code (2.1.322 to 2.1.332) keeps a result's `_meta` in its session record and passes none of it to the model, and drops an unknown top-level field entirely. `data/citations.ts` is the one place that emits the entries. Bundle artifacts can also carry `org.c2pa/credential`, using the sidecar approach from `../c2pa-mcp-demo`. Book text itself is never signed by us, since it is not ours.

### Skills over MCP (`io.modelcontextprotocol/skills`)

Skills in bundles are served per the stable Skills extension at the [Skills extension specification](https://github.com/modelcontextprotocol/experimental-ext-skills) (SEP-2640, Final 2026-09-13). The TypeScript SDK ships the extension from 2.4.0 (`@modelcontextprotocol/server/ext/skills`); `data/skills.ts` builds the entries and a `SkillSource`, and `server.ts` attaches one `SkillsExtension` to every per-request server. The SDK applies the Agent Skills rule that frontmatter `metadata` maps strings to strings, so `sources` is a line-per-source string (see Frontmatter below). `ttlMs` and `cacheScope` go out on 2026-07-28 connections only.

- Capability: `capabilities.extensions["io.modelcontextprotocol/skills"] = { directoryRead: true }`, alongside `resources`.
- URIs: `skill://<isbn13>/<origin>/<name>/SKILL.md`, for example `skill://9798341639553/community/ai-agents-with-mcp/SKILL.md`. The final segment equals the frontmatter `name`, as the spec requires. The prefix is ISBN then origin, so a publisher skill and a reader skill with the same name are distinct URIs and the origin is readable from the URI alone.
- `skills/list`: one entry per skill in every loaded bundle, with the verbatim frontmatter and a complete `resources` array. Digests (`sha256:` over raw bytes) and sizes are computed from the bundle files at load. Bundle files are static, so no skill is `"dynamic"`.
- `skills/get`: the same entry by URI, `-32602` for a URI we do not serve.
- `resources/read`: every skill file, `text/markdown` for `SKILL.md`, with `name` and `description` from the frontmatter. Directory levels answer `resources/directory/read` as `inode/directory`.
- Frontmatter: `name`, `description`, `license`, and `metadata` carrying `origin`, `isbn`, `source_hash`, `authored_by` and `sources`, all strings. `sources` is one source per line, `locator: <locator>; covers: <what>`, which `verify` checks. Nothing under the reserved `io.modelcontextprotocol/` prefix.
- Credential: each skill entry in `skills/list` and `skills/get` carries `_meta["org.c2pa/credential"]` with the bundle's sidecar manifest as a `data:application/c2pa;base64,` URI (the SDK's `resources/read` has no `_meta` slot). The manifest's per-file hashes are the same SHA-256 the entry publishes, so a host can check the unsigned digest against the signed one. This is the provenance annotation the spec leaves to intermediaries under their own prefix, attached at the origin.
- Skill body: one navigation skill per book in `books/<isbn>/skills/<name>/SKILL.md`. Each routes a question to chapters by `book://` URI and says how to cite. No `allowed-tools`, since hosts ignore it for MCP-origin skills. `data/skills.ts` builds the entries from the bundle files at startup.
- Approval binds to the `resources` set, so a bundle update revokes it. For a derivation that is the right behaviour, and the derivation record says what changed.

All four skills verify with the MCP Inspector CLI 2.8.0 (`--method skills/list --verify`) over HTTP. The DDIA and AI Agents with MCP skills were also checked in both protocol eras. Not yet tried in fast-agent, the other host that reads v1 skills end to end.

### Groups (`io.modelcontextprotocol/groups`, draft)

`data/groups.ts` serves the draft Groups extension from [progressive-disclosure-wg#19](https://github.com/modelcontextprotocol/progressive-disclosure-wg/pull/19). `groups/list` returns one group per book, described by the book's skill description when it has a skill. `groups/get` on a book returns its chapters as nested groups. `groups/get` on a chapter returns its units as scoped resources, at the same `book://` URIs the contents resource lists. An unknown group name gets `-32602`, which is what protocol 2026-07-28 uses for a missing resource; the draft names `-32002`.

### Record (`data/memory.ts`, `data/usage.ts`)

The memory directory is as `DESIGN.md` describes, with two additions. Chapter files keep their `ch-NN.md` names and gain a `locator:` line in their frontmatter. A `usage.jsonl` per book appends one line per delivery: `{ at, locator, unit_hash, via: "epub" | "pdf" | "bundle" | "repo", artifact, consumer: "reader" | "model" | "resource" }`. The five events map onto OpenAttribution's stages so the log can be exported in that shape without changing what is collected: `displayed` is the reader opening a unit; `retrieved` covers the unit's bundle summary sent to the model, `book://` and `skill://` reads, and the contents resource; `grounded` is a passage sent to chat; `cited` is each source of an extension result; `engaged` is a quiz answer. Lines for a heading also name the containing `unit`, and `unit_hash` comes from `book.json`. Tool calls are logged with `consumer: "model"`, since the server cannot tell a reader's form from a model's call. Quiz answers are keyed by the unit's locator and a hash of the question, so they survive changes to units and overlay positions. An old-id memory folder is migrated at startup, before the usage log can create the ISBN folder. The log stays local unless the reader exports it; the export script is not written yet.

## The chain

```
EPUB or PDF (publisher; hash + date; ideally publisher-signed)
  -> bundle (derivation record naming the EPUB hash; deriver-signed)
    -> tool result (citations by locator; credential for bundle artifacts)
      -> usage record (what was delivered, to whom, when)
```

Each link names the previous one by hash and locator, so a validator can walk it in either direction: from a quiz answer back to the section it tests, or from a section forward to everything derived from it.

## Rights, restated for this shape

- The EPUB or PDF never leaves the machine and is never copied into a bundle, a cache that other people can read, or a commit. `books/` in this repo holds bundles only. Source files live in `BOOKS_DIR`, gitignored. PDF figure images are held in memory for the running server only.
- Bundles are ours, CC-BY-4.0, with the book credited per artifact. Summaries are derived works and say so. The verbatim-length gate is a policy, not a legal boundary, and `docs/bundles.md` says so.
- Text reaches a model only through actions the reader takes: opening a section, sending a passage, or connecting a host that reads a resource. All three are logged.
- Run over stdio or bind to localhost. A Streamable HTTP endpoint reachable by others serves the book to them.

## Asks for publishers

1. Keep section ids stable within an edition and say whether they match the anchors of the publisher's online edition, so locators resolve there. O'Reilly: confirm that EPUB section ids match the anchors on learning.oreilly.com, say which ISBN the platform uses for a title (it differs from the EPUB's for the O'Reilly books here), and put the edition's own ISBN in the OPF (the DDIA 2e EPUB carries the first edition's). PDF publishers: keep shipping tagged PDFs with named destinations, as Packt's does, and put the title and authors in the PDF metadata.
2. Ship per-chapter abstracts in the OPF, the PDF's metadata or a JSON sidecar. That is the one layer-1 input no local transform can produce with the publisher's authority.
3. Sign the ebook, or ship a sidecar `.c2pa`, and include a CAWG training-and-mining assertion that states what use is permitted (for example inference allowed, training not). The chain above then starts from a publisher-signed root.
4. Publish a machine-readable statement of what derivations are permitted with credit (summaries, quizzes, rule tools, navigation skills) and what is not (text redistribution). CC Signals is the closest existing vocabulary.
5. Adopt or host the deriver as the official transform, so bundles made by authors and readers share one format and one record.

## Workarounds until the official pieces exist

Several steps depend on something a publisher, a standards group or an SDK has not shipped. Each has a stand-in so the demo runs end to end, and each stand-in is marked in the data so the official piece replaces it without a redesign. The rule for every row: the record says which one was used.

| Needs | Status | Workaround now | How the official piece slots in |
|---|---|---|---|
| Chapter and section summaries | Publisher abstracts do not exist | The deriver's `summarize` step calls a model API directly, one call per unit, and records `by: model`, model id and prompt hash in the derivation record. The two skillbook `INDEX.md` sets migrated as `by: claude`. Chapter summaries for the other two books written by Claude from the reader's copy and recorded as `author` steps | The deriver copies abstracts from the OPF or a publisher JSON sidecar and records `by: publisher`. Model summaries stay as a fallback for units the publisher did not cover |
| Platform anchors | Unconfirmed that EPUB ids match learning.oreilly.com fragments; the Packt book links its eBook page, which has no per-chapter pages | Locators use the EPUB ids regardless. `sourceUrl` links to the chapter file without a fragment | Once confirmed, the fragment is appended. If they differ, `book.json` gains an id-to-anchor map produced by the deriver from a mapping the publisher supplies |
| Publisher-signed ebook with a use assertion | Neither O'Reilly nor Packt signs its ebooks | The chain starts at the file's SHA-256 and date, recorded in `book.json` as `source: { hash, date, signed: false }` | The deriver reads the publisher's manifest, verifies it, records `signed: true` and the signer, and copies the CAWG training-and-mining assertion into `book.json` so the server can display permitted use |
| Machine-readable derivation policy | No publisher statement of what derivations are allowed | `book.json` `policy` is filled from the rights posture in `ATTRIBUTION.md`, marked `source: assumed`, and the reader shows it as our reading of the rights, not the publisher's | The deriver reads a publisher policy file (CC Signals vocabulary or whatever the publisher adopts), marks `source: publisher`, and `verify` enforces it, for example the verbatim-length limit |
| Official transform | The deriver is ours | `npm run derive` in this repo, versioned, with its version in every derivation record | If a publisher adopts or hosts a transform, bundles it produces carry `origin: publisher` and its tool id. Ours keeps producing `reader` and `community` bundles in the same format |
| Author identity on bundles | No author signing flow, no CAWG identity in use | Bundles carry `origin` and an unsigned `authored_by` in `book.json`. The reader labels them by origin and the trust table treats them as unsigned, so their code does not run without the reader adding them to the trust list by hand | Author signs `bundle.c2pa` with a CAWG identity assertion. The trust list keys on the verified identity and the label changes from claimed to verified |
| Content credential on bundle files | C2PA has no JSON or Markdown embedding in shipping SDKs | Sidecar `bundle.c2pa` produced with c2pa-python over the bundle files, using the C2PA test certificates as in `../c2pa-mcp-demo`, so validators report `signingCredential.untrusted` and the demo says so on screen | Replace the test certificate with a real signing identity. Nothing else changes, since sidecar signing is the spec's answer for handler-less formats |
| Credential and citations on tool results | `org.c2pa/credential` (discussion #3225) is not adopted, and SEP-3094 was closed to return as an extension | The citation entries go in the result's `_meta` under `io.github.olaservo/citations` for clients that declare that extension, with the citation text also in `content` as markdown reference links. The bundle credential goes on the skill entry in `_meta` under `org.c2pa/credential`. Hosts that do not know the fields ignore them | If either SEP changes shape, the emitting code is one function in `data/citations.ts`. If a different mechanism wins, the same function emits that |
| Hosts that load MCP-served skills | Few hosts implement the extension | Demo with the Inspector CLI verification and fast-agent. The reader itself never needs the host to load a skill, since the skill points at this server's resources | Any host on the client matrix picks the skills up unchanged |
| Usage export format | OpenAttribution Content Telemetry has no MCP integration shipped | `usage.jsonl` per book with the five event names as a field. Export is a script that reshapes the file | The script posts to the telemetry SDK when it exists. The events collected do not change |

The current state of the stand-ins is the status table in `README.md` ("Status"). It is kept out of the app.
