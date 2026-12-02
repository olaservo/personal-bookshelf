// Citations on tool results, after SEP-3094 (closed 2026-11-08, to return as an extension). Each source
// becomes a reference-style markdown link in `content` ("[s1]" plus a "[s1]: url "title"" line), which
// any client renders as a link, and an entry in `_meta["io.github.olaservo/citations"]` keyed by
// the same label. The entries go only to clients that declare the extension, as the SEP has servers omit
// them for clients without support. The text, with its links and the attribution line, goes to every
// client. The shape follows citation-audit-demo, whose checks these results pass.
//
// The link goes to where the book can be read online: the chapter file on O'Reilly's platform without a
// fragment, since EPUB ids are not yet confirmed to match platform anchors (ARCHITECTURE.md, "Platform
// anchors"), or the book's page. A book with no online home gets no link: its sources are named in the
// text, and its entries carry the locator in `identifier` and no `id` or `url`.

import { CLIENT_CAPABILITIES_META_KEY, type ClientCapabilities, type McpServer, type ServerContext } from "@modelcontextprotocol/server";
import type { Book } from "./books.js";
import type { Source } from "./bundle.js";

// A stand-in under our own prefix, matching citation-audit-demo, until a working group names the extension.
// `io.modelcontextprotocol/` is reserved for MCP.
export const CITATIONS_EXTENSION = "io.github.olaservo/citations";

export interface Cited {
  // Lines to append to the text content: "From <label> [s1]" per source, then the link definitions.
  markdown: string;
  citations: Record<string, unknown>[];
}

export function cite(book: Book | undefined, sources: Source[]): Cited {
  const seen = new Set<string>();
  const unique = sources.filter((s) => !seen.has(s.locator) && seen.add(s.locator));
  const refs = unique.map((s, i) => ({ ...s, id: `s${i + 1}`, url: platformUrl(book, s.locator) }));
  const markdown = [
    ...refs.map((r) => `From ${r.covers}${r.url ? ` [${r.id}]` : ""}`),
    ...(book?.rights ? ["", attribution(book)] : []),
    ...(refs.some((r) => r.url) ? [""] : []),
    ...refs.filter((r) => r.url).map((r) => `[${r.id}]: ${r.url} "${title(book, r.covers).replace(/"/g, "'")}"`),
  ].join("\n");
  const authors = book?.authors.map((name) => ({ type: "Person", name }));
  const publisher = book?.publisher ? { type: "Organization", name: book.publisher.name } : undefined;
  const citations = refs.map((r) => ({
    ...(r.url ? { id: r.id } : {}),
    type: "Chapter",
    name: title(book, r.covers),
    ...(r.url ? { url: r.url } : {}),
    identifier: r.locator,
    ...(authors?.length ? { author: authors } : {}),
    ...(publisher ? { publisher } : {}),
    ...(book?.rights?.license ? { license: book.rights.license } : {}),
    ...(book ? { isPartOf: {
      type: "Book", name: book.title, isbn: book.id,
      ...(book.rights ? { copyrightYear: book.rights.copyright_year, copyrightHolder: book.rights.copyright_holder } : {}),
    } } : {}),
  }));
  return { markdown, citations };
}

// The result's `_meta` with the citations, for a client that declared the extension. Capabilities arrive
// per request on 2026-07-28 and from `initialize` before that.
export function citationsMeta(server: McpServer, ctx: ServerContext, citations: Record<string, unknown>[] | undefined): { _meta?: Record<string, unknown> } {
  if (!citations?.length) return {};
  const envelope = ctx.mcpReq.envelope as Record<string, ClientCapabilities | undefined> | undefined;
  const capabilities = envelope?.[CLIENT_CAPABILITIES_META_KEY] ?? server.server.getClientCapabilities();
  return capabilities?.extensions?.[CITATIONS_EXTENSION] ? { _meta: { [CITATIONS_EXTENSION]: citations } } : {};
}

// Title, author, publisher, copyright and ISBN: the form O'Reilly asks for in each book's "Using Code
// Examples", used for every book.
export function attribution(book: Book): string {
  const r = book.rights!;
  const authors = book.authors.length > 2 ? `${book.authors.slice(0, -1).join(", ")}, and ${book.authors.at(-1)}` : book.authors.join(" and ");
  const publisher = book.publisher?.short ?? book.publisher?.name;
  return `*${book.title}* by ${authors}${publisher ? ` (${publisher})` : ""}. Copyright ${r.copyright_year} ${r.copyright_holder}, ${r.isbn}.`;
}

function title(book: Book | undefined, covers: string): string {
  return book ? `${book.title}, ${covers}` : covers;
}

// book:<isbn>/<file>#<id> → <sourceUrl><file> where the site has a page per file, else <sourceUrl>.
function platformUrl(book: Book | undefined, locator: string): string | undefined {
  const file = locator.match(/^book:\d{13}\/([^#]+)/)?.[1];
  if (book?.sourceUrl && book.sourceUrlPerFile && file) return `${book.sourceUrl.replace(/\/?$/, "/")}${file}`;
  return book?.sourceUrl;
}
