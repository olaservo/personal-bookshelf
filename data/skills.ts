// Skills from the bundles (books/<isbn>/skills/<name>/), served per the MCP Skills extension
// (io.modelcontextprotocol/skills, SEP-2640) at skill://<isbn>/<origin>/<name>/<file>, and skills for the
// whole shelf (skills/<name>/) at skill://shelf/community/<name>/<file>. The prefix is ISBN then origin, so a publisher skill and a reader skill with the same name get different URIs.
// Files are static, so every entry carries a complete resources list with sha256 digests, the same
// SHA-256 over raw bytes that bundle.c2pa signs. The entries are served through the SDK's
// SkillsExtension by `skillSource`, which logs each read and carries the bundle credential on the entry.

import type { DirectoryResource, Skill, SkillSource } from "@modelcontextprotocol/server/ext/skills";
import { DIRECTORY_MIME_TYPE } from "@modelcontextprotocol/server/ext/skills";
import { logUsage } from "./usage.js";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { bundleDir, readBookJson } from "./bundle.js";

export interface SkillFile { uri: string; path: string; bytes: Buffer; mimeType: string }

export type SkillEntry = Skill;

// `credential` is the bundle's detached C2PA manifest (bundle.c2pa), when the bundle is signed.
// `isbn` is unset for shelf skills.
export interface ServedSkill { entry: SkillEntry; root: string; files: SkillFile[]; credential?: Buffer; isbn?: string }

// A skill whose files are written on each read. Its entry publishes "dynamic" in place of a file list,
// and a host learns its files from resources/directory/read.
export interface DynamicSkill { root: string; frontmatter: SkillEntry["frontmatter"]; files: () => { path: string; text: string }[] }

const MIME: Record<string, string> = { ".md": "text/markdown", ".json": "application/json", ".txt": "text/plain", ".ts": "text/typescript", ".py": "text/x-python" };

// Skills for the whole shelf, such as read-a-book, which every book skill points to. They sit outside
// any bundle, so they carry no credential and their reads are not logged against a book.
export const SHELF_SKILLS_DIR = process.env.SHELF_SKILLS_DIR ?? path.resolve(import.meta.dirname, "../skills");

export function loadSkills(isbns: string[]): ServedSkill[] {
  const out = loadSkillDir(SHELF_SKILLS_DIR, "skill://shelf/community", "shelf");
  for (const isbn of isbns) {
    const credentialFile = path.join(bundleDir(isbn), "bundle.c2pa");
    const credential = fs.existsSync(credentialFile) ? fs.readFileSync(credentialFile) : undefined;
    out.push(...loadSkillDir(path.join(bundleDir(isbn), "skills"), `skill://${isbn}/${readBookJson(isbn)?.origin ?? "reader"}`, isbn, credential, isbn));
  }
  return out;
}

function loadSkillDir(dir: string, prefix: string, label: string, credential?: Buffer, isbn?: string): ServedSkill[] {
  if (!fs.existsSync(dir)) return [];
  const out: ServedSkill[] = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const skillDir = path.join(dir, name);
    const skillMd = path.join(skillDir, "SKILL.md");
    if (!fs.existsSync(skillMd)) continue;
    const frontmatter = readFrontmatter(fs.readFileSync(skillMd, "utf-8"));
    if (frontmatter?.name !== name || !frontmatter.description) {
      console.error(`[bookshelf] ${label}: skill ${name} skipped (frontmatter name must equal the directory name, and description is required)`);
      continue;
    }
    const root = `${prefix}/${name}`;
    const files = walk(skillDir).map((rel) => {
      const bytes = fs.readFileSync(path.join(skillDir, rel));
      return { uri: `${root}/${rel}`, path: rel, bytes, mimeType: MIME[path.extname(rel).toLowerCase()] ?? "application/octet-stream" };
    });
    // The credential signs the bundle's file list, whose digests are the ones the entry publishes, so a
    // host can check the unsigned digest against the signed one.
    const _meta = credential ? { _meta: { "org.c2pa/credential": `data:application/c2pa;base64,${credential.toString("base64")}` } } : {};
    out.push({
      root,
      files,
      credential,
      isbn,
      entry: {
        uri: `${root}/SKILL.md`,
        frontmatter,
        resources: files.map((f) => ({ uri: f.uri, digest: `sha256:${createHash("sha256").update(f.bytes).digest("hex")}`, size: f.bytes.length })),
        ..._meta,
      },
    });
  }
  return out;
}

