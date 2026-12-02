# Bundles

Each book edition has a bundle in `books/<isbn>/` with no book text in it: `book.json` (metadata, source hash, assumed rights policy, chapter and unit list with locators, derivation record), `index.md` (a summary per chapter and unit), `overlays/*.json` and `extensions/*.ts`. The format and the reasons for it are in `ARCHITECTURE.md`.

## How the books are read

`data/epub-book.ts` reads an EPUB in place, turns the HTMLBook markup into blocks, and splits each chapter into its opening plus one reading unit per top-level section. `data/pdf-book.ts` does the same for a tagged PDF from its structure tree: a large H1 starts a chapter, a body-size H1 a unit. Every unit is addressed as `book:<isbn13>/<file>#<id>`: the EPUB spine file, or for a PDF the chapter key (`ch05`, `preface`), and the publisher's id for the section, which in a PDF is its named destination. Source files are found in `BOOKS_DIR` (default `./books`, gitignored). Without the file, the book shows as a stub saying where to put it.

Book ids are ISBN-13s. The old ids `ddia-2e` and `ai-agents-with-mcp` still work. Any other EPUB or PDF in `BOOKS_DIR` with an ISBN opens with default styling and the first paragraph of each section as its summary. To give a book its metadata, a colour, tags and a link, add it to `catalog` in `data/library.ts`.

## The deriver

`npm run derive` is the only writer of `book.json` and `index.md`:

```
npm run derive -- <book>                                      # ingest, then verify
npm run derive -- <book> summarize --from <skillbook INDEX.md>  # migrate skillbook summaries
npm run derive -- <book> summarize --model claude-sonnet-5-5    # write missing unit summaries
npm run derive -- <book> verify --author "<name>" [--note ...]  # record hand edits
npm run derive -- <book> code --repo <owner/name> [--ref <ref>] # pin the book's companion code repo
npm run derive -- <book> sign                                   # books/<isbn>/bundle.c2pa, then verify it
npm run derive -- <book> export-skill --out <dir>               # copy the skills, with bundle.c2pa, and check them
```

`ingest` also records the copyright year, holder, hyphenated ISBN and license from the copyright page in `book.json` `metadata.rights`. Tool results, the `book://` contents and every section end with an attribution line built from those fields, in the form O'Reilly asks for in each book's "Using Code Examples" section: *Title* by Author (Publisher). Copyright Year Holder, ISBN.

`verify` fails if a locator does not resolve, if any bundle file contains a 12-word run of book text, if an overlay or extension has no `sources`, or if a file does not match the derivation record. The 12-word check is our policy, not a legal boundary.

`summarize --model` sends each section's text to the model, one call per unit, and needs `ANTHROPIC_API_KEY` in the environment or in `.env` here (gitignored). It costs about a dollar per book here (50 to 70 sections each). `BUNDLES_DIR` moves the bundles directory. Bundle files are kept LF on checkout (`.gitattributes`) because `verify` hashes their bytes.

## Companion code

Each book links its official companion repo: the one the book itself names, in O'Reilly's "Using Code Examples" section or Packt's "Download the example code files". `code` pins that repo at one commit. It writes `code.json` (repo, commit, the license GitHub reports, and each code file's path, chapter and git blob hash, with no code) and `overlays/code.json` (a callout at the start of each chapter linking each example on GitHub, plus Colab for notebooks). Files map to chapters by a `chNN` or `chapterNN` folder or file name. It adds a `code` clause to the policy that cites the repo's license, if any, and the book section that names the repo, found by its title or given with `--permission <locator>`.

