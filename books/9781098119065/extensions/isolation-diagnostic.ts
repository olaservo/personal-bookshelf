// isolation_diagnostic: DDIA 2e ch. 8, Weak Isolation Levels and Serializability, as a lookup from an
// observed anomaly to the isolation level and mechanisms that prevent it. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const ANOMALIES = ["dirty-read", "dirty-write", "read-skew", "lost-update", "write-skew", "phantom"] as const;
type Anomaly = (typeof ANOMALIES)[number];

// Symptom descriptions, for the tool description and form labels.
const SYMPTOMS: Record<Anomaly, string> = {
  "dirty-read": "a transaction saw data another transaction wrote but had not yet committed",
  "dirty-write": "a transaction overwrote a value another transaction had written but not yet committed",
  "read-skew": "one transaction read related rows and saw a state that never existed at any single moment (nonrepeatable read)",
  "lost-update": "two concurrent read-modify-write cycles on the same row; one change vanished",
  "write-skew": "two transactions each checked a condition, both wrote different rows, and an invariant broke (double booking, nobody on call)",
  "phantom": "a transaction's search-based check was invalidated by a row another transaction inserted or changed",
};

const L = {
  noDirtyReads: "book:9781098119065/ch08.html#id187",
  readCommittedImpl: "book:9781098119065/ch08.html#sec_transactions_read_committed_impl",
  noDirtyWrites: "book:9781098119065/ch08.html#sec_transactions_dirty_write",
  snapshot: "book:9781098119065/ch08.html#sec_transactions_snapshot_isolation",
  naming: "book:9781098119065/ch08.html#id193",
  lostUpdate: "book:9781098119065/ch08.html#sec_transactions_lost_update",
  detectLostUpdates: "book:9781098119065/ch08.html#id414",
  replicationConflicts: "book:9781098119065/ch08.html#id198",
  writeSkew: "book:9781098119065/ch08.html#id200",
  ssi: "book:9781098119065/ch08.html#sec_transactions_ssi",
  phantoms: "book:9781098119065/ch08.html#sec_transactions_phantom",
  materializing: "book:9781098119065/ch08.html#sec_transactions_materializing_conflicts",
  indexRange: "book:9781098119065/ch08.html#sec_transactions_2pl_range",
};

interface Diagnosis {
  name: string;
  minimumLevel: string;
  prevents: string[];
  doesNotHelp: string[];
  sources: string[];
}

const DIAGNOSES: Record<Anomaly, Diagnosis> = {
  "dirty-read": {
    name: "Dirty read",
    minimumLevel: "Read committed",
    prevents: [
      "Read committed or any stronger level.",
      "Usual implementation: keep the old committed value alongside the uncommitted one and serve the old value to readers until commit.",
      "Some databases use short read locks instead (IBM Db2, SQL Server with read_committed_snapshot=off).",
    ],
    doesNotHelp: ["Read uncommitted, which blocks dirty writes but not dirty reads."],
    sources: [L.noDirtyReads, L.readCommittedImpl],
  },
  "dirty-write": {
    name: "Dirty write",
    minimumLevel: "Read committed (nearly every implementation prevents this)",
    prevents: ["Row-level write locks held until commit or abort; the second writer waits."],
    doesNotHelp: ["Preventing dirty writes does not prevent lost updates: a second write that lands after the first transaction commits is not dirty, just wrong."],
    sources: [L.noDirtyWrites, L.readCommittedImpl],
  },
  "read-skew": {
    name: "Read skew (nonrepeatable read)",
    minimumLevel: "Snapshot isolation",
    prevents: [
      "Snapshot isolation: each transaction reads from a consistent snapshot as of its start, implemented with MVCC.",
      "Naming varies: PostgreSQL calls this level \"repeatable read\", Oracle calls it \"serializable\".",
    ],
    doesNotHelp: ["Read committed considers read skew acceptable: each value was committed when read."],
    sources: [L.snapshot, L.naming],
  },
  "lost-update": {
    name: "Lost update",
    minimumLevel: "Snapshot isolation with lost-update detection, otherwise a manual safeguard; serializable prevents it outright",
    prevents: [
      "Atomic write operations (UPDATE ... SET x = x + 1, atomic document ops) instead of read-modify-write in the application.",
      "Explicit locking of the rows to be updated (SELECT ... FOR UPDATE).",
      "Automatic detection: PostgreSQL repeatable read, Oracle serializable, and SQL Server snapshot isolation abort the losing transaction. MySQL/InnoDB repeatable read does not.",
      "Compare-and-set where there are no transactions: update only if the value is unchanged since the read.",
      "Serializable isolation.",
    ],
    doesNotHelp: [
      "Snapshot isolation by itself: whether lost updates are caught depends on the implementation (Table 8-1: \"depends\").",
      "In replicated databases, last-write-wins conflict resolution loses updates; commutative merges (CRDTs) avoid it.",
    ],
    sources: [L.lostUpdate, L.detectLostUpdates, L.replicationConflicts],
  },
  "write-skew": {
    name: "Write skew",
    minimumLevel: "Serializable",
    prevents: [
      "Serializable isolation: actual serial execution, two-phase locking, or serializable snapshot isolation (SSI).",
      "Without serializable: explicitly lock the rows the decision depends on (SELECT ... FOR UPDATE), so the second transaction blocks until the first commits.",
      "Database constraints work only if the invariant spans a single object (uniqueness, foreign keys); multi-object invariants are mostly unsupported.",
    ],
    doesNotHelp: [
      "Snapshot isolation: both transactions read the same snapshot, both pass the check, both commit.",
      "Automatic lost-update detection: write skew is not detected by PostgreSQL repeatable read, MySQL/InnoDB repeatable read, Oracle serializable, or SQL Server snapshot isolation.",
      "Atomic single-object operations: the transactions update different objects.",
    ],
    sources: [L.writeSkew, L.ssi],
  },
  "phantom": {
    name: "Phantom",
    minimumLevel: "Snapshot isolation for read-only phantoms; serializable when the phantom feeds a write (write skew)",
    prevents: [
      "Snapshot isolation prevents straightforward phantom reads in read-only transactions.",
      "When the search result decides a write: serializable isolation, via predicate locks or index-range locks under 2PL, or SSI's detection of writes that affect prior reads.",
      "Last resort: materialize the conflict as rows (for example one row per bookable slot) so the transaction has something concrete to lock.",
    ],
    doesNotHelp: [
      "SELECT ... FOR UPDATE on the search, when the search returns no rows: there is nothing to lock, and the conflicting insert goes through.",
      "Snapshot isolation alone, once the phantom leads to a write.",
    ],
    sources: [L.phantoms, L.materializing, L.indexRange],
  },
};

