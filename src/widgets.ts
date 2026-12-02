// Named widgets for overlay blocks ({ type: "widget", name, params }). Each renders into a container
// and owns its own interaction. Keep them small; the book text around them does the explaining.

export type Widget = (el: HTMLElement, params: Record<string, unknown>) => void;

export const widgets: Record<string, Widget> = {
  "quorum-overlap": quorumOverlap,
  "mxn-connectors": mxnConnectors,
  "task-state-machine": taskStateMachine,
  "json-rpc-classifier": jsonRpcClassifier,
};

type Key = "n" | "w" | "r";

// n replicas in a ring; the write set (first w) and read set (last r) are highlighted. The overlap is
// what makes w + r > n return the latest value from at least one replica on every read.
function quorumOverlap(el: HTMLElement, params: Record<string, unknown>) {
  const state: Record<Key, number> = { n: num(params.n, 5), w: num(params.w, 3), r: num(params.r, 3) };
  el.innerHTML = `<div class="qo-controls">
      ${slider("n", "Replicas n")}${slider("w", "Write quorum w")}${slider("r", "Read quorum r")}
    </div><div class="qo-figure"></div><div class="qo-verdict"></div>`;
  const fig = el.querySelector<HTMLElement>(".qo-figure")!;
  const verdict = el.querySelector<HTMLElement>(".qo-verdict")!;
  const inputs = el.querySelectorAll<HTMLInputElement>("input[type=range]");

  const draw = () => {
    const { n, w, r } = state;
    inputs.forEach((i) => {
      i.max = i.name === "n" ? "9" : String(n);
      i.value = String(state[i.name as Key]);
      i.nextElementSibling!.textContent = i.value;
    });
    const writes = new Set(Array.from({ length: w }, (_, i) => i));
    const reads = new Set(Array.from({ length: r }, (_, i) => n - 1 - i));
    const cx = 160, cy = 110, rad = 80;
    const nodes = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
      const cls = writes.has(i) && reads.has(i) ? "both" : writes.has(i) ? "write" : reads.has(i) ? "read" : "";
      return `<g class="node ${cls}"><circle cx="${x}" cy="${y}" r="20"/><text x="${x}" y="${y + 5}">${i + 1}</text></g>`;
    }).join("");
    fig.innerHTML = `<svg viewBox="0 0 320 220" role="img" aria-label="${n} replicas, ${w} written, ${r} read">${nodes}</svg>
      <div class="qo-legend"><i class="write"></i>written <i class="read"></i>read <i class="both"></i>both</div>`;
    const overlap = Math.max(0, w + r - n);
    const plural = (k: number) => (k === 1 ? "" : "s");
    verdict.innerHTML = w + r > n
      ? `<b>w + r = ${w + r} &gt; n = ${n}.</b> Every read overlaps the write set on at least ${overlap} replica${plural(overlap)}, so a read sees the latest write. Writes tolerate ${n - w} unavailable node${plural(n - w)}, reads tolerate ${n - r}.`
      : `<b>w + r = ${w + r} ≤ n = ${n}.</b> A read can miss every replica that was written (overlap here: ${overlap}), so stale reads are possible. Lower latency and higher availability in exchange.`;
  };
  inputs.forEach((i) =>
    i.addEventListener("input", () => {
      state[i.name as Key] = Number(i.value);
      state.w = Math.min(state.w, state.n);
      state.r = Math.min(state.r, state.n);
      draw();
    }),
  );
  draw();
}

function slider(name: Key, label: string) {
  return `<label><span>${label}</span><input type="range" name="${name}" min="1" max="9"><output></output></label>`;
}

function num(v: unknown, d: number) {
  return typeof v === "number" ? v : d;
}

// --- AI Agents with MCP ---------------------------------------------------------------------------

