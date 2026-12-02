// Adds a bundle's extension files to your trust list, or shows their status.
//
//   npm run trust -- <isbn> [--list]
//
// Read the files before trusting them: the server runs trusted extensions as code in its process.

import { readBookJson, extensionFiles } from "./data/bundle.js";
import { fileHash, fileKey, readTrust, TRUST_FILE, writeTrust } from "./data/trust.js";

const [isbn, flag] = process.argv.slice(2);
if (!isbn) { console.error("usage: npm run trust -- <isbn> [--list]"); process.exit(1); }
const bj = readBookJson(isbn);
const files = extensionFiles(isbn);
if (!files.length) { console.log(`${isbn}: no extensions`); process.exit(0); }

const trust = readTrust();
console.log(`${bj?.metadata.title ?? isbn}: origin ${bj?.origin ?? "unknown"}, ${bj?.authored_by ? `authored by ${bj.authored_by} (unsigned)` : "no author claim"}`);
for (const f of files) {
  const key = fileKey(f);
  const hash = fileHash(f);
  const state = trust.extensions[key] === hash ? "trusted" : trust.extensions[key] ? "changed since trusted" : "not trusted";
  console.log(`  ${key}  sha256:${hash.slice(0, 16)}  ${state}`);
  if (flag !== "--list") trust.extensions[key] = hash;
}
if (flag !== "--list") {
  writeTrust(trust);
  console.log(`Trusted ${files.length} file(s) in ${TRUST_FILE}. Restart the server to load them.`);
}
