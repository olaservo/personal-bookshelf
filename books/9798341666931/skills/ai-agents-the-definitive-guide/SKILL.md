---
name: ai-agents-the-definitive-guide
description: Answer questions about designing, deploying and evaluating production AI agents from AI Agents - The Definitive Guide (Nicole Koenigstein, O'Reilly, 2026), reading the relevant sections of the reader's own copy through this server and citing them by locator. Use when choosing an agent architecture or model, hardening tool calls and execution, deploying agents, building evaluations and benchmarks, adding memory, estimating cost, or threat-modeling an agent system.
license: CC-BY-4.0
metadata:
  origin: community
  isbn: "9798341666931"
  source_hash: c49c40c6279eb5784695268461911c8c44e272b5f8a80c6f99cfaa6b77e734cf
  authored_by: Claude Opus 5.5 for Ola Hungerford (https://github.com/olaservo), unsigned
  sources: |-
    locator: book:9798341666931; covers: AI Agents - The Definitive Guide, whole book
---

# AI Agents: The Definitive Guide

This skill routes a question to the right part of *AI Agents: The Definitive Guide* by Nicole Koenigstein (O'Reilly, 2026), a systems guide that runs from agent foundations through training, deployment, evaluation, memory, cost and security. The book text stays on the reader's machine. You reach it through the MCP server that serves this skill, and only through that server.

## How to use the book

1. Read the resource `book://9798341666931`. It lists every chapter and section with its locator and a short summary that says when to open it.
2. Pick the sections that fit the question. Read each one with `resources/read` at its `book://` URI, which is the locator with `book:` replaced by `book://`. Read two or three sections rather than a whole chapter.
3. Answer from what you read. Cite each point by chapter, section and locator, for example "ch. 12, Threat Modeling for AI Agents (`book:9798341666931/ch12.html#chapter_12`)". Summarize in your own words and quote at most a sentence at a time. End the answer with the attribution line given in the contents resource, once.
4. If the sections you read do not answer the question, say so and name the section you would read next. Do not fill gaps from memory and attribute them to the book.

## Where to start

| Question is about | Start at |
|---|---|
| What makes an LLM an agent, state machines, how much autonomy agents have | ch. 1, `book://9798341666931/ch01.html#chapter_1` |
| Reasoning loops (CoT, ToT, ReAct), human-in-the-loop, supervisor and swarm designs | ch. 2, `book://9798341666931/ch02.html#chapter_2` |
| Training agents with RL (GRPO, GSPO, ART), test-time compute and tree search | ch. 3, `book://9798341666931/ch03.html#chapter_3` |
| Choosing models, reasoning budgets, open versus closed, LoRA and quantization | ch. 4, `book://9798341666931/ch04.html#chapter_4` |
| Contracts and schemas, retries, checkpointing, MCP and tool discovery, deep agents | ch. 5, `book://9798341666931/ch05.html#chapter_5` |
| Sandboxing, path validation, A2A governance, programmatic tool calling | ch. 6, `book://9798341666931/ch06.html#chapter_6` |
| Going from MVP to production, circuit breakers, fallbacks, serving and cold starts | ch. 7, `book://9798341666931/ch07.html#chapter_7` |
| Stress and threat testing, evaluation harnesses, observability | ch. 8, `book://9798341666931/ch08.html#chapter_8` |
| Custom benchmarks, regression suites, repo benchmarks for coding agents, trajectories | ch. 9, `book://9798341666931/ch09.html#chapter_9` |
| Short- and long-term memory, memory types, hygiene, multi-agent memory | ch. 10, `book://9798341666931/ch10.html#chapter_10` |
| Cost drivers, deployment topology, GPUs and attention kernels, memoization | ch. 11, `book://9798341666931/ch11.html#chapter_11` |
| Threat models by layer, red teaming, runtime guardrails | ch. 12, `book://9798341666931/ch12.html#chapter_12` |

## Code

Every chapter has notebooks in the book's companion repo. The contents resource lists them under each chapter as `code://` URIs. Read one when the question asks how to build something, and quote the code with the attribution line. The book's Using Code Examples section allows using the code in your own programs and quoting it in answers. It does not allow selling or redistributing it.