// m models on the left, n tools on the right. Without MCP every model needs its own connector to every
// tool (m × n lines); with MCP each side connects once to the protocol in the middle (m + n lines).
function mxnConnectors(el: HTMLElement, params: Record<string, unknown>) {
  const state = { m: num(params.m, 3), n: num(params.n, 4), mcp: false };
  el.innerHTML = `<div class="qo-controls">
      <label><span>Models M</span><input type="range" name="m" min="1" max="6"><output></output></label>
      <label><span>Tools N</span><input type="range" name="n" min="1" max="8"><output></output></label>
      <span class="mx-toggle"><button type="button" class="bs-btn" data-mcp="0">Without MCP</button><button type="button" class="bs-btn" data-mcp="1">With MCP</button></span>
    </div><div class="qo-figure mx-figure"></div><div class="qo-verdict"></div>`;
  const fig = el.querySelector<HTMLElement>(".mx-figure")!;
  const verdict = el.querySelector<HTMLElement>(".qo-verdict")!;
  const inputs = el.querySelectorAll<HTMLInputElement>("input[type=range]");
  const toggles = el.querySelectorAll<HTMLButtonElement>("[data-mcp]");

  const draw = () => {
    const { m, n, mcp } = state;
    inputs.forEach((i) => {
      i.value = String(state[i.name as "m" | "n"]);
      i.nextElementSibling!.textContent = i.value;
    });
    toggles.forEach((b) => b.classList.toggle("bs-btn-primary", (b.dataset.mcp === "1") === mcp));
    const W = 360, H = 40 + Math.max(m, n) * 34;
    const ys = (k: number, i: number) => 20 + (i + 0.5) * ((H - 40) / k);
    const models = Array.from({ length: m }, (_, i) => ({ x: 50, y: ys(m, i) }));
    const tools = Array.from({ length: n }, (_, i) => ({ x: W - 50, y: ys(n, i) }));
    const hub = { x: W / 2, y: H / 2 };
    const lines = mcp
      ? [...models.map((p) => [p, hub]), ...tools.map((p) => [hub, p])]
      : models.flatMap((a) => tools.map((b) => [a, b]));
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${m} models, ${n} tools, ${lines.length} connectors">
      ${lines.map(([a, b]) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`).join("")}
      ${models.map((p, i) => `<g class="node model"><rect x="${p.x - 34}" y="${p.y - 12}" width="68" height="24" rx="4"/><text x="${p.x}" y="${p.y + 4}">Model ${i + 1}</text></g>`).join("")}
      ${tools.map((p, i) => `<g class="node tool"><rect x="${p.x - 34}" y="${p.y - 12}" width="68" height="24" rx="4"/><text x="${p.x}" y="${p.y + 4}">Tool ${i + 1}</text></g>`).join("")}
      ${mcp ? `<g class="node hub"><rect x="${hub.x - 28}" y="${hub.y - 14}" width="56" height="28" rx="14"/><text x="${hub.x}" y="${hub.y + 4}">MCP</text></g>` : ""}
    </svg>`;
    fig.innerHTML = svg;
    verdict.innerHTML = mcp
      ? `<b>With MCP: ${m} + ${n} = ${m + n} connector${m + n === 1 ? "" : "s"}.</b> Each model needs one MCP client, each tool one MCP server. Adding a model adds one connector, not ${n}; adding a tool adds one, not ${m}.`
      : `<b>Without MCP: ${m} × ${n} = ${m * n} connector${m * n === 1 ? "" : "s"}.</b> Every model needs its own connector to every tool, and each one largely repeats the others. Adding a model adds ${n} more; adding a tool adds ${m}.`;
  };
  inputs.forEach((i) => i.addEventListener("input", () => { state[i.name as "m" | "n"] = Number(i.value); draw(); }));
  toggles.forEach((b) => b.addEventListener("click", () => { state.mcp = b.dataset.mcp === "1"; draw(); }));
  draw();
}

// The Tasks extension's durable state machine. Only legal events are enabled for the current state;
// polling (tasks/get) never changes state, it just reports it.
type TaskState = "working" | "input_required" | "completed" | "failed" | "cancelled";
const TASK_EVENTS: { id: string; label: string; from: TaskState[]; to?: TaskState; note: string }[] = [
  { id: "poll", label: "Poll (tasks/get)", from: ["working", "input_required", "completed", "failed", "cancelled"], note: "GetTaskResult reports the current status; polling never changes it." },
  { id: "need", label: "Server needs input", from: ["working"], to: "input_required", note: "Execution pauses until the client returns what the server asked for." },
  { id: "input", label: "Provide input", from: ["input_required"], to: "working", note: "The client supplied the input; the task resumes." },
  { id: "finish", label: "Finish", from: ["working"], to: "completed", note: "GetTaskResult now carries the final result." },
  { id: "fail", label: "Fail", from: ["working"], to: "failed", note: "The task ended unsuccessfully." },
  { id: "cancel", label: "Cancel", from: ["working", "input_required"], to: "cancelled", note: "The client cancelled the task." },
];
const TASK_TERMINAL: TaskState[] = ["completed", "failed", "cancelled"];

function taskStateMachine(el: HTMLElement) {
  let state: TaskState = "working";
  let log: string[] = ["A tools/call returned a CreateTaskResult with a taskId. The task is working."];
  el.innerHTML = `<div class="qo-figure ts-figure"></div><div class="ts-events"></div><div class="qo-verdict ts-log"></div>`;
  const fig = el.querySelector<HTMLElement>(".ts-figure")!;
  const events = el.querySelector<HTMLElement>(".ts-events")!;
  const out = el.querySelector<HTMLElement>(".ts-log")!;
  const pos: Record<TaskState, { x: number; y: number }> = {
    working: { x: 120, y: 60 }, input_required: { x: 120, y: 160 },
    completed: { x: 300, y: 30 }, failed: { x: 300, y: 110 }, cancelled: { x: 300, y: 190 },
  };
  const edges: [TaskState, TaskState][] = [
    ["working", "input_required"], ["input_required", "working"],
    ["working", "completed"], ["working", "failed"], ["working", "cancelled"], ["input_required", "cancelled"],
  ];

  const draw = () => {
    const legal = TASK_EVENTS.filter((e) => e.from.includes(state));
    fig.innerHTML = `<svg viewBox="0 0 400 220" role="img" aria-label="Task state: ${state}">
      <defs><marker id="ts-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>
      ${edges.map(([a, b]) => {
        const p = pos[a], q = pos[b];
        const active = a === state && legal.some((e) => e.to === b);
        // Vertical pair between working and input_required runs as two offset arrows; the rest go left to right.
        const vertical = p.x === q.x;
        const dx = vertical ? (b === "working" ? -22 : 22) : 0;
        const from = vertical ? { x: p.x + dx, y: p.y + (q.y > p.y ? 16 : -16) } : { x: p.x + 56, y: p.y };
        const to = vertical ? { x: q.x + dx, y: q.y + (q.y > p.y ? -16 : 16) } : { x: q.x - 56, y: q.y };
        return `<path class="edge${active ? " active" : ""}" d="M${from.x},${from.y} L${to.x},${to.y}" marker-end="url(#ts-arrow)"/>`;
      }).join("")}
      ${(Object.keys(pos) as TaskState[]).map((s) => `<g class="node${s === state ? " current" : ""}${TASK_TERMINAL.includes(s) ? " terminal" : ""}"><rect x="${pos[s].x - 56}" y="${pos[s].y - 16}" width="112" height="32" rx="16"/><text x="${pos[s].x}" y="${pos[s].y + 5}">${s}</text></g>`).join("")}
    </svg>`;
    events.innerHTML = TASK_EVENTS.map((e) => `<button type="button" class="bs-btn${e.from.includes(state) ? "" : " disabled"}" data-e="${e.id}"${e.from.includes(state) ? "" : " disabled"}>${e.label}</button>`).join("")
      + `<button type="button" class="bs-btn" data-e="reset">Reset</button>`;
    out.innerHTML = `<b>Status: ${state}.</b>${TASK_TERMINAL.includes(state) ? " Terminal: only polling is left, and the result (if any) is in GetTaskResult." : ""}<br>${log.slice(-3).map((l) => `<span class="bs-muted">${l}</span>`).join("<br>")}`;
    events.querySelectorAll<HTMLButtonElement>("[data-e]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.e === "reset") { state = "working"; log = ["New tools/call: the task is working again."]; draw(); return; }
        const e = TASK_EVENTS.find((x) => x.id === b.dataset.e)!;
        if (!e.from.includes(state)) return;
        if (e.to) state = e.to;
        log.push(`${e.label}: ${e.note}`);
        draw();
      }),
    );
  };
  draw();
}

