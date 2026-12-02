// The deriver: the only writer of a bundle's book.json and index.md. Runs on the reader's own EPUB or PDF.
//
//   npm run derive -- <book>                              ingest, then verify
//   npm run derive -- <book> ingest
//   npm run derive -- <book> summarize --from <INDEX.md>   migrate skillbook summaries
//   npm run derive -- <book> summarize --model <id>        write missing unit summaries with a model
//   npm run derive -- <book> verify [--author <name> [--note <text>]]   --author records hand edits
//   npm run derive -- <book> code --repo <owner/name> [--ref <ref>] [--permission <locator>]   pin the companion repo
//   npm run derive -- <book> sign                         bundle.c2pa over the bundle files (needs uv)
//   npm run derive -- <book> export-skill --out <dir>     copy the bundle's skills, with bundle.c2pa
//
// See ARCHITECTURE.md, "Deriver".

import Anthropic from "@anthropic-ai/sdk";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Block, Book } from "./data/books.js";
import { bundleDir, parseIndex, readBookJson, renderIndex, type BookJson, type CodeJson, type FileRecord, type IndexEntry, type Overlay, type Rights } from "./data/bundle.js";
import { loadSourceBook, readSourceMeta, readSourceRights, type SourceMeta } from "./data/source.js";
import { readFrontmatter } from "./data/skills.js";
import { catalog, type CatalogEntry } from "./data/library.js";

const VERSION = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "package.json"), "utf-8")).version as string;
const TOOL = { tool: "personal-bookshelf/derive", version: VERSION };
const VERBATIM_LIMIT = 12; // words; a policy, not a legal boundary

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const today = () => new Date().toISOString().slice(0, 10);

async function main() {
  const [file, ...rest] = process.argv.slice(2);
  if (!file || !fs.existsSync(file)) fail("usage: npm run derive -- <book.epub|book.pdf> [ingest] [summarize --from <INDEX.md>] [verify [--author <name>]]");
  const flag = (name: string) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  const steps = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--"));

  const meta = await readSourceMeta(file);
  const entry = catalog.find((c) => c.isbn === meta.isbn || c.opfIdentifier === meta.identifier);
  const isbn = entry?.isbn ?? meta.isbn;
  if (!isbn) fail(`${file}: no ISBN in the file and no catalog entry`);
  const { book } = await loadSourceBook({ file, isbn, title: entry?.title, authors: entry?.authors });
  console.log(`${book.title} (${isbn}), source ${meta.hash.slice(0, 12)}, ${book.chapters.length} units`);

  for (const step of steps.length ? steps : ["ingest", "verify"]) {
    if (step === "ingest") ingest(book, meta, entry, await readSourceRights(file, isbn), entry?.opfIdentifier ? meta.identifier : undefined);
    else if (step === "summarize" && flag("--model")) await summarizeWithModel(book, flag("--model")!);
    else if (step === "summarize") summarize(book, flag("--from") ?? fail("summarize needs --from <INDEX.md> or --model <id>"));
    else if (step === "verify") verify(book, flag("--author"), flag("--note"));
    else if (step === "code") await linkCode(book, flag("--repo") ?? fail("code needs --repo <owner/name>"), flag("--ref") ?? "HEAD", flag("--permission"));
    else if (step === "sign") signBundle(book, file);
    else if (step === "export-skill") exportSkills(book, flag("--out") ?? fail("export-skill needs --out <dir>"));
    else fail(`unknown step "${step}"`);
  }
}

/* ---------- code: the companion repo, pinned ---------- */

// Pins the repo at one commit and writes code.json (file paths and git blob hashes, no code) and
// overlays/code.json (a links callout at the start of each chapter that has code). Files are matched to
// chapters by a chNN or chapterNN folder or file name, and grouped in the callout by example: the folder
// under the chapter folder, or the file itself. The policy cites the book section that says what readers
// may do with the code ("Using Code Examples" in O'Reilly books, the example-code download section in
// Packt's), or --permission, and the repo's license when it has one.
const CODE_FILE = /\.(ipynb|py|ts|tsx|js|mjs|go|rs|java|kt|cs|sh)$|(^|\/)Dockerfile$/;

