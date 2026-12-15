---
name: read-a-book
description: How to answer a question from a book on this shelf, reading the relevant sections of the reader's own copy through this server and citing them by locator. Use together with a book's own skill, or whenever you answer from a book this server serves.
license: CC-BY-4.0
metadata:
  origin: community
  authored_by: Ola Hungerford (https://github.com/olaservo), unsigned
---

# Reading a book on this shelf

The books on this shelf are the reader's own copies. Their text stays on the reader's machine, and you reach it only through the MCP server that serves this skill. Each book also has its own skill, which says what the book covers, which chapter to open first, and which tools and code come with it.

## How to read a book

1. Read the book's contents resource, `book://<isbn>`. It lists every chapter and section with its locator and a short summary that says when to open it. The book's skill names the chapter to start from.
2. Pick the sections that fit the question. Read each one with `resources/read` at its `book://` URI, which is the locator with `book:` replaced by `book://`. Read two or three sections rather than a whole chapter.
3. Answer from what you read. Cite each point by chapter, section and locator, for example "ch. 6, Leaderless Replication (`book:9781098119065/ch06.html#sec_replication_leaderless`)". Summarize in your own words and quote at most a sentence at a time. End the answer with the attribution line given in the contents resource, once.
4. If the sections you read do not answer the question, say so and name the section you would read next. Do not fill gaps from memory and attribute them to the book.

## Companion code

When a book has a companion repo, the contents resource lists its files under each chapter as `code://` URIs. Read the matching example when the question asks how to build something, and quote it with the attribution line. The book's skill says what the code's license allows.

## The reader's marks

The reader can mark a section "learn it myself", "know enough to check" or "hand it off". `book://` reads and tool results say which sections are marked and how to treat them, and the `reading-state` skill lists every mark. Respect them unless the reader asks otherwise.