const input = z.object({ anomaly: z.enum(ANOMALIES) });

export default {
  name: "isolation_diagnostic",
  title: "Isolation diagnostic",
  description: `Given a transaction anomaly observed in production, return its name, the minimum isolation level that prevents it, the mechanisms that work, and the ones that do not. Anomalies: ${ANOMALIES.map((a) => `${a} (${SYMPTOMS[a]})`).join("; ")}. Cites DDIA 2e ch. 8.`,
  inputSchema: input,
  sources: [
    { locator: L.noDirtyReads, covers: "ch. 8 › Weak Isolation Levels › No dirty reads" },
    { locator: L.readCommittedImpl, covers: "ch. 8 › Weak Isolation Levels › Implementing read-committed" },
    { locator: L.noDirtyWrites, covers: "ch. 8 › Weak Isolation Levels › No dirty writes" },
    { locator: L.snapshot, covers: "ch. 8 › Weak Isolation Levels › Snapshot Isolation and Repeatable Read" },
    { locator: L.naming, covers: "ch. 8 › Weak Isolation Levels › Snapshot isolation, repeatable read, and naming confusion" },
    { locator: L.lostUpdate, covers: "ch. 8 › Weak Isolation Levels › Preventing Lost Updates" },
    { locator: L.detectLostUpdates, covers: "ch. 8 › Weak Isolation Levels › Automatically detecting lost updates" },
    { locator: L.replicationConflicts, covers: "ch. 8 › Weak Isolation Levels › Conflict resolution and replication" },
    { locator: L.writeSkew, covers: "ch. 8 › Weak Isolation Levels › Characterizing write skew" },
    { locator: L.ssi, covers: "ch. 8 › Serializability › Serializable Snapshot Isolation" },
    { locator: L.phantoms, covers: "ch. 8 › Weak Isolation Levels › Phantoms causing write skew" },
    { locator: L.materializing, covers: "ch. 8 › Weak Isolation Levels › Materializing conflicts" },
    { locator: L.indexRange, covers: "ch. 8 › Serializability › Index-range locks" },
  ],
  run({ anomaly }) {
    const d = DIAGNOSES[anomaly];
    const lines = [
      `Anomaly: ${d.name}.`,
      `Symptom: ${SYMPTOMS[anomaly]}.`,
      `Minimum isolation level: ${d.minimumLevel}.`,
      "Prevented by:",
      ...d.prevents.map((p) => `- ${p}`),
      "Does not help:",
      ...d.doesNotHelp.map((p) => `- ${p}`),
    ];
    return { text: lines.join("\n"), data: { anomaly, name: d.name, minimumLevel: d.minimumLevel, prevents: d.prevents, doesNotHelp: d.doesNotHelp }, sources: d.sources };
  },
} satisfies Extension<typeof input>;
