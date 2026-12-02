// transport_pick: the transport decision table (Table 8-3) from AI Agents with MCP (Kyle Stratis,
// 2026) ch. 8, as a tool, with each transport's security checklist. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const TABLE_L = "book:9798341639553/ch08.html#id140";
const SECURITY_L = "book:9798341639553/ch08.html#id113";

const YES_NO = ["no", "yes"] as const;
const yes = (v: (typeof YES_NO)[number]) => v === "yes";

const SECURITY: Record<"stdio" | "Streamable HTTP", string[]> = {
  stdio: [
    "The server runs with the client's privileges the moment it starts: install only from trusted sources and pin versions.",
    "Run it with least privilege, sandboxed or containerized where possible.",
    "Pass secrets explicitly; do not hand the subprocess the full environment, where API keys tend to live.",
  ],
  "Streamable HTTP": [
    "TLS in production; anything in between can read or alter plain-text traffic.",
    "Authenticate every request; there is no session for trust to ride on.",
    "A server that still accepts legacy sessions must generate unpredictable session IDs.",
    "A local HTTP server is still a network server: bind to 127.0.0.1, not 0.0.0.0, and validate Origin headers against DNS rebinding.",
  ],
};

const yesNo = z.enum(YES_NO);
const input = z.object({ remote: yesNo, auth: yesNo, scale: yesNo, lowLatency: yesNo, production: yesNo });

export default {
  name: "transport_pick",
  title: "Transport picker",
  description: "Pick stdio or Streamable HTTP for an MCP server from the book's decision table (runs remotely, needs auth, needs horizontal scale, sub-millisecond latency, production), with the rows that decided it and the transport's security checklist. Cites AI Agents with MCP ch. 8.",
  inputSchema: input,
  sources: [
    { locator: TABLE_L, covers: "ch. 8 › Transports: Built-in and Custom › The Right Transport for Your Use Case" },
    { locator: SECURITY_L, covers: "ch. 8 › Transports: Built-in and Custom › Transport-Level Security Considerations" },
  ],
  run({ remote, auth, scale, lowLatency, production }) {
    const reasons: string[] = [];
    if (yes(production)) reasons.push("Production deployment: Streamable HTTP is the only standard option (a custom transport is the alternative).");
    if (yes(remote)) reasons.push("Runs remotely or needs network exposure: stdio cannot; Streamable HTTP can.");
    if (yes(auth)) reasons.push("Needs authentication: stdio has none, trust comes from the local process boundary; Streamable HTTP takes OAuth 2.1 or API keys.");
    if (yes(scale)) reasons.push("Horizontal scaling: stdio is one server process per client; stateless Streamable HTTP requests sit behind a load balancer.");
    const http = reasons.length > 0;
    const pick = http ? "Streamable HTTP" : "stdio";
    const lines: string[] = [`Pick: ${pick}.`];

    if (http) {
      lines.push("Rows of Table 8-3 that decided it:");
      for (const r of reasons) lines.push(`- ${r}`);
      if (yes(lowLatency)) lines.push("Sub-millisecond latency was asked for, and stdio's local pipes are the lowest-latency option, but the rows above rule stdio out. Latency will be network dependent.");
    } else {
      lines.push("Nothing in Table 8-3 requires the network: the server runs local to the client, needs no auth or scaling, and is not a production deployment. stdio is the row for development, personal projects and local tooling.");
      if (yes(lowLatency)) lines.push("- Sub-millisecond latency: stdio's local pipes are the lowest-latency choice.");
      lines.push("Client developers may still want both transports if the host supports user-installed servers.");
    }
    lines.push(`Security checklist for ${pick}:`);
    for (const s of SECURITY[pick]) lines.push(`- ${s}`);

    return { text: lines.join("\n"), data: { pick, reasons, checklist: SECURITY[pick] }, sources: [TABLE_L, SECURITY_L] };
  },
} satisfies Extension<typeof input>;