async function linkCode(book: Book, repo: string, ref: string, permissionLocator?: string) {
  const bj = readBookJson(book.id) ?? fail("code: run ingest first");
  const gh = async (p: string) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${p}`, { headers: { accept: "application/vnd.github+json" } });
    if (!r.ok) fail(`code: GitHub ${p} returned ${r.status}`);
    return r.json() as Promise<any>;
  };
  const meta = await gh("");
  const commit = (await gh(`/commits/${ref}`)).sha as string;
  const tree = (await gh(`/git/trees/${commit}?recursive=1`)).tree as { path: string; type: string; sha: string; size: number }[];
  const files = tree
    .filter((t) => t.type === "blob" && CODE_FILE.test(t.path))
    .map((t) => ({ chapter: Number(t.path.match(/(?:^|\/)ch(?:apter)?[-_ ]?(\d+)/i)?.[1]), path: t.path, blob_sha: t.sha, size: t.size }))
    .filter((n) => n.chapter > 0)
    .sort((a, b) => a.chapter - b.chapter || a.path.localeCompare(b.path));
  const permission = permissionSection(book, permissionLocator) ?? fail("code: no Using Code Examples or example code section to take the permission from; pass --permission <locator>");
  const unit = permission;
  const code: CodeJson = { repo, commit, license: meta.license?.spdx_id ?? null, permission, files };
  const label = (p: string) => p.replace(/\.[a-z]+$/, "").replace(/^ch\d+_/i, "").replace(/^\d+_/, "").replace(/[_-]/g, " ");

  const overlays: Overlay[] = [];
  for (const ch of bj.chapters.filter((c) => c.number)) {
    const mine = files.filter((n) => n.chapter === ch.number);
    if (!mine.length) continue;
    const examples = new Map<string, typeof mine>();
    for (const f of mine) {
      const parts = f.path.split("/");
      const key = parts.length > 2 ? parts.slice(0, 2).join("/") : f.path;
      examples.set(key, [...(examples.get(key) ?? []), f]);
    }
    const links = [...examples].map(([key, group]) => {
      const dir = group.length > 1 || group[0].path !== key;
      const github = `<a href="https://github.com/${repo}/${dir ? "tree" : "blob"}/${commit}/${key}">GitHub</a>`;
      const colab = !dir && key.endsWith(".ipynb") ? ` · <a href="https://colab.research.google.com/github/${repo}/blob/${commit}/${key}">Run in Colab</a>` : "";
      return `<li>${label(key.split("/").pop()!)}: ${github}${colab}</li>`;
    }).join("");
    overlays.push({ anchor: ch.locator, position: "start", sources: [permission], block: {
      type: "callout", tone: "tip", title: `Code for chapter ${ch.number}`,
      text: `${examples.size} example${examples.size === 1 ? "" : "s"} in ${repo}`,
      html: `<ul>${links}</ul><small>From ${repo} at ${commit.slice(0, 7)}${code.license ? `, ${code.license} license` : ", no license file"}. Use follows ${code.license ? "that license and " : ""}the book's ${permission.covers.split(" › ").pop()} section.</small>`,
    } });
  }

  const dir = bundleDir(book.id);
  fs.mkdirSync(path.join(dir, "overlays"), { recursive: true });
  const write = (rel: string, data: unknown) => { const s = JSON.stringify(data, null, 2) + "\n"; fs.writeFileSync(path.join(dir, rel), s); return { file: rel, sha256: sha256(s) }; };
  const outputs = [write("code.json", code), write("overlays/code.json", overlays)];
  bj.policy.code = code.license
    ? {
      source: "publisher",
      basis: `The repo's ${code.license} license, and the book's ${permission.covers.split(" › ").pop()} section (${unit.locator}).`,
      permitted: [`anything the ${code.license} license allows, keeping its notice`, "answering a question by citing the book and quoting example code"],
      not_permitted: ["removing the license notice"],
    }
    : {
      source: "publisher",
      basis: `The book's ${permission.covers.split(" › ").pop()} section (${unit.locator}). The repo has no license file.`,
      permitted: ["using the example code in your own programs", "answering a question by citing the book and quoting example code"],
      not_permitted: ["selling or distributing the examples", "putting a significant amount of the code in product documentation without permission"],
    };
  bj.derivation = [...bj.derivation.filter((d) => d.step !== "code"), { step: "code", at: new Date().toISOString(), by: TOOL, inputs: [{ source: `git:https://github.com/${repo}@${commit}` }], outputs }];
  writeBookJson(bj);
  console.log(`code: ${files.length} files in ${[...new Set(files.map((f) => f.chapter))].length} chapters from ${repo}@${commit.slice(0, 7)}, license ${code.license ?? "none"}`);
}

