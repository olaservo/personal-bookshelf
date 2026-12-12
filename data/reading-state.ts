// The reader's place and chosen depth in each book, served as a dynamic skill at
// skill://shelf/reader/reading-state/. SKILL.md is fixed. books/<isbn>.md is written from the state in
// memory on every read, so the entry publishes "dynamic" in place of a file list and digests.

import type { Book } from "./books.js";
import { toUri } from "./book-resources.js";
import { DEPTH_GUIDANCE, DEPTH_LABEL, DEPTHS, unitLabel } from "./depth.js";
import type { State } from "./memory.js";
import type { DynamicSkill } from "./skills.js";

const NAME = "reading-state";
const DESCRIPTION = "Where the reader is in each book on this shelf and how deep they chose to go on each section: learn it myself, know enough to check, or hand it off. Use before answering from a book the reader is studying, and when they ask what to read or review next.";

const SKILL_MD = `---
name: ${NAME}
description: "${DESCRIPTION}"
---

# Reading state

This skill tells you where the reader is in each book on this shelf and how they asked you to treat each section. Its files are written from the reader's current state each time they are read, so read them again when the conversation has moved on.

## How to use it

1. List the \`books/\` directory of this skill. It has one file per book, named by ISBN.
2. Read the file for the book in question. It gives the section the reader last opened and every section they marked.
3. Treat each marked section as its mark says:
${DEPTHS.map((d) => `   - ${DEPTH_LABEL[d]}: ${DEPTH_GUIDANCE[d]}`).join("\n")}
4. A section with no mark is treated as "${DEPTH_LABEL.handoff}". The reader can override a mark by asking.

The marks are the reader's own. Change one only when they ask, with the \`learning_mark\` tool.
`;

function bookFile(book: Book, state: State): string {
  const s = state.books[book.id];
  const lines = [`# ${book.title}`, "", `Contents: \`book://${book.id}\``, ""];
  const last = s?.lastLocator ? book.chapters.findIndex((c) => c.locator === s.lastLocator) : -1;
  lines.push(last >= 0 ? `Last opened: ${unitLabel(book, last)} (\`${toUri(s!.lastLocator!)}\`)${s!.opened ? `, ${s!.opened.slice(0, 10)}` : ""}.` : "Not opened yet.");
  const marked = book.chapters.flatMap((c, i) => (c.locator && s?.marks[c.locator] ? [{ c, i, m: s.marks[c.locator] }] : []));
  lines.push("", "## Chosen depth", "");
  if (!marked.length) lines.push("No sections marked.");
  for (const { c, i, m } of marked) lines.push(`- [${DEPTH_LABEL[m.depth]}] ${unitLabel(book, i)}: \`${toUri(c.locator!)}\`, marked ${m.at.slice(0, 10)}`);
  return lines.join("\n") + "\n";
}

export function readingStateSkill(books: () => Book[], state: State): DynamicSkill {
  return {
    root: `skill://shelf/reader/${NAME}`,
    frontmatter: { name: NAME, description: DESCRIPTION },
    files: () => [
      { path: "SKILL.md", text: SKILL_MD },
      ...books().map((b) => ({ path: `books/${b.id}.md`, text: bookFile(b, state) })),
    ],
  };
}
