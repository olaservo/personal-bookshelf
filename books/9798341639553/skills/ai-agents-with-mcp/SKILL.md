---
name: ai-agents-with-mcp
description: Answer questions about building MCP clients and servers from AI Agents with MCP (Kyle Stratis, O'Reilly, 2026), reading the relevant sections of the reader's own copy through this server and citing them by locator. Use when writing or debugging an MCP client or server in Python, choosing a transport, securing or testing a server, or looking up how the 2026-07-28 protocol handles sampling, elicitation, OAuth or Tasks.
license: CC-BY-4.0
metadata:
  origin: community
  isbn: "9798341639553"
  source_hash: 43875d4c9cbe396c8df688dc58d2bf6a19820c40e14c86aa1480b2974408c2d1
  authored_by: Ola Hungerford (https://github.com/olaservo), unsigned
  sources: |-
    locator: book:9798341639553; covers: AI Agents with MCP, whole book
---

# AI Agents with MCP

This skill routes a question to the right part of *AI Agents with MCP* by Kyle Stratis (O'Reilly, 2026), which is written against the 2026-07-28 MCP specification and v2 of the Python SDK. The book text stays on the reader's machine. You reach it through the MCP server that serves this skill, and only through that server.

## How to use the book

1. Read the resource `book://9798341639553`. It lists every chapter and section with its locator and a short summary that says when to open it.
2. Pick the sections that fit the question. Read each one with `resources/read` at its `book://` URI, which is the locator with `book:` replaced by `book://`. Read two or three sections rather than a whole chapter.
3. Answer from what you read. Cite each point by chapter, section and locator, for example "ch. 7, Keeping Your Server Secure (`book:9798341639553/ch07.html#server_security`)". Summarize in your own words and quote at most a sentence at a time. End the answer with the attribution line given in the contents resource, once.
4. If the sections you read do not answer the question, say so and name the section you would read next. Do not fill gaps from memory and attribute them to the book.

## Where to start

| Question is about | Start at |
|---|---|
| What an agent is, why MCP exists, other agent protocols | ch. 1, `book://9798341639553/ch01.html#ch01` |
| MCP's architecture, primitives, messages and connection lifecycle | ch. 2, `book://9798341639553/ch02.html#ch02` |
| Building a client and calling tools, resources and prompts | ch. 3, `book://9798341639553/ch03.html#ch03` |
| Sampling, roots, elicitation, OAuth, many servers, large tool lists | ch. 4, `book://9798341639553/ch04.html#ch04` |
| Building a server and shaping its tools, prompts and resources | ch. 5, `book://9798341639553/ch05.html#ch05` |
| Server utilities and client-provided capabilities on the server side | ch. 6, `book://9798341639553/ch06.html#ch06` |
| Testing, evaluations, security and publishing a server | ch. 7, `book://9798341639553/ch07.html#ch07` |
| stdio, Streamable HTTP, JSON-RPC and custom transports | ch. 8, `book://9798341639553/ch08.html#ch08` |
| Registry, gateways, extensions, Tasks and the SEP process | ch. 9, `book://9798341639553/ch09.html#ch09` |

## Code

Chapters 3 to 7 have runnable examples in the book's companion repo, one folder per step, MIT licensed. The contents resource lists each file under its chapter as a `code://` URI. Read the matching example when the question asks how to build a client or server feature, and quote it with the attribution line.

## Tools from this book

When the server has them loaded, three tools apply rules from the book directly. Each result ends with the sections it came from.

- `trifecta_check`: whether a tool, workflow or server completes the Lethal Trifecta, and how to break it (ch. 7).
- `mcp_color`: the MCP Colors label for one tool, and whether adding it would mix red and blue in a server (ch. 7).
- `transport_pick`: stdio or Streamable HTTP from the book's decision table, with the security checklist (ch. 8).
