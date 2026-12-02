---
isbn: "9781806025831"
source_hash: d0556d5eebd892e64e16281a6c30decde810f18ea1e346640c5d7390ac730cf4
license: CC-BY-4.0 (this bundle only; the book is not ours to license)
---

# MCP Engineering Handbook
`book:9781806025831` · claude · 2026-11-26

An engineer's guide to MCP on the 2026-07-28 protocol revision, covering the stateless wire protocol and its transports, server design, client hosts, extensions, multi-server architecture, authorization, evaluation and operations, security governance, and how MCP fits among agent frameworks and peer protocols. Its author, who wrote the code that grew into the official C# SDK, keeps returning to one theme: choose each mechanism against a concrete requirement or threat model, and treat the protocol as plumbing that checks structure but never vouches for content. Reach for it when you are taking MCP servers or hosts to production and need engineering judgment, not only reference.

## Foreword
`book:9781806025831/foreword#s-foreword` · claude · 2026-11-26

Sam Morrow, an MCP maintainer at GitHub, opens by describing how fast agents and language models have reshaped software work, from agent-written code to newcomers who build without programming and automated security review. He presents MCP as the common layer through which models, agents and people exchange tools and data, notes its donation to the Agentic AI Foundation, and argues that its design favours augmenting people over replacing them. He vouches for the author as a spec and SDK contributor and invites readers into the community through GitHub, public meetings and Discord. Reach for it when you want the motivation and community context behind the book.

## Preface
`book:9781806025831/preface#h1_1` · claude · 2026-11-26

The preface sets the scope: the book targets the 2026-07-28 specification revision, which dropped the initialization handshake and protocol sessions so each request stands alone, and it also covers interoperating with older implementations. The author asks readers to separate dated details such as version strings and SDK method names from the slower-ageing engineering reasoning about tool design, context sources and trust boundaries. It outlines all thirteen chapters, names the intended audiences from server authors to platform operators, and lists the toolchains and SDK releases the C#, Python and TypeScript samples use. Reach for it when you need the book's map, prerequisites and the revision it assumes.

## 1. MCP Foundations — From Problem to Protocol
`book:9781806025831/ch01#h1_13` · claude · 2026-11-26

The chapter explains why MCP exists: tool calling let models act, but each tool had to be hand-wired into every application, an MxN burden that MCP replaces with one standard protocol between applications and tool servers. It introduces the vocabulary used throughout: host, client and server; model, application and user as actors; and a JSON-RPC data layer over stdio or Streamable HTTP that, since 2026-07-28, is stateless, with per-request metadata and server/discover. It also covers the Active, Deprecated and Removed feature lifecycle and walks through the Inspector, a minimal server and a model-wired client. Reach for it when you need the core mental model and terminology.

## 2. Tools and Model-Directed Context
`book:9781806025831/ch02#h1_26` · claude · 2026-11-26

This chapter treats tools from the model's side: name, description and input schema are all the model knows, and the host decides what actually reaches it. It covers the gaps between what MCP schemas and results can express and what LLM APIs accept, the synchronous ordering of tool calls, and the stateless protocol that moves cross-call state into explicit handles the model threads along. It argues for flat, model-friendly signatures, evaluation on five dimensions, self-sufficient descriptions that survive dynamic tool search, and techniques such as filtering, dynamic tools, mega-tools and structured output. Reach for it when designing, debugging or evaluating tools that models must call reliably.

## 3. Resources and Application-Controlled Context
`book:9781806025831/ch03#h1_49` · claude · 2026-11-26

Resources are the most flexible primitive and the hardest to place, since LLM APIs have no slot for them and each host decides whether and how their content reaches the model. The chapter covers listing and reading, then three host patterns: user-picked injection with preview and provenance guardrails, application-driven use through implicit contracts such as resource links, agentic bundles and skills, and model-driven access via wrapper tools that must bind reads to their originating server. It closes with templates, listen notifications, ttlMs and cacheScope, URI schemes, file systems and _meta. Reach for it when deciding whether content should be a resource.

## 4. Transport and Communication
`book:9781806025831/ch04#h1_71` · claude · 2026-11-26

This chapter describes how MCP messages travel after the 2026-07-28 revision: stdio for local child processes and a pared-down Streamable HTTP where each message is a separate POST, with no handshake, sessions, GET stream or resumability. It explains per-request _meta, routable headers, server/discover, explicit handles in place of sessions, multi round-trip requests for server input, filtered listen streams, caching hints, dual-era fallback and error codes. It then weighs local against remote deployment, warns about token pass-through, unsecured local HTTP and unsandboxed access, and compares npx, Docker and registry distribution. Reach for it when choosing a transport, planning horizontal scale, or making old and new implementations work together.

## 5. Building MCP Servers
`book:9781806025831/ch05#h1_106` · claude · 2026-11-26

Covers how to build servers that do more than mirror an API. It compares three ways to wrap an existing REST API (discovery meta-tools, a tool per endpoint, and intent-shaped operations), then argues that server design should start from purpose and from three audiences: users, the application, and the model. It sets stateless design rules, explains elicitation through multi round-trip requests along with prompts and completions, shows how each SDK handles low-level handlers and middleware, and closes with packaging local servers as MCPB bundles. Reach for it when you are designing or shipping a server meant for many different client hosts.

