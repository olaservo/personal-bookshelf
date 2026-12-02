// Missed quiz questions come back on a spaced schedule: due 1 day after a miss, then 3 and 7 days after
// each right retry. A miss on a retry starts the ladder again. The reader only sees due questions on
// sections marked "learn it myself" or "know enough to check" (data/depth.ts), but every miss is
// recorded, so marking a section later brings its misses back.

export const RETRY_DAYS = [1, 3, 7];

export interface Attempt { at: string; chosen: number; correct: boolean }
export interface Retry { step: number; due?: string; cleared?: string; history: Attempt[] }

const DAY = 86_400_000;

// The retry record after an answer, or undefined when a question answered right the first time needs none.
export function recordAnswer(r: Retry | undefined, chosen: number, correct: boolean, now = Date.now()): Retry | undefined {
  if (!r && correct) return undefined;
  const at = new Date(now).toISOString();
  const next: Retry = r ? { ...r, history: [...r.history, { at, chosen, correct }] } : { step: 0, history: [{ at, chosen, correct }] };
  if (!correct) {
    next.step = 0;
    next.due = new Date(now + RETRY_DAYS[0] * DAY).toISOString();
    delete next.cleared;
  } else if (isDue(r, now)) {
    next.step++;
    if (next.step >= RETRY_DAYS.length) { next.cleared = at; delete next.due; }
    else next.due = new Date(now + RETRY_DAYS[next.step] * DAY).toISOString();
  }
  return next;
}

export function isDue(r: Retry | undefined, now = Date.now()): boolean {
  return !!r?.due && now >= Date.parse(r.due);
}

// One line for the memory file: each attempt, then what comes next.
export function retryLine(r: Retry): string {
  const tries = r.history.map((a) => `${a.correct ? "right" : "wrong"} ${a.at.slice(0, 10)}`).join(", ");
  const next = r.cleared ? `cleared ${r.cleared.slice(0, 10)}` : r.due ? `next review ${r.due.slice(0, 10)}` : "";
  return `Attempts: ${tries}${next ? `; ${next}` : ""}.`;
}
