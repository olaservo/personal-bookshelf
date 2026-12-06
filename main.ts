import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport, toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler, isInitializeRequest, isLegacyRequest, type McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import cors from "cors";
import type { Request as ExpressRequest } from "express";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { createServer } from "./server.js";

/**
 * Starts an MCP server over Streamable HTTP. Serves the 2026-07-28 revision per request. A 2025-era
 * client gets a session from its `initialize`, so the server keeps the capabilities it declared there.
 * Binds to the IPv4 and IPv6 loopback addresses by default, since anyone who can reach the endpoint
 * can read the books. Clients differ in which one "localhost" resolves to.
 *
 * @param createServer - Factory function that creates a new McpServer instance per request.
 */
export async function startStreamableHTTPServer(
  createServer: () => McpServer,
): Promise<void> {
  const port = parseInt(process.env.PORT ?? "3001", 10);
  const hosts = process.env.HOST ? [process.env.HOST] : ["127.0.0.1", "::1"];

  // The SDK checks the Host header only for loopback binds. A LAN address gets the same check.
  const lan = process.env.HOST && !["localhost", "127.0.0.1", "::1", "0.0.0.0", "::"].includes(process.env.HOST);
  const app = createMcpExpressApp({ host: process.env.HOST ?? "localhost", ...(lan ? { allowedHosts: [process.env.HOST!] } : {}) });
  app.use(cors());

  // With BOOKSHELF_TOKEN set, every request must carry it as a bearer token.
  const token = process.env.BOOKSHELF_TOKEN;
  if (token) {
    const digest = (s: string) => createHash("sha256").update(s).digest();
    const expected = digest(`Bearer ${token}`);
    app.use("/mcp", (req, res, next) => {
      if (req.method === "OPTIONS" || timingSafeEqual(digest(req.header("authorization") ?? ""), expected)) return next();
      res.status(401).set("WWW-Authenticate", "Bearer").json({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" }, id: null });
    });
  }

  const handler = createMcpHandler(createServer, {
    onerror: (error) => console.error("MCP error:", error),
  });
  const nodeHandler = toNodeHandler(handler);
  const sessions = new Map<string, NodeStreamableHTTPServerTransport>();
  // createMcpExpressApp has already parsed the JSON body, so pass it through.
  app.all("/mcp", async (req, res) => {
    const sessionId = req.header("mcp-session-id");
    if (sessionId) {
      const transport = sessions.get(sessionId);
      if (transport) return transport.handleRequest(req, res, req.body);
      return res.status(404).json({ jsonrpc: "2.0", error: { code: -32001, message: "Session not found" }, id: null });
    }
    if (req.method === "POST" && isInitializeRequest(req.body) && (await isLegacyRequest(webRequest(req), req.body))) {
      const transport: NodeStreamableHTTPServerTransport = new NodeStreamableHTTPServerTransport({
        sessionIdGenerator: randomUUID,
        onsessioninitialized: (id) => { sessions.set(id, transport); },
        onsessionclosed: (id) => { sessions.delete(id); },
      });
      transport.onclose = () => { if (transport.sessionId) sessions.delete(transport.sessionId); };
      await createServer().connect(transport);
      return transport.handleRequest(req, res, req.body);
    }
    return nodeHandler(req, res, req.body);
  });

  const httpServers = hosts.map((host) =>
    app.listen(port, host, (err) => {
      if (err) {
        console.error(`Failed to start server on ${host}:`, err);
        process.exit(1);
      }
      console.log(`MCP server listening on http://${host.includes(":") ? `[${host}]` : host}:${port}/mcp${token ? " (bearer token required)" : ""}`);
    }),
  );

  const shutdown = () => {
    console.log("\nShutting down...");
    handler.close().catch(() => {});
    for (const t of sessions.values()) t.close().catch(() => {});
    let open = httpServers.length;
    for (const s of httpServers) s.close(() => --open === 0 && process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// The method and headers of an Express request, for the SDK's era check. The body is passed separately.
function webRequest(req: ExpressRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(name, value);
  return new Request(`http://${req.headers.host ?? "localhost"}${req.originalUrl}`, { method: req.method, headers });
}

/**
 * Starts an MCP server over stdio. The opening message picks the protocol era.
 *
 * @param createServer - Factory function that creates a new McpServer instance.
 */
export async function startStdioServer(
  createServer: () => McpServer,
): Promise<void> {
  serveStdio(createServer, { onerror: (error) => console.error("MCP error:", error) });
}

async function main() {
  // OREILLY_MCP_TOKEN, BOOKSHELF_TOKEN, HOST and PORT can live in .env. Variables already set win.
  try { process.loadEnvFile(path.join(import.meta.dirname, ".env")); } catch { /* no .env */ }
  if (process.argv.includes("--stdio")) {
    await startStdioServer(createServer);
  } else {
    await startStreamableHTTPServer(createServer);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
