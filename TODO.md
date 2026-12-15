# TODO

Open work for the bookshelf. Remove an item when it lands, and note the change in the commit. Stand-ins that wait on a publisher, a standards group or an SDK are in the Workarounds table and the Asks in `ARCHITECTURE.md`, not here.

## Reader and app

- Check in a host that clicking a cross-reference or footnote link (for example `[45]` in DDIA ch. 6 › Leaderless Replication) jumps to the right unit and scrolls to the target. Screenshots of the basic host timed out when this was tried.
- Let the reader send a whole section to the model, not just a selection within one block. Explain-back sends its message with `ui/message`, and this could do the same.
- B as a full landing view: a card grid with tags and progress, closest to learning.oreilly.com "My library". Could be a toggle in the drawer or next to the header crumb.
- Search results as "related titles" in the reader sidebar.
- Host-side O'Reilly integration, where the model calls the `oreilly` server directly and then `bookshelf_show` with its results. Only the server-side proxy is wired, and only with `OREILLY_MCP_TOKEN`.
- Stretch overlays for AI Agents with MCP: `registry_lookup` (live MCP Registry call from ch. 4) and a Code Mode token chart (ch. 9, only if the chapter gives numbers).
- An acp-memory scanner for the memory directory.

## Choosing what to learn yourself

- Suggest marks from the book itself (chapter summaries, the author's emphasis) for readers new to a topic.
- Topics that span books, as a grouping over section marks.

## PDF books

- Load PDFs off the startup path. The MCP Engineering Handbook adds about 14 s to server start, most of it pdf.js reading text.
- Untagged PDFs: they are skipped today. A layout-based loader (font sizes, positions) would be a second path.
- Narrow table cells split words ("Mcp‑Session‑I d" in ch. 4 Table 4.1) and run some cell lines together ("subscriptions/listentaskIds" in ch. 7 Table 7.1).
- Long listing lines are rejoined when they reach the column's right edge; a few ch. 5 samples still wrap wrongly.

## Bundles and the deriver

- Re-sign the DDIA, AI Agents with MCP and AI Agents: The Definitive Guide bundles (`derive … sign`). Their skills changed on the `shared-reading-skill` branch, so `bundle.c2pa` no longer matches and `verify` fails. Signing needs the C2PA test certificates from a c2pa-python checkout at `../../c2pa/c2pa-python`, which neither LEGION7 nor sandyland has.
- Section summaries for the MCP Engineering Handbook (`summarize --model`); its sections show their first paragraph until then. Sign its bundle with `derive sign`.

- Usage export: a script that reshapes `usage.jsonl` into OpenAttribution's format.
- Ask the author of *AI Agents: The Definitive Guide* about the LICENSE file the repo's README lists but the repo does not have. Re-run `derive code` if one is added, so `code.json` records it.

## Hosts

- Rename the local folder from `oreilly-bookshelf` to `personal-bookshelf` (the GitHub repo is renamed), and update `claude mcp add` entries and host configs that point at the old path.

- Claude Code gives the model a result's `structuredContent` as text and drops `content` when both are set (citation-audit-demo's probe, 2.1.322 to 2.1.332). MCP Apps says `structuredContent` is not added to model context. In Claude Code the model would get `book_open`'s whole chapter payload and lose the summary, citation links and attribution line. Check it with the bookshelf, then report it or move the UI payload out of `structuredContent`.
- Try the bookshelf in VS Code Copilot agent sessions, which support both MCP Apps and Skills over MCP (VS Code 1.147 or later).
- Try the skills in fast-agent.
- Consider reporting two MCP Inspector CLI 2.8.0 problems seen on Windows: a positional URL target fails with `fetch failed` while `--server-url` works, and the process crashes on exit after an error result (`UV_HANDLE_CLOSING` assertion).
