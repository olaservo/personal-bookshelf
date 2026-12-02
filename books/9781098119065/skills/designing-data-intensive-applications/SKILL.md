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

This skill routes a question to the right part of *Designing Data-Intensive Applications*, 2nd edition, by Martin Kleppmann and Chris Riccomini (O'Reilly). The book text stays on the reader's machine. You reach it through the MCP server that serves this skill, and only through that server.

## How to use the book

1. Read the resource `book://9781098119065`. It lists every chapter and section with its locator and a short summary that says when to open it.
2. Pick the sections that fit the question. Read each one with `resources/read` at its `book://` URI, which is the locator with `book:` replaced by `book://`. Read two or three sections rather than a whole chapter.
3. Answer from what you read. Cite each point by chapter, section and locator, for example "ch. 6, Leaderless Replication (`book:9781098119065/ch06.html#sec_replication_leaderless`)". Summarize in your own words and quote at most a sentence at a time. End the answer with the attribution line given in the contents resource, once.
4. If the sections you read do not answer the question, say so and name the section you would read next. Do not fill gaps from memory and attribute them to the book.

## Where to start

| Question is about | Start at |
|---|---|
| OLTP versus analytics, cloud versus self-hosting, distributed versus single node | ch. 1, `book://9781098119065/ch01.html#ch_tradeoffs` |
| Performance, reliability, scalability and maintainability as requirements | ch. 2, `book://9781098119065/ch02.html#ch_nonfunctional` |
| Relational, document and graph models and their query languages | ch. 3, `book://9781098119065/ch03.html#ch_datamodels` |
| Storage engines, indexes, column stores | ch. 4, `book://9781098119065/ch04.html#ch_storage` |
| Encoding formats and schema evolution | ch. 5, `book://9781098119065/ch05.html#ch_encoding` |
| Leader, multi-leader and leaderless replication, quorums | ch. 6, `book://9781098119065/ch06.html#ch_replication` |
| Sharding, rebalancing and secondary indexes | ch. 7, `book://9781098119065/ch07.html#ch_sharding` |
| Transactions and isolation levels | ch. 8, `book://9781098119065/ch08.html#ch_transactions` |
| Faults, clocks and partial failure | ch. 9, `book://9781098119065/ch09.html#ch_distributed` |
| Linearizability and consensus | ch. 10, `book://9781098119065/ch10.html#ch_consistency` |
| Batch processing | ch. 11, `book://9781098119065/ch11.html#ch_batch` |
| Stream processing | ch. 12, `book://9781098119065/ch12.html#ch_stream` |
| Designing systems around streams | ch. 13, `book://9781098119065/ch13.html#ch_philosophy` |
| Ethics, privacy and the data you collect | ch. 14, `book://9781098119065/ch14.html#ch_ethics` |

## Tools from this book

When the server has them loaded, two tools apply rules from the book directly. Each result ends with the sections it came from.

- `quorum_check`: whether a quorum configuration holds, what it tolerates, and when it can still return stale data (ch. 6).
- `isolation_diagnostic`: the minimum isolation level and working mechanisms for an observed transaction anomaly (ch. 8).
