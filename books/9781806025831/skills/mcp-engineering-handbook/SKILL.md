---
name: mcp-engineering-handbook
description: Answer questions about engineering MCP servers, clients and systems from MCP Engineering Handbook (Peder Holdgaard Pedersen, Packt, 2026), reading the relevant sections of the reader's own copy through this server and citing them by locator. Use when designing tools or resources, choosing how to wrap an API, handling transports, errors and versioning on the 2026-07-28 protocol, building clients, using extensions such as Tasks or MCP Apps, designing auth, or running MCP in production.
license: CC-BY-4.0
metadata:
  origin: community
  isbn: "9781806025831"
  source_hash: d0556d5eebd892e64e16281a6c30decde810f18ea1e346640c5d7390ac730cf4
  authored_by: Ola Hungerford (https://github.com/olaservo), unsigned
  sources: |-
    locator: book:9781806025831; covers: MCP Engineering Handbook, whole book
---

# MCP Engineering Handbook

This skill routes a question to the right part of *MCP Engineering Handbook* by Peder Holdgaard Pedersen (Packt, 2026), written against the 2026-07-28 MCP revision with examples in C#, Python and TypeScript. The book text stays on the reader's machine. You reach it through the MCP server that serves this skill, and only through that server.

## How to use the book

1. Read the resource `book://9781806025831`. It lists every chapter and section with its locator and a short summary.
2. Pick the sections that fit the question. Read each one with `resources/read` at its `book://` URI, which is the locator with `book:` replaced by `book://`. Read two or three sections rather than a whole chapter.
3. Answer from what you read. Cite each point by chapter, section and locator, for example "ch. 5, 5.1 Wrapping existing APIs (`book:9781806025831/ch05#h1_109`)". Summarize in your own words and quote at most a sentence at a time. End the answer with the attribution line given in the contents resource, once.
4. If the sections you read do not answer the question, say so and name the section you would read next. Do not fill gaps from memory and attribute them to the book.

## Where to start

`references/where-to-start.md` in this skill maps each kind of question to the chapter to open first. Read it when the question does not name a chapter. A host that cannot read this skill's other files can find the same chapters in the contents resource from step 1.

## Code

The book's companion repo has runnable examples for chapters 1 to 3, 5 to 7, 9, 10 and 12 in C#, Python and TypeScript, MIT licensed. The contents resource lists each file under its chapter as a `code://` URI. Read the matching example when the question asks how to build something, and quote it with the attribution line.

## Tools from this book

When the server has them loaded, three tools apply the book's guidance directly. Each result ends with the sections it came from.

- `freshness_pick`: how a resource should stay fresh in client caches: template or static, cacheScope, ttlMs, notifications, digests (ch. 3).
- `wrap_approach`: progressive disclosure, one tool per endpoint, logical operations or a hybrid for wrapping an API (ch. 5).
- `auth_strategy`: the client-to-server grant, client registration and the downstream path for a server's auth (ch. 9).