// The SkillSource behind the SDK's SkillsExtension: entries as built above, file reads logged as usage.
// `dynamic` skills are listed after the bundle skills.
export function skillSource(skills: ServedSkill[], dynamic: DynamicSkill[] = []): SkillSource {
  const fileAt = (uri: string) => {
    for (const s of skills) for (const f of s.files) if (f.uri === uri) return { s, f };
    return undefined;
  };
  const dynamicEntries = (): SkillEntry[] => dynamic.map((d) => ({ uri: `${d.root}/SKILL.md`, frontmatter: d.frontmatter, resources: "dynamic" }));
  const dynamicFiles = () => dynamic.flatMap((d) => d.files().map((f) => ({ uri: `${d.root}/${f.path}`, text: f.text, mimeType: "text/markdown" })));
  return {
    list: async () => ({ skills: [...skills.map((s) => s.entry), ...dynamicEntries()] }),
    get: async (uri) => skills.find((s) => s.entry.uri === uri)?.entry ?? dynamicEntries().find((e) => e.uri === uri),
    read: async (uri) => {
      const hit = fileAt(uri);
      if (!hit) {
        const file = dynamicFiles().find((f) => f.uri === uri);
        return file && { text: file.text, mimeType: file.mimeType };
      }
      const isbn = hit.s.isbn;
      if (isbn) logUsage(isbn, { event: "retrieved", locator: `book:${isbn}`, via: "bundle", artifact: `skills/${hit.s.entry.frontmatter.name}/${hit.f.path}`, consumer: "resource" });
      return { text: hit.f.bytes.toString("utf-8"), mimeType: hit.f.mimeType };
    },
    readDirectory: async (uri) => {
      const resources = directoryChildren([...skills.flatMap((s) => s.files), ...dynamicFiles()], uri);
      return resources && { resources };
    },
    listResources: async () => [
      ...skills.flatMap((s) => s.files.map((f) => ({
        uri: f.uri,
        name: f.path === "SKILL.md" ? s.entry.frontmatter.name : `${s.entry.frontmatter.name}/${f.path}`,
        ...(f.path === "SKILL.md" ? { description: s.entry.frontmatter.description } : {}),
        mimeType: f.mimeType,
        size: f.bytes.length,
      }))),
      ...dynamic.map((d) => ({ uri: `${d.root}/SKILL.md`, name: d.frontmatter.name, description: d.frontmatter.description, mimeType: "text/markdown" })),
    ],
  };
}

export function readFrontmatter(md: string): SkillEntry["frontmatter"] | undefined {
  const m = md.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return undefined;
  const fm = parseYaml(m[1]) as SkillEntry["frontmatter"] | null;
  return fm && typeof fm === "object" ? fm : undefined;
}

// Direct children of a directory URI among the served skill files: files and subdirectories. Every
// level from skill://<isbn> down is a directory. Returns undefined when the URI is not a directory.
export function directoryChildren(files: { uri: string; mimeType: string }[], uri: string): DirectoryResource[] | undefined {
  const prefix = `${uri}/`;
  const children = new Map<string, DirectoryResource>();
  let isDir = false;
  for (const f of files) {
    if (!f.uri.startsWith(prefix)) continue;
    isDir = true;
    const [first, ...rest] = f.uri.slice(prefix.length).split("/");
    const child = `${prefix}${first}`;
    children.set(child, rest.length ? { uri: child, name: first, mimeType: DIRECTORY_MIME_TYPE } : { uri: child, name: first, mimeType: f.mimeType });
  }
  return isDir ? [...children.values()].sort((a, b) => a.uri.localeCompare(b.uri)) : undefined;
}

function walk(dir: string, prefix = ""): string[] {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    return e.isDirectory() ? walk(dir, rel) : [rel];
  });
}
