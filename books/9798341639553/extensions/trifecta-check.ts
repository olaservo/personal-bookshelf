// trifecta_check: the Lethal Trifecta from AI Agents with MCP (Kyle Stratis, 2026) ch. 7, Keeping
// Your Server Secure, as a tool, with the chapter's layer 1, 2 and 3 mitigations. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const TRIFECTA_L = "book:9798341639553/ch07.html#id88";
const LAYERS_L = "book:9798341639553/ch07.html#architectural-approaches-to-security";

const YES_NO = ["no", "yes"] as const;
const yes = (v: (typeof YES_NO)[number]) => v === "yes";

const TRIFECTA = {
  privateData: "access to private data",
  untrustedContent: "exposure to untrusted content",
  thirdParties: "communication with third parties",
} as const;
type Capability = keyof typeof TRIFECTA;

// What each capability contributes to an attack, and how the chapter's layers take it away.
const ROLE: Record<Capability, string> = {
  privateData: "gives the attacker something worth taking",
  untrustedContent: "is the attack vector: a hidden prompt in a page, file or PR is read into context and obeyed",
  thirdParties: "is the exit: the agent can send what it read somewhere the attacker can see",
};

const MITIGATIONS: Record<Capability, string[]> = {
  privateData: [
    "Layer 2: scope credentials to the job. Short-lived, fine-grained OAuth scopes (one repository, one mailbox) instead of broad personal access tokens; revoke instantly when needed.",
    "Layer 2: a gateway with middleware that rejects a request reaching beyond the resource the user came in through, as Docker's MCP Gateway did for the GitHub attack.",
  ],
  untrustedContent: [
    "Layer 1: sandbox the server, with guardrails on the container's network access, resources and filesystem, so obeyed instructions have less reach.",
    "Layer 3: log and monitor what the agent reads and does, so an injected instruction is caught in the trail.",
  ],
  thirdParties: [
    "Layer 1: restrict outbound network access from the sandbox to the destinations the tool needs.",
    "Layer 2: keep human-in-the-loop consent on tools that write, send or publish.",
    "Layer 3: monitor OAuth and outbound events for activity that does not match the user's request.",
  ],
};

const yesNo = z.enum(YES_NO);
const input = z.object({ privateData: yesNo, untrustedContent: yesNo, thirdParties: yesNo });

export default {
  name: "trifecta_check",
  title: "Lethal Trifecta check",
  description: "Given whether a tool, workflow or server reads private data, ingests untrusted content, and communicates with third parties, say whether the Lethal Trifecta is complete, which capability to remove, and the layer 1/2/3 mitigations the book pairs with each. Cites AI Agents with MCP ch. 7.",
  inputSchema: input,
  sources: [
    { locator: TRIFECTA_L, covers: "ch. 7 › Keeping Your Server Secure › The Lethal Trifecta" },
    { locator: LAYERS_L, covers: "ch. 7 › Keeping Your Server Secure › Architectural Approaches to Security" },
  ],
  run(args) {
    const answers: Record<Capability, boolean> = { privateData: yes(args.privateData), untrustedContent: yes(args.untrustedContent), thirdParties: yes(args.thirdParties) };
    const present = (Object.keys(TRIFECTA) as Capability[]).filter((k) => answers[k]);
    const missing = (Object.keys(TRIFECTA) as Capability[]).filter((k) => !answers[k]);
    const complete = present.length === 3;
    const lines: string[] = [];

    if (complete) {
      lines.push("Trifecta complete: all three capabilities are present, so a prompt injection can read private data and send it out.");
    } else if (present.length === 2) {
      lines.push(`Not a trifecta: ${present.map((k) => TRIFECTA[k]).join(" and ")} are present; ${TRIFECTA[missing[0]]} is not. Adding it would complete the trifecta, so treat that capability as the line not to cross.`);
    } else if (present.length === 1) {
      lines.push(`Not a trifecta: only ${TRIFECTA[present[0]]}. Safe on its own by this framework; the other two are what to watch for as the server grows.`);
    } else {
      lines.push("None of the three capabilities: nothing for this framework to flag.");
    }
    for (const k of present) lines.push(`- ${TRIFECTA[k]} ${ROLE[k]}.`);

    if (complete) {
      lines.push("Break it by removing one capability. The chapter's worked example (the 2025 GitHub MCP server attack) removed access to private data, and did it per request, not by deleting tools:");
      for (const k of present) {
        lines.push(`To remove ${TRIFECTA[k]}:`);
        for (const m of MITIGATIONS[k]) lines.push(`- ${m}`);
      }
      lines.push("The same check applies to tools that are expected to work together and to higher-level workflows, not just to the server as a whole.");
    } else if (present.length === 2) {
      lines.push(`If ${TRIFECTA[missing[0]]} cannot be avoided later, the mitigations for it are:`);
      for (const m of MITIGATIONS[missing[0]]) lines.push(`- ${m}`);
    }

    return {
      text: lines.join("\n"),
      data: { complete, present, missing, mitigations: complete ? MITIGATIONS : {} },
      sources: [TRIFECTA_L, LAYERS_L],
    };
  },
} satisfies Extension<typeof input>;
