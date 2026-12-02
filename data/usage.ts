// The usage record: one JSON line per delivery of book text or of a bundle artifact, appended to
// memory/learning/<isbn>/usage.jsonl. Events follow OpenAttribution's stages, so the file can be
// reshaped into that format without changing what is collected. It stays local unless the reader
// exports it.
//
//   retrieved  text or an artifact was fetched (a book:// or skill:// read, a summary sent to the model)
//   grounded   book text was placed in the model's context on the reader's action (a passage sent to chat)
//   cited      a tool result named its sources by locator
//   displayed  the reader showed a unit
//   engaged    the reader acted on an artifact (answered a quiz)

import fs from "node:fs";
import path from "node:path";
import { readBookJson } from "./bundle.js";
import { MEMORY_ROOT } from "./memory.js";

export type UsageEvent = "retrieved" | "grounded" | "cited" | "displayed" | "engaged";

export interface Usage {
  event: UsageEvent;
  locator: string;
  unit?: string; // the unit containing `locator`, when it is a heading
  via: "epub" | "pdf" | "bundle" | "repo"; // book text from the source file, a derivation from the bundle, or the companion code repo
  artifact?: string; // bundle file for via: "bundle", file in the repo for via: "repo"
  consumer: "reader" | "model" | "resource";
}

// Unit text hashes from each bundle's book.json, so a line names the edition of what was delivered.
const unitHashes = new Map<string, Map<string, string>>();

function unitHash(isbn: string, locator: string): string | undefined {
  let m = unitHashes.get(isbn);
  if (!m) {
    m = new Map();
    for (const ch of readBookJson(isbn)?.chapters ?? []) for (const u of ch.units) m.set(u.locator, u.hash);
    unitHashes.set(isbn, m);
  }
  return m.get(locator);
}

export function logUsage(isbn: string, u: Usage): void {
  const line = { at: new Date().toISOString(), ...u, unit_hash: unitHash(isbn, u.unit ?? u.locator) };
  try {
    const dir = path.join(MEMORY_ROOT, "learning", isbn);
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, "usage.jsonl"), JSON.stringify(line) + "\n");
  } catch (err) {
    console.error(`[bookshelf] usage log: ${(err as Error).message}`);
  }
}
