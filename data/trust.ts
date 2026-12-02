// Extensions are code from a bundle, so the server imports one only when the reader has trusted that
// exact file. trust.json (gitignored) maps each trusted file, relative to books/, to the sha256 of its
// bytes; editing or replacing the file revokes it. `npm run trust -- <isbn>` adds a bundle's files.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BUNDLES_DIR, extensionFiles, type Extension } from "./bundle.js";

export const TRUST_FILE = process.env.TRUST_FILE ?? path.resolve(import.meta.dirname, "../trust.json");

export interface TrustList { extensions: Record<string, string> }

export function readTrust(): TrustList {
  try { return JSON.parse(fs.readFileSync(TRUST_FILE, "utf-8")) as TrustList; } catch { return { extensions: {} }; }
}

export function writeTrust(t: TrustList) {
  fs.writeFileSync(TRUST_FILE, JSON.stringify(t, null, 2) + "\n");
}

export function fileKey(file: string): string {
  return path.relative(BUNDLES_DIR, file).split(path.sep).join("/");
}

export function fileHash(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

export interface LoadedExtensions { extensions: Extension[]; untrusted: string[] }

// Where each loaded extension came from, by tool name: its book and its file within the bundle.
export const extensionOrigin = new Map<string, { isbn: string; file: string }>();

export async function loadExtensions(isbn: string): Promise<LoadedExtensions> {
  const trust = readTrust();
  const out: LoadedExtensions = { extensions: [], untrusted: [] };
  for (const file of extensionFiles(isbn)) {
    const key = fileKey(file);
    if (trust.extensions[key] !== fileHash(file)) { out.untrusted.push(key); continue; }
    const mod = (await import(pathToFileURL(file).href)) as { default: Extension };
    out.extensions.push(mod.default);
    extensionOrigin.set(mod.default.name, { isbn, file: key.slice(isbn.length + 1) });
  }
  return out;
}
