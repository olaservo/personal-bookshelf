---
name: designing-data-intensive-applications
description: Answer questions about data systems design from Designing Data-Intensive Applications, 2nd edition (Martin Kleppmann and Chris Riccomini, O'Reilly), reading the relevant sections of the reader's own copy through this server and citing them by locator. Use when choosing storage, replication, sharding, transaction or consistency guarantees, designing batch or stream processing, or explaining how a distributed system behaves under faults.
license: CC-BY-4.0
metadata:
  origin: community
  isbn: "9781098119065"
  source_hash: 5dc11eecec36195911f3ac63268e175375a428251e67194b7ab309af068d42f5
  authored_by: Ola Hungerford (https://github.com/olaservo), unsigned
  sources: |-
    locator: book:9781098119065; covers: Designing Data-Intensive Applications, 2nd edition, whole book
---

# Designing Data-Intensive Applications

This skill routes a question to the right part of *Designing Data-Intensive Applications*, 2nd edition, by Martin Kleppmann and Chris Riccomini (O'Reilly). Read it the way the shelf's `read-a-book` skill says (`skill://shelf/community/read-a-book/SKILL.md`): pick two or three sections from the contents resource, `book://9781098119065`, read them by `book://` URI, cite each point by locator, and end with the attribution line from the contents resource.

## Where to start

`references/where-to-start.md` in this skill maps each kind of question to the chapter to open first. Read it when the question does not name a chapter. A host that cannot read this skill's other files can find the same chapters in the contents resource.

## Tools from this book

When the server has them loaded, two tools apply rules from the book directly. Each result ends with the sections it came from.

- `quorum_check`: whether a quorum configuration holds, what it tolerates, and when it can still return stale data (ch. 6).
- `isolation_diagnostic`: the minimum isolation level and working mechanisms for an observed transaction anomaly (ch. 8).
