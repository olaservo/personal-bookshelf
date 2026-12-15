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

This skill routes a question to the right part of *AI Agents with MCP* by Kyle Stratis (O'Reilly, 2026), which is written against the 2026-07-28 MCP specification and v2 of the Python SDK. Read it the way the shelf's `read-a-book` skill says (`skill://shelf/community/read-a-book/SKILL.md`): pick two or three sections from the contents resource, `book://9798341639553`, read them by `book://` URI, cite each point by locator, and end with the attribution line from the contents resource.

## Where to start

`references/where-to-start.md` in this skill maps each kind of question to the chapter to open first. Read it when the question does not name a chapter. A host that cannot read this skill's other files can find the same chapters in the contents resource.

## Code

Chapters 3 to 7 have runnable examples in the book's companion repo, one folder per step, MIT licensed. The contents resource lists each file under its chapter as a `code://` URI. Read the matching example when the question asks how to build a client or server feature, and quote it with the attribution line.

## Tools from this book

When the server has them loaded, three tools apply rules from the book directly. Each result ends with the sections it came from.

- `trifecta_check`: whether a tool, workflow or server completes the Lethal Trifecta, and how to break it (ch. 7).
- `mcp_color`: the MCP Colors label for one tool, and whether adding it would mix red and blue in a server (ch. 7).
- `transport_pick`: stdio or Streamable HTTP from the book's decision table, with the security checklist (ch. 8).