// The section that states what readers may do with the code: a unit or a heading inside one.
function permissionSection(book: Book, wanted?: string): { locator: string; covers: string } | undefined {
  for (const c of book.chapters) {
    const where = c.part && c.part.title !== c.title ? `${c.part.title} › ${c.title}` : c.title;
    if (wanted ? c.locator === wanted : /^using code examples$/i.test(c.title)) return { locator: c.locator!, covers: where };
    const file = c.locator!.split("#")[0];
    for (const b of c.blocks) {
      if (b.type !== "heading" || !b.id || b.level === 1) continue;
      if (wanted ? `${file}#${b.id}` === wanted : /^(using code examples|download the example code files?)$/i.test(b.text)) return { locator: `${file}#${b.id}`, covers: `${where} › ${b.text}` };
    }
  }
  return undefined;
}

/* ---------- sign and export ---------- */

const SIGNER = path.join(import.meta.dirname, "sign");
const CREDENTIAL = "bundle.c2pa";

// The detached C2PA credential is made by sign/sign_bundle.py (c2pa-python), since the Node binding
// does not document sidecar signing. Run sign after verify: signing covers book.json, so any later
// derivation step makes the credential stale, and verify reports that.
function signBundle(book: Book, source: string) {
  const dir = bundleDir(book.id);
  runSigner(["sign", dir, source]);
  const r = runSigner(["verify", dir]);
  if (r.status !== 0) fail("sign: the new credential did not verify");
}

// Copies each skill directory to <out>/<name>/ with the bundle credential beside SKILL.md, then checks
// every copied file against the digest the credential signed. The skill still reads the book through
// this server's book:// resources, so the host needs the server connected.
function exportSkills(book: Book, out: string) {
  const dir = bundleDir(book.id);
  const skillsDir = path.join(dir, "skills");
  if (!fs.existsSync(skillsDir)) fail("export-skill: this bundle has no skills");
  if (!fs.existsSync(path.join(dir, CREDENTIAL))) fail("export-skill: run sign first, so the export carries a credential");
  const pairs: string[] = [];
  for (const name of fs.readdirSync(skillsDir)) {
    const target = path.join(out, name);
    for (const rel of walk(path.join(skillsDir, name))) {
      fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
      fs.copyFileSync(path.join(skillsDir, name, rel), path.join(target, rel));
      pairs.push(`skills/${name}/${rel}=${path.join(target, rel)}`);
    }
    fs.copyFileSync(path.join(dir, CREDENTIAL), path.join(target, CREDENTIAL));
    console.log(`export-skill: ${name} → ${target}`);
  }
  const r = runSigner(["verify", dir, ...pairs]);
  if (r.status !== 0) fail("export-skill: the exported files do not match the signed digests");
}

function runSigner(args: string[]) {
  const r = spawnSync("uv", ["run", "--project", SIGNER, "python", path.join(SIGNER, "sign_bundle.py"), ...args], { stdio: "inherit" });
  if (r.error) fail(`sign: could not run uv (${r.error.message}). Install uv from https://docs.astral.sh/uv/`);
  return r;
}

/* ---------- ingest: source hash, chapters, units, locators ---------- */

