// Progressive disclosure via groups (io.modelcontextprotocol/groups, the draft SEP in
// modelcontextprotocol/progressive-disclosure-wg#19). Each book is a top-level group, its chapters are
// nested groups, and a chapter's reading units are that group's scoped resources. The resource URIs are
// the book:// URIs the contents resource lists, read with resources/read as before.

import type { McpServer } from "@modelcontextprotocol/server";
import { ProtocolError, ProtocolErrorCode } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Book } from "./books.js";
import { toUri } from "./book-resources.js";
import { attribution } from "./citations.js";

export const GROUPS_EXTENSION = "io.modelcontextprotocol/groups";

interface Group { name: string; title: string; description: string }
interface Resource { uri: string; name: string; title: string; description?: string; mimeType: string }
interface Node { group: Group; instructions: string; groups?: Group[]; resources?: Resource[] }

// Group names: 1-64 characters, lowercase letters, digits and single hyphens.
const slug = (text: string, max = 64) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, max).replace(/^-+|-+$/g, "");

/**
 * The group graph for the shelf. `describe` gives a book group's description, from the book's skill when it has one.
 * With `top` "chapters", groups/list returns every chapter and the book groups are left out.
 */
export function shelfGroups(books: Book[], describe: (book: Book) => string | undefined, top: "books" | "chapters" = "books"): { top: Group[]; nodes: Map<string, Node> } {
  const nodes = new Map<string, Node>();
  const unique = (name: string) => {
    let out = name;
    for (let n = 2; nodes.has(out); n++) out = `${name.slice(0, 60)}-${n}`;
    return out;
  };
  const listed: Group[] = [];
  for (const book of books) {
    const bookGroup: Group = {
      name: unique(slug(book.title, 48)),
      title: book.title,
      description: describe(book) ?? `${book.title}${book.subtitle ? `: ${book.subtitle}` : ""}, by ${book.authors.join(", ")} (${book.year}).${book.tags.length ? ` Topics: ${book.tags.join(", ")}.` : ""}`,
    };
    const node: Node = {
      group: bookGroup,
      instructions: [
        `The chapters of ${book.title}, by ${book.authors.join(", ")}. Fetch a chapter's group to list its sections, then read a section with resources/read at its URI.`,
        ...(book.rights ? [`When an answer draws on this book, include this attribution once: ${attribution(book)}`] : []),
      ].join(" "),
      groups: [],
    };
    if (top === "books") {
      nodes.set(bookGroup.name, node);
      listed.push(bookGroup);
    }
    let chapter: Node | undefined;
    let key = "";
    for (const unit of book.chapters) {
      if (!unit.locator) continue;
      const title = unit.part?.title ?? unit.title;
      if (title !== key || !chapter) {
        key = title;
        const label = `${unit.part?.number ? `${unit.part.number}. ` : ""}${title}`;
        const group: Group = {
          name: unique(`${bookGroup.name}-${unit.part?.number ? `ch${String(unit.part.number).padStart(2, "0")}` : slug(title, 14)}`),
          title: label,
          description: unit.summary || label,
        };
        chapter = { group, instructions: `The sections of ${book.title}, chapter ${label}. Read one with resources/read at its URI.`, resources: [] };
        nodes.set(group.name, chapter);
        node.groups!.push(group);
        if (top === "chapters") listed.push(group);
      }
      chapter.resources!.push({ uri: toUri(unit.locator), name: unit.title, title: unit.title, ...(unit.summary ? { description: unit.summary } : {}), mimeType: "text/markdown" });
    }
  }
  return { top: listed, nodes };
}

/** Registers groups/list and groups/get and declares the extension. Call before the server connects. */
export function attachGroups(mcp: McpServer, shelf: { top: Group[]; nodes: Map<string, Node> }): void {
  const server = mcp.server;
  server.setRequestHandler("groups/list", { params: z.looseObject({ cursor: z.string().optional() }) }, () => ({ groups: shelf.top }));
  server.setRequestHandler("groups/get", { params: z.looseObject({ name: z.string() }) }, ({ name }) => {
    const node = shelf.nodes.get(name);
    // The SEP names -32002. Protocol 2026-07-28 answers a missing resource with -32602, and the SDK maps -32002 to it.
    if (!node) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Group not found: ${name}. groups/list lists the books.`);
    return { instructions: node.instructions, ...(node.groups?.length ? { groups: node.groups } : {}), ...(node.resources?.length ? { resources: node.resources } : {}) };
  });
  server.registerCapabilities({ extensions: { [GROUPS_EXTENSION]: {} } });
}
