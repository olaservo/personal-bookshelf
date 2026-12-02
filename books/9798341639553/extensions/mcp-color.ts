// mcp_color: the MCP Colors framework from AI Agents with MCP (Kyle Stratis, 2026) ch. 7, Keeping
// Your Server Secure, as a tool that labels one tool red, blue or both. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const COLORS_L = "book:9798341639553/ch07.html#id89";

const YES_NO = ["no", "yes"] as const;
const yes = (v: (typeof YES_NO)[number] | undefined) => v === "yes";

const yesNo = z.enum(YES_NO);
const input = z.object({ untrustedContent: yesNo, criticalAction: yesNo, serverHasRed: yesNo.optional(), serverHasBlue: yesNo.optional() });

export default {
  name: "mcp_color",
  title: "MCP Colors label",
  description: "Label a single tool under the MCP Colors framework: red if it handles untrusted content, blue if it takes a critical action, and warn when adding it would mix red and blue in one server. Cites AI Agents with MCP ch. 7.",
  inputSchema: input,
  sources: [{ locator: COLORS_L, covers: "ch. 7 › Keeping Your Server Secure › MCP Colors" }],
  run({ untrustedContent, criticalAction, serverHasRed, serverHasBlue }) {
    const red = yes(untrustedContent);
    const blue = yes(criticalAction);
    const label = red && blue ? "red and blue" : red ? "red" : blue ? "blue" : "neither";
    const lines: string[] = [`Label: ${label}.`];

    if (red) lines.push("- Red: the tool handles untrusted content, so anything it returns may carry instructions.");
    if (blue) lines.push("- Blue: the tool takes a critical action (sends, deletes, pays, publishes), so it is what an injected instruction would aim at.");
    if (!red && !blue) lines.push("- Neither: the framework has nothing to flag for this tool on its own. All data is still treated as private by default.");
    if (red && blue) lines.push("A single tool that is both is the mix the framework exists to prevent. Split it: one tool that reads, another that acts, and keep them in different servers.");

    const mixes = (red && yes(serverHasBlue)) || (blue && yes(serverHasRed));
    if (mixes) lines.push(`Warning: adding a ${label} tool to a server that already has a ${red ? "blue" : "red"} one mixes the two colours. The goal is not to mix red and blue in one server or agent at all.`);
    else if (red || blue) lines.push("No mix with the rest of the server as described. Next step from the chapter: ask why the tool carries this label and whether the capability can be removed.");

    return { text: lines.join("\n"), data: { red, blue, label, mixes }, sources: [COLORS_L] };
  },
} satisfies Extension<typeof input>;