| Book | Repo | License |
|---|---|---|
| *AI Agents: The Definitive Guide* | `Nicolepcx/ai-agents-the-definitive-guide`, 35 notebooks, ch. 1 to 12 | none (the repo's README lists a LICENSE file the repo does not have) |
| *AI Agents with MCP* | `kylestratis/ai_agents_mcp_examples`, 96 files, ch. 3 to 7 | MIT |
| *MCP Engineering Handbook* | `PacktPublishing/The-MCP-Engineer-Handbook`, 128 files in C#, Python and TypeScript, ch. 1 to 3, 5 to 7, 9, 10 and 12 | MIT |
| *Designing Data-Intensive Applications* | none. The preface links `ept/ddia2-references`, which holds literature references, not code | |

## Signing

`sign` needs [uv](https://docs.astral.sh/uv/). It runs `sign/sign_bundle.py` (c2pa-python), which signs a list of every bundle file's SHA-256 as a detached C2PA manifest, with the EPUB or PDF recorded as an ingredient by hash. `C2PA_CERT` and `C2PA_KEY` choose the signing identity. The default is the C2PA test certificate from a `c2pa-python` checkout at `../../c2pa/c2pa-python`, so validators report `signingCredential.untrusted`. Re-run `sign` after any change to the bundle; `verify` fails while the credential is stale. Each skill entry in `skills/list` and `skills/get` carries the credential in `_meta["org.c2pa/credential"]`.

## Overlays

`overlays/*.json` lists blocks added on top of the book's text: `{ anchor, position?, sources, block }`. `anchor` is the locator of a heading, for example `book:9781098119065/ch06.html#sec_replication_quorum_condition`. `sources` names the locators the block draws on, each with a display label. `applyOverlays` in `data/overlays.ts` splices each block in at the end of the anchored heading's run of text (or at its start with `position: "start"`) when the book loads. Missing anchors are logged, not fatal.

Two block types exist only for overlays: `widget` names a client-side component in `src/widgets.ts` with params, and `tool` renders a form whose fields become the arguments of a server tool called from the reader. Both carry a `cite` (book chapter, section, heading) shown under the block.

| Widget | Where |
|---|---|
| `quorum-overlap` | DDIA ch. 6 › Leaderless Replication |
| `mxn-connectors` | AI Agents with MCP ch. 1: sliders for M models and N tools, M × N versus M + N |
| `json-rpc-classifier` | AI Agents with MCP ch. 8, and MCP Engineering Handbook ch. 4 › 4.6.1 Error codes: paste a message and get request, notification, result or error plus the error code's layer |
| `task-state-machine` | AI Agents with MCP ch. 9, and MCP Engineering Handbook ch. 7 › 7.3 The Tasks extension: the Tasks extension's states with only legal events enabled |

`overlays/quizzes.json` adds quiz blocks at the end of each chapter, each with a `cite`: three at every Summary in DDIA and *AI Agents with MCP* (ch. 9 has no Summary, so its questions close the final section), at each Conclusion in *AI Agents: The Definitive Guide*, and 39 drawing on whole chapters at each Summary in the *MCP Engineering Handbook*. The *Definitive Guide* questions, and the Handbook's quizzes, summaries and extensions, were written by Claude from the reader's copy and are recorded as such in their derivation records. `overlays/code.json`, written by `derive code`, opens each chapter that has companion code with a callout of links.

## Extensions

`extensions/*.ts` re-express rules from the book as code, following `ddia-v2/extensions/README.md`: mechanical and in our own words. Each file default-exports one tool: name, description, input schema, `sources` (locators with labels) and a `run` function. Every result ends with the sections it drew on, by label and locator. The server registers them as ordinary tools, visible to the model and also called from `tool` overlays in the reader. The server loads each one only when it is on your trust list (README, "Extensions and trust").

| Tool | Inputs | Answers | Overlay |
|---|---|---|---|
| `quorum_check` | n, w, r, optional `down` | whether w + r > n holds, failures tolerated, whether reads and writes succeed with `down` nodes unreachable, and the cases where a satisfied quorum still returns stale data | DDIA ch. 6 › Understanding the limitations of quorum consistency |
| `isolation_diagnostic` | an anomaly (dirty read or write, read skew, lost update, write skew, phantom) | the minimum isolation level that prevents it, the mechanisms that work and the ones that do not | top of DDIA ch. 8 › Weak Isolation Levels |
| `trifecta_check` | reads private data, ingests untrusted content, communicates with third parties | whether the Lethal Trifecta is complete, what each capability contributes, and the mitigations that remove each one | AI Agents with MCP ch. 7 › The Lethal Trifecta |
| `mcp_color` | handles untrusted content, takes a critical action, existing red or blue tools | the tool's MCP Colors label and a warning when it would mix red and blue in one server | AI Agents with MCP ch. 7 › MCP Colors |
| `transport_pick` | runs remotely, needs auth, horizontal scale, sub-millisecond latency, production | stdio or Streamable HTTP, the rows of Table 8-3 that decided it, and that transport's security checklist | AI Agents with MCP ch. 8 › The Right Transport for Your Use Case |
| `freshness_pick` | open-ended URI, rate of change, whether clients need changes at once, per-caller variation, consistent set, interim result | template or static resources, cacheScope, a ttlMs guide, notifications and digests | MCP Engineering Handbook ch. 3 › 3.4.4 Choosing a freshness strategy |
| `wrap_approach` | API size, nested payloads, rate of change, known workflows, per-endpoint control, prototype, open-ended composition, generated metadata | progressive disclosure, one tool per endpoint, logical operations or one of the book's two hybrids, with trade-offs | MCP Engineering Handbook ch. 5 › 5.1.5 Choosing an approach |
| `auth_strategy` | deployment, prototype, user present, enterprise SSO, mixed clients, downstream access | the client-to-server grant, client registration order, the downstream path and the rules for every path | MCP Engineering Handbook ch. 9 › 9.7.5 Choosing an auth strategy |

The *MCP Engineering Handbook* gives guidance with trade-offs more than decision tables, so the order of its tools' checks is ours and each file says so.
