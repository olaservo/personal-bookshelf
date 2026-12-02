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

| Question is about | Start at |
|---|---|
| What MCP is for, hosts, clients and servers, the data and transport layers, capabilities | ch. 1, `book://9781806025831/ch01#h1_13` |
| Designing tools for models: schemas, results, state, too many tools, structured output | ch. 2, `book://9781806025831/ch02#h1_26` |
| Resources, how hosts bring them into context, templates, caching and freshness | ch. 3, `book://9781806025831/ch03#h1_49` |
| stdio and Streamable HTTP, the stateless core, multi round-trip requests, errors, versioning, distribution | ch. 4, `book://9781806025831/ch04#h1_71` |
| Building servers: wrapping APIs, server design, elicitation, prompts, middleware, MCPB | ch. 5, `book://9781806025831/ch05#h1_106` |
| Building clients: hosts, the model layer, resilience, client-side security | ch. 6, `book://9781806025831/ch06#h1_151` |
| Extensions: auth extensions, Tasks, MCP Apps, living with protocol change | ch. 7, `book://9781806025831/ch07#h1_218` |
| Architectures: agents, control and trust, recursive MCP, progressive disclosure | ch. 8, `book://9781806025831/ch08#h1_272` |
| Auth: OAuth 2.1, CIMD and DCR, token exchange, ID-JAG, XAA, URL elicitation | ch. 9, `book://9781806025831/ch09#h1_319` |
| Evals, observability, deployment, gateways, operations | ch. 10, `book://9781806025831/ch10#h1_377` |
| Threat model, host enforcement, registries and supply chain, safety | ch. 11, `book://9781806025831/ch11#h1_417` |
| Where MCP sits among agents, A2A, skills and channels | ch. 12, `book://9781806025831/ch12#h1_447` |
| How MCP evolves and what is incubating | ch. 13, `book://9781806025831/ch13#h1_457` |

## Code

The book's companion repo has runnable examples for chapters 1 to 3, 5 to 7, 9, 10 and 12 in C#, Python and TypeScript, MIT licensed. The contents resource lists each file under its chapter as a `code://` URI. Read the matching example when the question asks how to build something, and quote it with the attribution line.

## Tools from this book

When the server has them loaded, three tools apply the book's guidance directly. Each result ends with the sections it came from.

- `freshness_pick`: how a resource should stay fresh in client caches: template or static, cacheScope, ttlMs, notifications, digests (ch. 3).
- `wrap_approach`: progressive disclosure, one tool per endpoint, logical operations or a hybrid for wrapping an API (ch. 5).
- `auth_strategy`: the client-to-server grant, client registration and the downstream path for a server's auth (ch. 9).