function ingest(book: Book, meta: SourceMeta, entry: CatalogEntry | undefined, rights: Rights | undefined, staleIdentifier?: string) {
  const chapters = chaptersOf(book);
  // A PDF's metadata rarely names its authors or publisher, so the catalog's entry wins where there is one.
  const metadata = {
    title: entry && meta.kind === "pdf" ? entry.title : meta.title,
    authors: entry && meta.kind === "pdf" ? entry.authors : meta.authors,
    publisher: entry && meta.kind === "pdf" ? entry.publisher.name : meta.publisher,
    date: meta.date,
    language: meta.language,
    ...(rights ? { rights } : {}),
  };
  const prev = readBookJson(book.id);
  if (prev && prev.source.hash === meta.hash && JSON.stringify(prev.chapters) === JSON.stringify(chapters) && JSON.stringify(prev.metadata) === JSON.stringify(metadata)) {
    console.log("ingest: unchanged");
    return;
  }
  if (prev && prev.source.hash !== meta.hash) console.log(`ingest: new source ${meta.hash.slice(0, 12)} (was ${prev.source.hash.slice(0, 12)}); run verify to see which entries no longer resolve`);
  const out: BookJson = {
    format: prev?.format ?? "personal-bookshelf/bundle@0",
    isbn: book.id,
    origin: prev?.origin ?? "community",
    authored_by: prev?.authored_by ?? "Ola Hungerford (https://github.com/olaservo)",
    license: prev?.license ?? "CC-BY-4.0 (this bundle only; the book is not ours to license)",
    metadata,
    source: { ...(meta.kind === "pdf" ? { kind: "pdf" as const } : {}), hash: meta.hash, date: meta.date, identifier: meta.identifier, signed: false },
    policy: prev?.policy ?? {
      source: "assumed",
      basis: "Our reading of the rights posture in skillbook-examples/ddia-v2/ATTRIBUTION.md. The publisher has not stated a policy.",
      permitted: ["summaries in our own words", "quizzes", "rule tools", "navigation skills", "citations by locator"],
      not_permitted: ["redistributing book text or figures"],
      verbatim_limit_words: VERBATIM_LIMIT,
    },
    chapters,
    derivation: [
      ...(prev?.derivation ?? []).filter((d) => !(d.step === "ingest" && prev?.source.hash === meta.hash)),
      {
        step: "ingest",
        at: new Date().toISOString(),
        by: TOOL,
        inputs: [{ source: `sha256:${meta.hash}` }],
        outputs: [{ file: "book.json#chapters", sha256: sha256(JSON.stringify(chapters)) }],
        ...(staleIdentifier ? { note: `OPF identifier ${staleIdentifier} is not this edition's ISBN; ISBN taken from the catalog.` } : {}),
      },
    ],
  };
  writeBookJson(out);
  console.log(`ingest: ${chapters.length} chapters, ${book.chapters.length} units`);
}

function chaptersOf(book: Book): BookJson["chapters"] {
  const out: BookJson["chapters"] = [];
  for (const c of book.chapters) {
    const key = c.part?.locator ?? c.locator!;
    let ch = out.find((x) => x.locator === key);
    if (!ch) out.push((ch = { locator: key, number: c.part?.number, title: c.part?.title ?? c.title, units: [] }));
    ch.units.push({ locator: c.locator!, title: c.title, hash: sha256(unitText(c.blocks)) });
  }
  return out;
}

/* ---------- summarize: migrate the skillbook INDEX.md ---------- */