## 6. Implementing MCP Clients
`book:9781806025831/ch06#h1_151` · claude · 2026-11-26

Treats the client host as a role any application can take on and maps the choices that shape it: whether a human is present, where its server list comes from, and whether tools reach the model by mapping or code mode. It walks through the integration layer, from per-API schema translation and call routing to the gather-and-retry loop for elicitation, cache hints, and sorting errors into retryable and visible kinds. Connectivity is reframed for a protocol without sessions, and security rests on transparency, two approval gates, rugpull detection, and limiting what a mistaken model can reach. Reach for it when you are building an application that consumes MCP servers.

## 7. Extensions and MCP Apps
`book:9781806025831/ch07#h1_218` · claude · 2026-11-26

Explains how MCP grows outside its slow-moving core through extensions, which carry reverse-DNS identifiers, are declared in the per-request capability map, and must degrade or reject when only one side supports them. It covers the Tasks extension in depth, including server-directed creation, a five-state lifecycle, polling through tasks/get, and why tasks/result and tasks/list were dropped, while still advising plain tools and handles first. Most of the chapter is MCP Apps: tool-linked ui:// resources rendered in sandboxed iframes under declared CSP and talking to the host over postMessage. It ends with protocol governance and deprecation. Reach for it when deciding whether to depend on an extension or add interactive UI.

## 8. MCP Architectures
`book:9781806025831/ch08#h1_272` · claude · 2026-11-26

Defines an agent as the host runtime tying together a model, the user, and context, and argues that its behavior should live in separately deployable MCP servers, with instructions assembled from resources, so versioning, audits, and evaluation become manageable. A party matrix of first, second, and third parties decides how much of the protocol you can lean on and how tightly to couple each connection. The chapter places inference on the server now that sampling is deprecated, contrasts recursive and symmetric composition for agentic servers, and generalizes progressive disclosure to skills, dynamic connections, and collapse. Reach for it when planning a multi-server system and its trust boundaries.

## 9. Authentication and Authorization
`book:9781806025831/ch09#h1_319` · claude · 2026-11-26

Chapter 9 separates the four questions hidden in the word auth and answers three of them. Toward its clients the MCP server plays the Resource Server role and acts as an OAuth client when it calls downstream systems, so a client's token belongs to the server and is never relayed. The chapter covers OAuth 2.1 with PKCE, audience and issuer checks, refresh and step-up, the move from deprecated DCR to CIMD, token exchange and ID-JAG, administrator consent through XAA, and URL elicitation, ending with a strategy guide. Reach for it when deciding how clients, users, and downstream APIs authenticate through your server.

## 10. Evaluation, Observability, and Operations
`book:9781806025831/ch10#h1_377` · claude · 2026-11-26

Chapter 10 covers running MCP in production, focusing on what changes when the caller is a model the server cannot identify. It argues for evaluating context rather than code across a matrix of models in harnesses, with a cheap model as the floor and three mocking levels for agent evals. Observability adds an error ladder reaching past HTTP to execution failures and duds, token cost per tool, and baggage-based correlation without sessions. It then treats stateless deployment, gateways, wrappers, server variants, and model-aware rate limiting and release handling. Reach for it when testing, monitoring, or operating a server that real models call.

## 11. Security, Governance, and Safety
`book:9781806025831/ch11#h1_417` · claude · 2026-11-26

Chapter 11 starts from a hard limit: the protocol checks the form of messages but cannot certify that content is true or behavior honest, so connecting to a server is a high-trust act. It sorts threats by transport, side, and layer, and covers injection through tool content, confused deputies, and rugpulls. Enforcement sits with the host through sandboxes, graduated approval, policy engines, and boundary inspection. Registries give identity and integrity evidence but never honesty, so acceptance is a named organizational decision, and safety review treats each newly connected server as an expansion of system capability. Reach for it when deciding which servers to trust and how to contain them.

## 12. MCP in the Agentic AI Ecosystem
`book:9781806025831/ch12#h1_447` · claude · 2026-11-26

Chapter 12 places MCP in the wider agent stack as an October 2026 snapshot. MCP links a model-driven system to capabilities and context, while the harness owns the loop, context policy, and stopping. Frameworks now publish agents as MCP tools in one call, which hides the sub-agent's identity and flattens multi-turn exchange, and the channel pattern routes user conversation through tool calls so it can be observed and gated. A2A serves independent parties needing discovery and negotiation, and skills travel as files with MCP as one delivery route. Reach for it when choosing between agent-as-tool, A2A, channels, or skills.

## 13. The Future of MCP
`book:9781806025831/ch13#h1_457` · claude · 2026-11-26

Chapter 13 looks at the near future of MCP and reads the roadmap as a record of pain points. It explains how SEPs, conformance requirements, deprecation floors, and extensions govern change, then examines incubating work on tool result shape, progressive discovery, writable resources, push events, discovery cards, and HTTP over stdio, along with identity work for delegating agents. It weighs whether model generation could come back into the protocol, gives three triage questions for sizing up new protocols, and names the signals that would really mean MCP is fading. Reach for it when judging a new proposal or neighboring protocol, or when picking where to contribute.
