// quorum_check: the Dynamo-style quorum condition from DDIA 2e ch. 6, Leaderless Replication, as a
// tool. The wording is ours; no book prose is reproduced.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const CONDITION = "book:9781098119065/ch06.html#sec_replication_quorum_condition";
const LIMITS = "book:9781098119065/ch06.html#sec_replication_quorum_limitations";

// Ways a satisfied quorum can still return stale data, from the "limitations" heading.
const CAVEATS = [
  "A node holding the new value fails and is restored from a replica with the old value, so fewer than w replicas hold the new value.",
  "During rebalancing, nodes disagree about which n nodes hold a key, so read and write sets may not overlap.",
  "A read concurrent with a write may or may not see the new value; a later read can see the old value again.",
  "A write that succeeded on fewer than w replicas is reported as failed but not rolled back, so later reads may or may not return it.",
  "With last-write-wins on real-time clocks, a write can be dropped by a node whose clock runs ahead.",
  "Two concurrent writes can be applied in different orders on different replicas, leaving a conflict to resolve.",
];

const input = z.object({
  n: z.number().int().min(1).max(99),
  w: z.number().int().min(1),
  r: z.number().int().min(1),
  down: z.number().int().min(0).optional(),
});

export default {
  name: "quorum_check",
  title: "Quorum check",
  description: "Evaluate a Dynamo-style quorum configuration (n replicas, w write quorum, r read quorum, optionally how many nodes are down): whether w + r > n holds, how many failures reads and writes tolerate, and the cases where a satisfied quorum still returns stale data. Cites DDIA 2e ch. 6.",
  inputSchema: input,
  sources: [
    { locator: CONDITION, covers: "ch. 6 › Leaderless Replication › Using quorums for reading and writing" },
    { locator: LIMITS, covers: "ch. 6 › Leaderless Replication › Understanding the limitations of quorum consistency" },
  ],
  run({ n, w, r, down = 0 }) {
    const sources = [CONDITION, LIMITS];
    const problems: string[] = [];
    if (w > n) problems.push(`w = ${w} exceeds n = ${n}`);
    if (r > n) problems.push(`r = ${r} exceeds n = ${n}`);
    if (down > n) problems.push(`down = ${down} exceeds n = ${n}`);
    if (problems.length) return { text: `Invalid parameters: ${problems.join("; ")}.`, data: { valid: false, problems }, sources, isError: true };

    const holds = w + r > n;
    const overlap = Math.max(0, w + r - n);
    const writeTolerance = n - w;
    const readTolerance = n - r;
    const majority = w > n / 2 && r > n / 2;
    const s = (k: number) => (k === 1 ? "" : "s");
    const lines: string[] = [];

    lines.push(`n = ${n}, w = ${w}, r = ${r}: w + r = ${w + r} ${holds ? ">" : "≤"} n, so the quorum condition ${holds ? "holds" : "does not hold"}.`);
    if (holds) {
      lines.push(`Every read set overlaps every write set on at least ${overlap} replica${s(overlap)}, so a read is expected to include the latest successful write.`);
    } else {
      lines.push(`A read set can miss every replica that took the write (guaranteed overlap: 0), so stale reads are expected, not just possible. In exchange: lower latency and higher availability. The database becomes unavailable only when fewer than w or r replicas are reachable.`);
    }
    lines.push(`Writes proceed with up to ${writeTolerance} unavailable node${s(writeTolerance)}; reads with up to ${readTolerance}.${majority ? ` Both are majorities, tolerating ${Math.floor(n / 2)} failure${s(Math.floor(n / 2))} either way.` : ""}`);
    if (w === n) lines.push("w = n: a single unavailable node blocks all writes.");
    if (r === n) lines.push("r = n: a single unavailable node blocks all reads.");

    let writesOk: boolean | undefined, readsOk: boolean | undefined;
    if (down > 0) {
      writesOk = n - down >= w;
      readsOk = n - down >= r;
      lines.push(`With ${down} node${s(down)} down (${n - down} reachable): writes ${writesOk ? "succeed" : "fail"} (need ${w}), reads ${readsOk ? "succeed" : "fail"} (need ${r}).`);
    }
    if (holds) {
      lines.push("Even so, w + r > n is not a guarantee of reading the latest value. Cases the book lists:");
      for (const c of CAVEATS) lines.push(`- ${c}`);
    }

    return {
      text: lines.join("\n"),
      data: { valid: true, n, w, r, down, holds, overlap, writeTolerance, readTolerance, majority, writesOk, readsOk, caveats: holds ? CAVEATS : [] },
      sources,
    };
  },
} satisfies Extension<typeof input>;