function summarize(book: Book, from: string) {
  const bj = readBookJson(book.id) ?? fail("summarize: run ingest first");
  const raw = fs.readFileSync(from, "utf-8").replace(/\r\n/g, "\n");
  const ingested = raw.match(/^ingested:\s*(\S+)/m)?.[1] ?? today();
  const intro = raw.replace(/^---\n[\s\S]*?\n---\n/, "").match(/^# .*\n\n([^\n#][^\n]*)/m)?.[1];
  const skill = skillbookEntries(raw);
  const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const entries: IndexEntry[] = [];
  if (intro) entries.push({ title: bj.metadata.title, locator: `book:${book.id}`, by: "claude", at: ingested, summary: intro });
  let unmatched = 0;
  for (const ch of bj.chapters) {
    const e = skill.find((e) => (ch.number && e.number === ch.number) || (!e.number && slug(e.title).endsWith(slug(ch.title))));
    if (!e) { unmatched++; continue; }
    entries.push({ title: ch.number ? `${ch.number}. ${ch.title}` : ch.title, locator: ch.locator, by: "claude", at: ingested, summary: e.summary });
  }

  const dir = bundleDir(book.id);
  fs.mkdirSync(dir, { recursive: true });
  const md = renderIndex(bj, entries);
  fs.writeFileSync(path.join(dir, "index.md"), md);
  const input: FileRecord = { file: `skillbook ${path.basename(path.dirname(from))}/INDEX.md`, sha256: sha256(raw) };
  bj.derivation = bj.derivation.filter((d) => !(d.step === "summarize" && d.inputs.some((i) => "sha256" in i && i.sha256 === input.sha256)));
  bj.derivation.push({
    step: "summarize",
    at: ingested,
    by: "claude",
    inputs: [input, { source: `sha256:${bj.source.hash}` }],
    outputs: [{ file: "index.md", sha256: sha256(md) }],
    note: `Chapter summaries written by Claude when the skillbook was built (model id not recorded), migrated by ${TOOL.tool} ${TOOL.version} on ${today()}. Section units have no summary yet.`,
  });
  writeBookJson(bj);
  console.log(`summarize: ${entries.length} entries${unmatched ? `, ${unmatched} chapters without a skillbook summary` : ""}`);
}

// Skillbook INDEX.md chapter entries: "## <n>. <title> — [<file>](<path>)" then a summary paragraph.
function skillbookEntries(md: string): { number?: number; title: string; summary: string }[] {
  const out: { number?: number; title: string; summary: string }[] = [];
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^## (?:(\d+)\.\s+)?(.+?) — \[[^\]]*\]\(([^)]+)\)\s*$/);
    if (!m) continue;
    let summary = "";
    for (let j = i + 1; j < lines.length && !lines[j].startsWith("## "); j++) {
      const l = lines[j].trim();
      if (l && !l.startsWith("Sections:")) { summary = l; break; }
    }
    if (summary) out.push({ number: m[1] ? Number(m[1]) : undefined, title: m[2].trim(), summary });
  }
  return out;
}

/* ---------- summarize --model: one call per unit without an entry ---------- */

const SUMMARY_PROMPT = `You write entries for a reader's personal index of a technical book they own. You are given one section of the book.

Write two or three sentences in your own words saying what the section covers, then one sentence beginning "Reach for it when" saying when a reader would open this section. Plain prose, no headings, lists or quotation marks. Do not reuse any run of more than eight consecutive words from the section. Keep it under 90 words.`;
const PROMPT_SHA = sha256(SUMMARY_PROMPT);

