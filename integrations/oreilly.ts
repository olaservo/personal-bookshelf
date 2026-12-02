// Optional: proxy to O'Reilly's Content MCP server (search_oreilly_content). The server registers the
// oreilly_search and oreilly_add tools only when OREILLY_MCP_TOKEN is set
// (https://learning.oreilly.com/access-tokens/). The O'Reilly server can also be added to the host
// directly, next to this one, with no token here.

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

export const OREILLY_MCP_URL = "https://api.oreilly.com/api/search/v1/mcp";
// Read per call: main.ts loads .env after this module is imported.
export const oreillyEnabled = () => !!process.env.OREILLY_MCP_TOKEN;

export type ContentType =
  | "articles" | "books" | "videos" | "courses" | "interactive"
  | "certifications" | "audiobooks" | "playlists" | "live";

export interface OreillyResult {
  ourn: string;
  title: string;
  authors: string[];
  publisher_names: string[];
  display_format: string;
  marketing_type: string;
  url: string;
  image_url: string;
  page_count: number | null;
  duration: number | null;
  tags: string[];
}

export interface SearchOutcome {
  results: OreillyResult[];
  note?: string;
}

export async function searchOreilly(
  query: string,
  opts: { n_items?: number; content_types?: ContentType[] } = {},
): Promise<SearchOutcome> {
  const token = process.env.OREILLY_MCP_TOKEN;
  if (!token) {
    return { results: [], note: "OREILLY_MCP_TOKEN is not set, so O'Reilly search is off." };
  }

  const client = new Client({ name: "personal-bookshelf", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(OREILLY_MCP_URL), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    await client.connect(transport);
    const result = await client.callTool({
      name: "search_oreilly_content",
      arguments: { query, n_items: opts.n_items ?? 6, ...(opts.content_types ? { content_types: opts.content_types } : {}) },
    });
    const text = (result.content as { type: string; text?: string }[]).find((c) => c.type === "text")?.text ?? "{}";
    const parsed = JSON.parse(text) as { search_results?: Record<string, OreillyResult> };
    return { results: Object.values(parsed.search_results ?? {}) };
  } catch (err) {
    return { results: [], note: `O'Reilly search failed (${(err as Error).message}).` };
  } finally {
    await client.close().catch(() => {});
  }
}
