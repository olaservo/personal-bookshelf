// Splices a bundle's overlays (books/<isbn>/overlays/*.json) into a loaded book. Each overlay names
// a heading by locator, or a unit by its own locator, and goes at the end of the run of text under
// that heading, or at its start with `position: "start"`.

import type { Block, Book } from "./books.js";
import type { Overlay } from "./bundle.js";

export function applyOverlays(book: Book, list: Overlay[], toolAvailable: (name: string) => boolean): { applied: number; missed: string[] } {
  const missed: string[] = [];
  let applied = 0;
  for (const o of list) {
    const hit = find(book, o.anchor);
    if (!hit) { missed.push(o.anchor); continue; }
    const { chapter, at } = hit;
    let i = at + 1;
    if (o.position !== "start") while (i < chapter.blocks.length && chapter.blocks[i].type !== "heading") i++;
    chapter.blocks.splice(i, 0, blockFor(o.block, toolAvailable));
    applied++;
  }
  return { applied, missed };
}

function find(book: Book, anchor: string) {
  const [file, id] = anchor.split("#");
  for (const chapter of book.chapters) {
    if (!chapter.locator?.startsWith(`${file}#`)) continue;
    const at = chapter.locator === anchor ? chapter.blocks.findIndex((b) => b.type === "heading") : chapter.blocks.findIndex((b) => b.type === "heading" && b.id === id);
    if (at >= 0) return { chapter, at };
  }
  return undefined;
}

// A tool block whose extension is not running (not on the trust list) says so instead of a form.
function blockFor(block: Block, toolAvailable: (name: string) => boolean): Block {
  if (block.type !== "tool" || toolAvailable(block.tool)) return block;
  return { type: "callout", tone: "note", title: block.title, text: `The ${block.tool} tool comes from this book's bundle and is not on your trust list, so it is not running. See README, "Extensions and trust".` };
}