async function summarizeWithModel(book: Book, model: string) {
  const bj = readBookJson(book.id) ?? fail("summarize: run ingest first");
  const dir = bundleDir(book.id);
  const file = path.join(dir, "index.md");
  const existing = fs.existsSync(file) ? parseIndex(fs.readFileSync(file, "utf-8")) : [];
  const have = new Set(existing.map((e) => e.locator));
  // A unit that opens a chapter shows the chapter's entry, so it needs none of its own.
  const todo = book.chapters.filter((c) => !have.has(c.locator!) && !(c.part?.locator === c.locator && have.has(c.locator!)));
  if (!todo.length) { console.log("summarize: every unit has an entry"); return; }

  try { process.loadEnvFile(path.join(import.meta.dirname, ".env")); } catch { /* no .env */ }
  const client = new Anthropic();
  try {
    await client.models.retrieve(model);
  } catch (err) {
    fail(`summarize: cannot use ${model} (${(err as Error).message}). Set ANTHROPIC_API_KEY, or put it in .env.`);
  }
  const shingles = bookShingles(book, bj.policy.verbatim_limit_words);
  const by = `${model} prompt:${PROMPT_SHA.slice(0, 12)}`;
  const at = today();
  const written: IndexEntry[] = [];
  const skipped: string[] = [];
  let tokensIn = 0, tokensOut = 0;

  const save = () => fs.writeFileSync(file, renderIndex(bj, ordered(bj, [...existing, ...written])));
  const one = async (c: Book["chapters"][number]) => {
    const heading = `Book: ${book.title}\nChapter: ${c.part?.number ? `${c.part.number}. ` : ""}${c.part?.title ?? c.title}\nSection: ${c.title}`;
    let note = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Anthropic.Message;
      try {
        response = await client.messages.create({
          model,
          max_tokens: 4000,
          output_config: { effort: "medium" },
          system: SUMMARY_PROMPT,
          messages: [{ role: "user", content: `${heading}\n\n${unitText(c.blocks)}${note}` }],
        });
      } catch (err) {
        if (err instanceof Anthropic.APIError) { skipped.push(`${c.title}: API error ${err.status}`); return; }
        throw err;
      }
      tokensIn += response.usage.input_tokens;
      tokensOut += response.usage.output_tokens;
      if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") { skipped.push(`${c.title}: ${response.stop_reason}`); return; }
      const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").replace(/\s+/g, " ").trim();
      const run = verbatimRun(text, shingles, bj.policy.verbatim_limit_words);
      if (!run) {
        written.push({ title: c.title, locator: c.locator!, by, at, summary: text });
        save();
        return;
      }
      note = `\n\n(An earlier attempt reused this phrase from the section: "${run}". Rephrase in your own words.)`;
    }
    skipped.push(`${c.title}: kept reusing book text`);
  };

  console.log(`summarize: ${todo.length} units with ${model}`);
  for (let i = 0; i < todo.length; i += 4) {
    await Promise.all(todo.slice(i, i + 4).map(one));
    process.stdout.write(`  ${Math.min(i + 4, todo.length)}/${todo.length}\r`);
  }
  if (written.length) {
    const md = fs.readFileSync(file, "utf-8");
    bj.derivation.push({
      step: "summarize",
      at: new Date().toISOString(),
      by: { model, prompt_sha256: PROMPT_SHA },
      inputs: [{ source: `sha256:${bj.source.hash}` }],
      outputs: [{ file: "index.md", sha256: sha256(md) }],
      note: `${written.length} unit summaries by ${model} via ${TOOL.tool} ${TOOL.version}, one call per unit, effort medium. Entries carry the model id and prompt hash.`,
    });
    writeBookJson(bj);
  }
  console.log(`summarize: ${written.length} written, ${skipped.length} skipped, ${tokensIn} input and ${tokensOut} output tokens`);
  for (const s of skipped) console.log(`  skipped ${s}`);
}

// Book entry first, then each chapter's entry followed by its units' entries, in reading order.
function ordered(bj: BookJson, entries: IndexEntry[]): IndexEntry[] {
  const by = new Map(entries.map((e) => [e.locator, e]));
  const out: IndexEntry[] = [];
  const push = (l: string) => { const e = by.get(l); if (e && !out.includes(e)) out.push(e); };
  push(`book:${bj.isbn}`);
  for (const ch of bj.chapters) { push(ch.locator); for (const u of ch.units) push(u.locator); }
  return [...out, ...entries.filter((e) => !out.includes(e))];
}

function bookShingles(book: Book, limit: number): Set<string> {
  const out = new Set<string>();
  for (const c of book.chapters) {
    const w = words(unitText(c.blocks, false));
    for (let i = 0; i + limit <= w.length; i++) out.add(w.slice(i, i + limit).join(" "));
  }
  return out;
}

