// wrap_approach: how to wrap an existing API as an MCP server, from MCP Engineering Handbook (Peder
// Holdgaard Pedersen, 2026) ch. 5, section 5.1. The book weighs three approaches and names two
// hybrids but gives no ordered algorithm; the order of the checks here is ours. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const CHOOSE = "book:9781806025831/ch05#h2_127";
const DISCLOSURE = "book:9781806025831/ch05#h2_111";
const AS_IS = "book:9781806025831/ch05#h2_118";
const LOGICAL = "book:9781806025831/ch05#h2_119";

const YES_NO = ["no", "yes"] as const;
const yesNo = z.enum(YES_NO);
const input = z.object({
  apiSize: z.enum(["small", "medium", "large"]),
  complexPayloads: yesNo,
  changesOften: yesNo,
  workflowsKnown: yesNo,
  perEndpointControl: yesNo,
  prototype: yesNo,
  openEnded: yesNo,
  metadataAutomated: yesNo,
});

const CAVEATS: Record<string, string[]> = {
  "progressive disclosure": [
    "The model has to find endpoints through the discovery tools, so poor endpoint names cost extra calls or missed endpoints.",
    "Keep the short and the full endpoint metadata generated from OpenAPI, docs or code, not maintained by hand.",
    "The execute tool can reach any operation, including ones a later API release adds: check each call against a server-side allowlist and the caller's permissions, and audit the operation that actually ran.",
  ],
  "as-is": [
    "Every schema sits in context on every turn, and accuracy falls as the tool count grows.",
    "The tool list changes whenever endpoints do. Web framework types can map badly onto tool schemas.",
    "Look at existing generators, or a separate MCP service that calls the REST API, before annotating controllers.",
  ],
  "logical operations": [
    "Only the workflows you designed are covered; the model cannot compose ones nobody anticipated.",
    "Many workflows mean many tools, which only works if hosts filter tools well.",
    "Combined operations blur reads and writes: state side effects in the description and the result, and consider a preview-before-execute step for risky ones.",
  ],
};

export default {
  name: "wrap_approach",
  title: "API wrapping approach",
  description: "Choose how to wrap an existing API as an MCP server (progressive disclosure, one tool per endpoint, or logical operations, or a hybrid) from the API's size, payloads, rate of change, known workflows and control needs, with the trade-offs of the choice. Cites MCP Engineering Handbook ch. 5.",
  inputSchema: input,
  sources: [
    { locator: CHOOSE, covers: "ch. 5 › 5.1 Wrapping existing APIs › 5.1.5 Choosing an approach" },
    { locator: DISCLOSURE, covers: "ch. 5 › 5.1 Wrapping existing APIs › 5.1.2 The progressive disclosure pattern" },
    { locator: AS_IS, covers: "ch. 5 › 5.1 Wrapping existing APIs › 5.1.3 As-is: One tool per endpoint" },
    { locator: LOGICAL, covers: "ch. 5 › 5.1 Wrapping existing APIs › 5.1.4 Logical operations" },
  ],
  run(a) {
    const yes = (k: keyof typeof a) => a[k] === "yes";
    const why: string[] = [];
    const warn: string[] = [];
    const disclosure = a.apiSize === "large" || yes("complexPayloads") || yes("changesOften");
    if (a.apiSize === "large") why.push("A large API: a fixed handful of discovery tools keeps the tool list short and stable.");
    if (yes("complexPayloads")) why.push("Deeply nested request bodies: models tend to do better writing a JSON body than filling a deep tool schema.");
    if (yes("changesOften")) why.push("The API changes often: endpoints become data behind an unchanging tool surface.");
    const logical = yes("workflowsKnown");
    if (logical) why.push("The workflows are known: tools shaped around intents collapse several API calls into one.");
    let pick: string;
    let sources = [CHOOSE];
    if (disclosure && logical) {
      pick = "hybrid: progressive disclosure for the broad API, plus logical operations for the most used workflows";
      sources = [CHOOSE, DISCLOSURE, LOGICAL];
    } else if (disclosure) {
      pick = "progressive disclosure";
      sources = [CHOOSE, DISCLOSURE];
    } else if (logical) {
      pick = "logical operations";
      sources = [CHOOSE, LOGICAL];
      if (yes("openEnded")) { pick = "logical operations, with progressive disclosure underneath"; why.push("The model must also combine operations you did not plan for, which logical operations alone cannot offer."); sources.push(DISCLOSURE); }
    } else if (yes("perEndpointControl") || yes("prototype")) {
      pick = "as-is (one tool per endpoint)";
      sources = [CHOOSE, AS_IS];
      if (yes("perEndpointControl")) why.push("Authorization or audit rules need each endpoint tied to its own tool.");
      if (yes("prototype")) why.push("A quick first version: start one-to-one and move toward logical operations once you see how models use the tools.");
    } else {
      pick = "undecided: compare progressive disclosure and logical operations with evaluations against the real API and your target models";
      sources = [CHOOSE, DISCLOSURE, LOGICAL];
    }
    if (pick.startsWith("as-is") && a.apiSize !== "small") warn.push("One tool per endpoint on anything but a small API costs tokens and accuracy; the book treats it as a deliberate exception, not a default.");
    if (pick.includes("progressive") && !yes("metadataAutomated")) warn.push("Endpoint metadata is not generated automatically, so it will drift from the API.");
    if (pick.includes("as-is") && yes("perEndpointControl") && disclosure) warn.push("Per-endpoint control conflicts with a large or fast-changing API; weigh the allowlist on an execute tool as an alternative.");

    const key = pick.startsWith("as-is") ? "as-is" : pick.startsWith("progressive") ? "progressive disclosure" : pick.startsWith("logical") ? "logical operations" : "";
    const caveats = key ? CAVEATS[key] : pick.startsWith("hybrid") ? [...CAVEATS["progressive disclosure"].slice(2), ...CAVEATS["logical operations"].slice(2)] : [];
    const lines = [`Approach: ${pick}.`, ...why.map((w) => `- ${w}`)];
    if (warn.length) lines.push("Watch out:", ...warn.map((w) => `- ${w}`));
    if (caveats.length) lines.push("Trade-offs:", ...caveats.map((c) => `- ${c}`));
    lines.push("Treat the choice as revisable: run evaluations with the real API and the models you target.");
    return { text: lines.join("\n"), data: { pick, reasons: why, warnings: warn, tradeoffs: caveats }, sources };
  },
} satisfies Extension<typeof input>;