// Paste a JSON-RPC message; the classifier names its type from which of id, method, result and error are
// present, and for errors says which layer the code belongs to.
const ERROR_CODES: Record<number, string> = {
  [-32700]: "Parse error", [-32600]: "Invalid request", [-32601]: "Method not found", [-32602]: "Invalid parameters", [-32603]: "Internal error",
  [-32020]: "Header mismatch", [-32021]: "Missing required client capability", [-32022]: "Unsupported protocol version",
  [-32042]: "Missing required URL for elicitation (2025-11-25 only; retired in 2026-07-28)",
  [-32000]: "Closed connection", [-32001]: "Request timeout",
};
const SAMPLE_MESSAGE = `{
  "jsonrpc": "2.0",
  "id": 3,
  "error": { "code": -32602, "message": "Invalid parameters", "data": { "invalid_parameters": ["error_result"] } }
}`;

function jsonRpcClassifier(el: HTMLElement) {
  el.innerHTML = `<textarea class="jr-input" rows="7" spellcheck="false"></textarea>
    <div class="qo-controls"><button type="button" class="bs-btn bs-btn-primary jr-run">Classify</button>
      <button type="button" class="bs-btn" data-sample="request">Request</button>
      <button type="button" class="bs-btn" data-sample="notification">Notification</button>
      <button type="button" class="bs-btn" data-sample="result">Result</button>
      <button type="button" class="bs-btn" data-sample="app-error">Result with isError</button></div>
    <div class="qo-verdict jr-out"></div>`;
  const input = el.querySelector<HTMLTextAreaElement>(".jr-input")!;
  const out = el.querySelector<HTMLElement>(".jr-out")!;
  const samples: Record<string, string> = {
    request: `{ "jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": { "name": "calculate_gpa", "arguments": { "grades": [98, 94, 100, 34] } } }`,
    notification: `{ "jsonrpc": "2.0", "method": "notifications/progress", "params": { "progressToken": "1234567890", "progress": 50, "total": 100 } }`,
    result: `{ "jsonrpc": "2.0", "id": 3, "result": { "content": [{ "type": "text", "text": "Your GPA is 3.25" }], "isError": false } }`,
    "app-error": `{ "jsonrpc": "2.0", "id": 3, "result": { "content": [{ "type": "text", "text": "Error: Invalid parameters. Did you mean tools/call?" }], "isError": true } }`,
  };
  input.value = SAMPLE_MESSAGE;

  const classify = () => {
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(input.value); } catch (e) { out.innerHTML = `<b>Not JSON.</b> ${(e as Error).message}. On the wire this would be a -32700 Parse error.`; return; }
    const has = (k: string) => Object.prototype.hasOwnProperty.call(msg, k);
    const notes: string[] = [];
    if (msg.jsonrpc !== "2.0") notes.push(`jsonrpc must be "2.0" (got ${JSON.stringify(msg.jsonrpc)}).`);
    let verdict: string;
    if (has("method") && has("id")) {
      verdict = `<b>Request</b> (method ${JSON.stringify(msg.method)}, id ${JSON.stringify(msg.id)}). Needs a response with the same id.`;
      if (msg.id === null) notes.push("id cannot be null in MCP: the id is part of the concurrency model.");
      if (!has("params")) notes.push("params is optional; for tools/call it holds the tool name and its arguments.");
      else if (typeof msg.method === "string" && msg.method === "tools/call" && (msg.params as Record<string, unknown>)?._meta && ((msg.params as Record<string, unknown>)._meta as Record<string, unknown>)?.progressToken) notes.push("Carries a progressToken in params._meta, so the receiver may send notifications/progress for it.");
    } else if (has("method")) {
      const method = String(msg.method);
      verdict = `<b>Notification</b> (method ${JSON.stringify(method)}). One-way: no id, and the receiver must not respond.`;
      if (method === "notifications/progress") notes.push("Progress notification: params needs progress and the request's progressToken; total and message are optional.");
      else if (method === "notifications/cancelled") notes.push("Cancellation: params carries the requestId to stop and an optional reason. Not used on Streamable HTTP from 2026-07-28; the client aborts the POST instead.");
      else if (method.endsWith("/list_changed")) notes.push("List-changed notification: the receiver should re-fetch that primitive's list.");
    } else if (has("result")) {
      const r = msg.result as Record<string, unknown> | null;
      const isError = !!r && r.isError === true;
      verdict = `<b>Result response</b> (id ${JSON.stringify(msg.id)})${isError ? ", <b>application-layer error</b>: isError is true" : ""}.`;
      if (isError) notes.push("The tool function raised or returned an error. It travels as a result so the model can read the content and correct itself.");
      if (r && r.structuredContent) notes.push("Includes structuredContent; the same data also appears as a content block.");
      if (r && r.resultType === "input_required") notes.push("resultType input_required: a Multi Round-Trip Request. The client must supply the requested input and follow up.");
      if (!has("id")) notes.push("A result needs the id of the request it answers.");
    } else if (has("error")) {
      const e = msg.error as Record<string, unknown> | null;
      const code = typeof e?.code === "number" ? e.code : NaN;
      const layer = code >= -32700 && code <= -32600 ? "JSON-RPC 2.0 specification"
        : code >= -32099 && code <= -32020 ? "MCP specification (reserved range -32020 to -32099)"
        : code >= -32019 && code <= -32000 ? "implementation-specific (-32000 to -32019; SDKs use -32000 and -32001)"
        : Number.isNaN(code) ? "no numeric code" : "outside the reserved ranges";
      verdict = `<b>Error response</b> (id ${JSON.stringify(msg.id)}), <b>protocol-layer error</b>: code ${Number.isNaN(code) ? "?" : code}${ERROR_CODES[code] ? ` ${ERROR_CODES[code]}` : ""}. Source: ${layer}.`;
      if (code === -32002) notes.push("-32002 resource-not-found was retired; since 2026-07-28 a missing resource is -32602 Invalid parameters with the URI in data.");
      if (!has("id")) notes.push("id is optional on errors only when the request's id could not be determined.");
      notes.push("Transport-layer failures (a dropped connection, a timeout on the wire) never arrive as error responses; they surface as connection failures.");
    } else {
      verdict = "<b>Not a JSON-RPC message.</b> No method, result or error field.";
    }
    out.innerHTML = verdict + (notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : "");
  };
  el.querySelector(".jr-run")!.addEventListener("click", classify);
  el.querySelectorAll<HTMLButtonElement>("[data-sample]").forEach((b) => b.addEventListener("click", () => { input.value = samples[b.dataset.sample!]; classify(); }));
  classify();
}