function verbatimRun(text: string, shingles: Set<string>, limit: number): string | undefined {
  const w = words(text);
  for (let i = 0; i + limit <= w.length; i++) {
    const run = w.slice(i, i + limit).join(" ");
    if (shingles.has(run)) return run;
  }
  return undefined;
}

/* ---------- verify ---------- */

function verify(book: Book, author?: string, note?: string) {
  const bj = readBookJson(book.id) ?? fail("verify: no book.json; run ingest first");
  const dir = bundleDir(book.id);
  const problems: string[] = [];
  const hash = book.source?.hash;
  const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf-8");

  // The bundle names this source file.
  if (bj.source.hash !== hash) problems.push(`book.json names source ${bj.source.hash.slice(0, 12)}, this file is ${hash?.slice(0, 12)}`);

  // Every locator in every file resolves: the book, a chapter, a unit, or a heading inside a unit.
  // Extension files are read as text, never run.
  const known = new Set([`book:${book.id}`]);
  for (const c of book.chapters) {
    const file = c.locator!.split("#")[0];
    for (const l of [c.locator!, c.part?.locator]) if (l) known.add(l);
    for (const b of c.blocks) if (b.type === "heading" && b.id) known.add(`${file}#${b.id}`);
  }
  const files = walk(dir).filter((f) => f !== "book.json" && f !== CREDENTIAL);
  // book://… URIs (skills) are the same locators with `book:` replaced by `book://`.
  for (const f of ["book.json", ...files]) {
    for (const m of read(f).match(/book:(?:\/\/)?\d{13}(?:\/[\w.-]+#[\w.-]+)?/g) ?? []) {
      const l = m.replace(/^book:\/\//, "book:");
      if (!known.has(l)) problems.push(`${f}: ${m} does not resolve`);
    }
  }
  const index = files.includes("index.md") ? parseIndex(read("index.md")) : [];
  for (const e of index) if (!e.by || !e.at) problems.push(`index.md: "${e.title}" has no author or date`);
  if (files.includes("index.md") && !read("index.md").includes(`source_hash: ${bj.source.hash}`)) problems.push("index.md: source_hash differs from book.json");

  // Every overlay and extension says where it comes from.
  for (const f of files.filter((f) => f.startsWith("overlays/") && f.endsWith(".json"))) {
    (JSON.parse(read(f)) as Overlay[]).forEach((o, i) => { if (!o.anchor || !o.sources?.length) problems.push(`${f}[${i}]: no anchor or no sources`); });
  }
  for (const f of files.filter((f) => f.startsWith("extensions/"))) if (!/\bsources:\s*\[\s*\{/.test(read(f))) problems.push(`${f}: no sources`);

  // Every skill has conforming frontmatter that names this edition and its sources.
  for (const f of files.filter((f) => /^skills\/[^/]+\/SKILL\.md$/.test(f))) {
    const dirName = f.split("/")[1];
    const fm = readFrontmatter(read(f)) as (ReturnType<typeof readFrontmatter> & { metadata?: Record<string, unknown> }) | undefined;
    if (!fm) { problems.push(`${f}: no YAML frontmatter`); continue; }
    if (fm.name !== dirName) problems.push(`${f}: frontmatter name "${fm.name}" must equal the directory name "${dirName}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name ?? "") || (fm.name ?? "").length > 64) problems.push(`${f}: name must be lowercase letters, digits and single hyphens, at most 64 characters`);
    if (!fm.description) problems.push(`${f}: no description`);
    // Agent Skills: metadata maps strings to strings, which the SDK's catalog and SkillsClient enforce.
    // `sources` is one source per line, `locator: <locator>; covers: <what>`.
    for (const [k, v] of Object.entries(fm.metadata ?? {})) if (typeof v !== "string") problems.push(`${f}: metadata.${k} must be a string`);
    const sources = typeof fm.metadata?.sources === "string" ? fm.metadata.sources : "";
    if (!sources.trim()) problems.push(`${f}: no metadata.sources`);
    else for (const line of sources.trim().split("\n")) if (!/^locator: \S+; covers: \S/.test(line.trim())) problems.push(`${f}: metadata.sources line "${line.trim()}" is not "locator: <locator>; covers: <what>"`);
    if (fm.metadata?.source_hash !== bj.source.hash) problems.push(`${f}: metadata.source_hash differs from book.json`);
  }

  // No bundle file contains a run of book text at or over the limit.
  const limit = bj.policy.verbatim_limit_words;
  const shingles = bookShingles(book, limit);
  // A title can also appear in the body, as in a preface's chapter overview.
  const titles = bj.chapters.flatMap((ch) => [ch.title, ...ch.units.map((u) => u.title)]).map((t) => ` ${words(t).join(" ")} `);
  for (const f of ["book.json", ...files]) {
    const w = words(fs.readFileSync(path.join(dir, f), "utf-8"));
    for (let i = 0; i + limit <= w.length; i++) {
      const run = w.slice(i, i + limit).join(" ");
      if (shingles.has(run) && !titles.some((t) => t.includes(` ${run} `))) { problems.push(`${f}: ${limit}-word run of book text: "${run}"`); i += limit; }
    }
  }

  // The derivation record covers every file at its current content.
  const latest = new Map<string, string>();
  for (const d of bj.derivation) for (const o of d.outputs) latest.set(o.file, o.sha256);
  const changed = files.filter((f) => latest.get(f) !== sha256(fs.readFileSync(path.join(dir, f))));
  if (changed.length && author && !problems.length) {
    bj.derivation.push({ step: "author", at: new Date().toISOString(), by: author, inputs: [{ source: `sha256:${bj.source.hash}` }], outputs: changed.map((f) => ({ file: f, sha256: sha256(fs.readFileSync(path.join(dir, f))) })), ...(note ? { note } : {}) });
    writeBookJson(bj);
    console.log(`verify: recorded an author step for ${changed.join(", ")}`);
  } else {
    for (const f of changed) problems.push(`${f}: not covered by the derivation record at its current content (re-run with --author <name> to record the edit)`);
  }

  // A credential must still cover the files as they are.
  if (fs.existsSync(path.join(dir, CREDENTIAL)) && !problems.length) {
    const r = spawnSync("uv", ["run", "--project", SIGNER, "python", path.join(SIGNER, "sign_bundle.py"), "verify", dir], { encoding: "utf-8" });
    if (r.error) console.log(`verify: ${CREDENTIAL} not checked (uv not available)`);
    else if (r.status !== 0) problems.push(`${CREDENTIAL}: no longer matches the bundle files (re-run sign): ${r.stdout.trim()}`);
  }

  if (problems.length) {
    for (const p of problems) console.error(`  ${p}`);
    fail(`verify: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  }
  console.log(`verify: ok (${known.size - 1} locators, ${index.length} index entries, ${files.length + 1} files, no ${limit}-word runs${fs.existsSync(path.join(dir, CREDENTIAL)) ? `, ${CREDENTIAL} matches` : ""})`);
}

/* ---------- helpers ---------- */

// The unit's text as the loader produced it. Headings are left out of the verbatim check, since
// chapter and section titles are how entries are labelled.
function unitText(blocks: Block[], headings = true): string {
  return blocks.map((b) => {
    switch (b.type) {
      case "heading": return headings ? b.text : "";
      case "paragraph": case "callout": return b.text;
      case "quote": case "list": case "table": return b.html.replace(/<[^>]+>/g, " ");
      case "code": return b.code;
      case "figure": return b.caption;
      default: return "";
    }
  }).join("\n");
}

function words(s: string): string[] {
  return s.toLowerCase().replace(/&[a-z#0-9]+;/g, " ").replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);
}

// Bundle files relative to the bundle directory, with forward slashes.
function walk(dir: string, prefix = ""): string[] {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    return e.isDirectory() ? walk(dir, rel) : [rel];
  });
}

function writeBookJson(bj: BookJson) {
  const dir = bundleDir(bj.isbn);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "book.json"), JSON.stringify(bj, null, 2) + "\n");
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

main().catch((e) => fail(String(e?.stack ?? e)));
