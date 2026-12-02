// freshness_pick: how a server keeps a resource fresh in clients' caches, from MCP Engineering
// Handbook (Peder Holdgaard Pedersen, 2026) ch. 3, section 3.4. The book layers three mechanisms
// (ttlMs, notifications, content digests) and gives a default mix, not a decision tree. The wording
// is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const CHOOSE = "book:9781806025831/ch03#h2_65";
const TEMPLATES = "book:9781806025831/ch03#h2_62";
const NOTIFY = "book:9781806025831/ch03#h2_63";
const CACHE = "book:9781806025831/ch03#h2_64";

const yesNo = z.enum(["no", "yes"]);
const input = z.object({
  parameterized: yesNo,
  changeRate: z.enum(["rarely", "occasionally", "constantly"]),
  immediate: yesNo,
  perCaller: z.enum(["no", "yes", "unsure"]),
  consistentSet: yesNo,
  interim: yesNo,
});

export default {
  name: "freshness_pick",
  title: "Resource freshness",
  description: "Choose how an MCP server keeps a resource fresh in client caches: template or static resources, cacheScope, an honest ttlMs, notifications over subscriptions/listen, and content digests, from how the resource is addressed, how often it changes, whether clients need changes at once, and whether it varies by caller. Cites MCP Engineering Handbook ch. 3.",
  inputSchema: input,
  sources: [
    { locator: CHOOSE, covers: "ch. 3 › 3.4 Dynamic resources › 3.4.4 Choosing a freshness strategy" },
    { locator: TEMPLATES, covers: "ch. 3 › 3.4 Dynamic resources › 3.4.1 Resource templates" },
    { locator: NOTIFY, covers: "ch. 3 › 3.4 Dynamic resources › 3.4.2 Subscriptions and notifications" },
    { locator: CACHE, covers: "ch. 3 › 3.4 Dynamic resources › 3.4.3 Caching with ttlMs and cacheScope" },
  ],
  run(a) {
    if (a.interim === "yes") {
      return {
        text: "Do not cache it. An interim or retry result in a multi round-trip exchange is a step in that exchange, not an answer, so it gets no freshness strategy at all.",
        data: { cache: false },
        sources: [CACHE],
      };
    }
    const plan: string[] = [];
    const sources = [CHOOSE, CACHE];
    plan.push(a.parameterized === "yes"
      ? "Shape: a resource template, listed with resources/templates/list and read with an ordinary URI. Thousands of near-identical static resources are a sign you wanted a template."
      : "Shape: static resources, if the values are few, stable and worth showing in a listing. One template with three possible values is a sign you wanted three resources.");
    if (a.parameterized === "yes") sources.push(TEMPLATES);
    const scope = a.perCaller === "no" ? "public" : "private";
    plan.push(scope === "private"
      ? "cacheScope: private. The result depends on who asks (or you are not sure), so it must never be shared across authorization contexts; every page of a paginated result uses the same scope."
      : "cacheScope: public. Nothing in the result depends on the caller.");
    plan.push(a.changeRate === "rarely"
      ? "ttlMs: generous, since the content changes about once per deploy."
      : a.changeRate === "constantly"
        ? "ttlMs: a few seconds, or 0 for content that is stale as soon as it is read."
        : "ttlMs: an honest estimate of how long the content can be assumed unchanged. The book gives no number for this middle case.");
    if (a.immediate === "yes") {
      plan.push("Notifications: declare subscribe (per-URI updates) and listChanged (catalog changes) and serve subscriptions/listen. Keep the TTL as the floor, because a notification can be missed.");
      sources.push(NOTIFY);
    }
    if (a.consistentSet === "yes") plan.push("Digests: expose a content hash so clients can skip re-fetching on a match and check that separately read pieces belong together. To guarantee a coherent set, publish a versioned manifest naming the files together.");
    const client = [
      "A notification invalidates the cached entry at once, whatever its TTL. It names only the URI, so the client re-reads.",
      "TTL expiry permits a re-fetch but does not require one, and ttlMs is not a polling schedule.",
      "Listen streams have no queue or replay: after a dropped stream, treat cached lists and resources as suspect.",
    ];
    const caveats = [
      "cacheScope instructs caches and protects nothing; the server still checks permissions on every operation.",
      "Server features must keep working if a notification never arrives.",
    ];
    const lines = ["Freshness plan:", ...plan.map((p) => `- ${p}`), "Clients should know:", ...client.map((c) => `- ${c}`), "Caveats:", ...caveats.map((c) => `- ${c}`)];
    return { text: lines.join("\n"), data: { scope, plan, client, caveats }, sources };
  },
} satisfies Extension<typeof input>;
