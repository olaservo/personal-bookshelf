---
isbn: "9798341639553"
source_hash: 43875d4c9cbe396c8df688dc58d2bf6a19820c40e14c86aa1480b2974408c2d1
license: CC-BY-4.0 (this bundle only; the book is not ours to license)
---

# AI Agents with MCP
`book:9798341639553` · claude · 2026-09-23

A ground-up guide to the Model Context Protocol written against the 2026-07-28 specification and v2 of the Python SDK: what agents are and where MCP fits, then building clients (basic and advanced), servers (primitives, utilities, testing, security, sharing), transports at the wire level, and the wider ecosystem of registry, gateways, extensions, and the SEP process. Reach for it when writing or debugging an MCP client or server in Python, choosing a transport or deployment path, or looking for the current protocol's handling of sampling, elicitation, OAuth, or Tasks.

## Preface
`book:9798341639553/preface01.html#id1` · claude · 2026-09-23

States the book's aim (go beyond the docs to a working understanding of MCP architecture, SDK features, and building your own clients and servers), its baseline (fluent Python; written against the 2026-07-28 MCP specification and v2 of the Python SDK, with callbacks to earlier protocol versions), and the chapter plan: agents and MCP's place (ch. 1), MCP itself (ch. 2), clients (ch. 3-4), servers (ch. 5-7), transports (ch. 8), and the wider ecosystem (ch. 9). Also gives the code-download link and typographic conventions. Read it to learn which spec and SDK versions the code targets; skip otherwise.

## Conventions Used in This Book
`book:9798341639553/preface01.html#id199` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains the typographic scheme the book relies on, clarifying how italics, constant width, bold, and italic constant width each mark distinct kinds of content like new terms, code elements, literal input, and placeholder text. It also describes the icons used to flag tips, general notes, and warnings throughout the text. Reach for it when you need a quick refresher on what a particular font style or margin icon is meant to signal while reading.

## Using Code Examples
`book:9798341639553/preface01.html#id2` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains where to download the book's accompanying code and exercises, and outlines the publisher's policy on reusing them. It clarifies when permission is needed, such as selling examples or embedding large portions into documentation, versus everyday uses like citing snippets or running programs. It also notes appreciated attribution wording and contact points for technical support or permissions questions. Reach for it when you're unsure whether your intended use of the book's sample code requires explicit clearance.

## O’Reilly Online Learning
`book:9798341639553/preface01.html#id200` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section briefly introduces O'Reilly Media as a longtime provider of technology and business training, describing its network of experts who deliver knowledge through publications and a subscription-based learning platform. It notes the platform's live courses, learning paths, coding environments, and extensive catalog from many publishers, pointing readers to the company website for further details. Reach for it when you want to know what broader learning resources and platforms are available beyond this particular book.

## How to Contact Us
`book:9798341639553/preface01.html#id3` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section lists the publisher's contact details for questions or comments about the book, including mailing address, phone numbers, and support email. It also points readers to a dedicated web page for errata and updates, plus links to O'Reilly's general site, LinkedIn, and YouTube channel for further news. Reach for it when you need to report an error, ask a question, or find additional resources related to the book.

## Acknowledgments
`book:9798341639553/preface01.html#id201` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section conveys the author's personal gratitude toward family, mentors, editors, and technical reviewers who supported the demanding process of producing this book. It highlights the emotional toll of writing, the encouragement from loved ones, and the practical guidance from fellow authors and industry contacts, including feedback on the evolving MCP ecosystem. It closes with thanks directed at the reader themselves. Reach for it when you're curious about the people and relationships behind the book's creation rather than its technical content.

## 1. Agentic AI and MCP
`book:9798341639553/ch01.html#ch01` · claude · 2026-09-23

Book Chapter 1 is the orientation chapter: it traces the path from chat-only LLMs through RAG, ReAct, and OpenAI function calling to the augmented LLM, then defines an agent (using Anthropic's Building Effective Agents definition) as an LLM driving a reason-act-observe loop, and contrasts that with code-driven workflows such as prompt chaining, parallelization, routing, orchestrator-worker, and evaluator-optimizer. It surveys use cases (coding, research, customer service, product copilots), explains the M x N connector problem MCP reduces to M + N with a one-paragraph sketch of server, client, and transport, and briefly positions A2A, ACP, and Agent Network Protocol as complementary agent-to-agent protocols. Reach for it when you need vocabulary or a framing for agent versus workflow, or the standard argument for why MCP exists; skip it if you already know the agent loop and want protocol mechanics, which start in the next chapter.

## What Is an Agent, Anyway?
`book:9798341639553/ch01.html#id5` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section defines what counts as an agent, adopting Anthropic's framing of LLMs that direct their own tool use and control task execution. It walks through the reason-act-observe loop using a coding example, then contrasts true agentic behavior with agentic workflows like prompt chaining, parallelization, routing, orchestrator-worker, and evaluator-optimizer patterns, where code rather than the model dictates the path. Reach for it when you need a working definition of agent versus workflow before designing or discussing an AI system's control flow.

## How Are Agents Used in Generative AI?
`book:9798341639553/ch01.html#id6` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains that agents look identical to ordinary chatbots from a user's perspective, but under the hood they can take actions, invoke tools, and interact with external systems rather than merely generating text. It highlights capabilities like memory across multiple users, autonomous web research, task parallelization, and coordination with other agents, distinguishing agentic behavior from standard LLM responses. Reach for it when you want a plain-language explanation of what practically distinguishes an agent from a regular conversational LLM.

## What Do Agents Enable in Generative AI?
`book:9798341639553/ch01.html#id7` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how agents move generative AI beyond static, training-frozen chat interactions by giving models retrieval, tools, and memory layered onto the agent loop. It contrasts earlier approaches like RAG and fine-tuning with agentic capabilities such as autonomous decision-making, calling deterministic code, coordinating with other agents, and reaching external APIs and the web. These combined augmentations are framed as reshaping what's possible with generative systems. Reach for it when you want a conceptual overview of why agents represent a leap beyond plain LLM chatbots.

## Examples and Use Cases for Agents
`book:9798341639553/ch01.html#id8` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys practical applications of agentic AI, walking through coding assistants, research agents, customer service bots, and embedded software copilots, noting representative products and their underlying architectures. It also gestures toward more unusual applications, from art installations to persistent AI personalities and embodied agents, illustrating the breadth of possibility. Reach for it when you want concrete examples grounding what agents actually do before diving into MCP's technical details.

## The Model Context Protocol’s Role in Agentic AI
`book:9798341639553/ch01.html#id9` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains the problem MCP was designed to solve: before its existence, connecting multiple LLMs to multiple tools required a separate custom connector for each pairing, creating an M × N explosion of redundant, bug-prone integrations. It describes how MCP, drawing on ideas from the Language Server Protocol, introduces a shared interface so models and tools each need only one connector, reducing complexity to M + N. It also briefly introduces MCP's core pieces—server, client, and transport. Reach for it when you want to understand why MCP exists and how it simplifies connecting AI models to external tools.

## Other Protocols in Agentic AI
`book:9798341639553/ch01.html#id10` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys emerging protocols beyond MCP that address agent-to-agent communication rather than tool access, including Google's A2A, the RESTful ACP, and China's Agent Network Protocol with its built-in identity and encryption features. It contrasts MCP's role of linking agents into the existing web of tools and data with these newer protocols' goal of building a separate web of interconnected agents. The author frames these as complementary pieces of a broader future agentic tech stack. Reach for it when you want context on how MCP relates to competing or complementary agent-communication standards.

## Summary
`book:9798341639553/ch01.html#id202` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap defines AI agents as autonomous software that uses tools to act on their environment, spanning coding assistants, customer service bots, and beyond. It highlights how MCP separates tools from agents, turning a costly many-to-many connector problem into a simpler additive one, and briefly contrasts MCP with rival protocols like A2A and ACP. Reach for it when you want a quick refresher on the chapter's core ideas before moving into the protocol details in Chapter 2.

## 2. An Introduction to the Model Context Protocol
`book:9798341639553/ch02.html#ch02` · claude · 2026-09-23

Book chapter 2 traces MCP from its origin as an LSP-inspired fix for the M x N integration problem inside Anthropic through its donation to the Agentic AI Foundation, then sets out the problems it targets (integration, distribution, two-way communication) and illustrates them with developer, SaaS provider, and team lead use cases. The second half is an architecture tour: host application versus MCP client, the client-side features (sampling, roots, elicitation, with sampling and roots noted as deprecating), the server primitives (tools, resources, prompts) plus completions, logging, and pagination, transports and JSON-RPC message types, and the connection lifecycle before and after the 2026-07-28 stateless specification. Sidebars cover the MCP versus CLI versus agent skills debate and a warning against wrapping REST endpoints one-to-one as tools. Read it for orientation on vocabulary and component boundaries before the client, server, and transport chapters, or when you need a quick argument for why MCP over ad hoc integrations; skip it if you already know the primitives and want code.

## The Genesis of MCP
`book:9798341639553/ch02.html#the-genesis-of-mcp` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section traces MCP's origin to Anthropic engineer David Soria Parra's frustration with manual copy-pasting between Claude Desktop and code editors, and how his LSP experience inspired a protocol solving the M×N integration problem. It describes early internal hackathon adoption, rapid public release, ecosystem growth complete with community forums and some security growing pains, and situates MCP as protocol-agnostic, akin to LSP rather than REST, now stewarded by the Linux Foundation. Reach for it when you want background on why MCP was created and how its design philosophy and governance emerged.

## The Problems MCP Addresses
`book:9798341639553/ch02.html#id13` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains the underlying motivations behind MCP beyond its origin story, focusing on how scattered, application-specific integrations create the M × N scaling problem across models and tools. It describes how MCP's server architecture offers a universal interface for discovery and use, enables easy distribution and sharing of tools across teams, and relies on bidirectional communication via transports like Streamable HTTP and stdio. Reach for it when you want to understand why MCP exists architecturally, not just how it was invented.

## Real-World Examples of MCP
`book:9798341639553/ch02.html#id17` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys MCP's fast-growing adoption, citing community metrics, GitHub activity, and early backing from tools like Claude Desktop, Cursor, and Zed to explain its momentum. It also weighs MCP against alternatives such as CLI tools and agent skills, then walks through concrete use cases spanning individual developers, SaaS providers, and team leads managing tickets. Reach for it when you want evidence of MCP's real-world traction and guidance on choosing between MCP servers, CLIs, or skills for a given scenario.

## The Architecture of MCP
`book:9798341639553/ch02.html#id20` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section lays out MCP's client/server design, tracing its debt to the Language Server Protocol and comparing the two models. It walks through the main pieces—host applications, clients, servers, and transports—explaining what each does and how messages, capabilities, and connection phases flow between them. It also touches on building blocks like tools, resources, and prompts, plus supporting utilities and developer tooling such as SDKs and MCP Inspector. Reach for it when you need a conceptual map of how MCP's components fit together before diving into implementation details in later chapters.

## Summary
`book:9798341639553/ch02.html#id203` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together MCP's origin story, its motivating problems around tool integration, distribution, and communication, and several concrete use cases spanning IDE extensions, service integrations, and ticket management. It also revisits the protocol's LSP-inspired architecture, highlighting clients, servers, and transports as the foundation for upcoming chapters. Reach for it when you want a quick refresher on why MCP exists and how its pieces fit together before diving into implementation details.

## 3. Making an Intelligent Application Agentic with MCP Clients
`book:9798341639553/ch03.html#ch03` · claude · 2026-09-23

Builds an MCP client in Python from scratch: a bare CLI chatbot host that only calls an LLM, then an MCPClient wrapper class around the SDK's Client with connect and disconnect methods for both stdio (subprocess plus AsyncExitStack) and Streamable HTTP (optional httpx client for auth headers), usable as an async context manager. It then walks through discovering and using each primitive, wrapping list_tools and call_tool with connection guards, logging, progress callbacks and per-content-type handling, feeding tools into an Anthropic tool-use loop, selecting and injecting resources into context with an LLM-based picker, and collecting arguments for server prompts and inserting them into the conversation. Open it when you are adding MCP support to your own application (chatbot, IDE, agent framework) rather than writing a server, or when you need to see how MCPError handling, transport choice, and the tools/resources/prompts discovery-then-use flow fit into an agent loop.

## Introducing the Host Application
`book:9798341639553/ch03.html#id26` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section defines what a host application is within MCP: any program, from a minimal script to a full IDE, that manages one or more MCP clients while communicating with a tool-calling-capable LLM. It walks through a bare-bones Python example using Anthropic's Claude, explaining imports, environment variable handling for API keys, the input loop, and how messages are sent and displayed. It also warns against committing .env files containing secrets to version control. Reach for it when you need a minimal working template for building an LLM-driven host before adding MCP client connections.

## Designing Your First Client
`book:9798341639553/ch03.html#id27` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces the client as the core bridge between an application, its LLM, and MCP servers, outlining which server capabilities—tools, prompts, resources, sampling, roots, and more—a client may choose to support. It explains the rationale for wrapping the SDK's Client class in a custom wrapper for greater flexibility, and sketches a minimal MCPClient skeleton with connect, disconnect, list-tools, and use-tool methods to begin building tool support. Reach for it when you're starting to architect your own MCP client class and need guidance on required methods, naming, and design tradeoffs.

## Initializing the Client and Connecting to a Server
`book:9798341639553/ch03.html#id128` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through building an MCPClient class capable of connecting to servers over both stdio and Streamable HTTP transports. It details constructing the client, implementing connect() and disconnect() methods for each transport, handling exit stacks for resource cleanup, and supporting custom headers for authentication. It closes with a worked example wiring the stdio client into a simple chatbot that talks to a calculator MCP server. Reach for it when you need working code and explanation for establishing, managing, and tearing down connections between an MCP client and either a locally run or remote server.

## Interacting with MCP Server Capabilities
`book:9798341639553/ch03.html#id30` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through how a client discovers and invokes the three core MCP primitives—tools, resources, and prompts—via consistent list/use method pairs on the Client object, plus handling notifications, caching, and disconnects. It shows concrete Python wrapper implementations (get_available_tools, use_tool, get_resource, load_prompt) and how an Agent class weaves these into a chat loop, including LLM-driven resource selection and user-selected dynamic prompts. It also covers error codes, retry strategies, and progress callbacks for long-running tool calls. Reach for it when you're building or debugging the client-side code that discovers, wraps, and invokes an MCP server's tools, resources, or prompts within an agentic chat application.

## Summary
`book:9798341639553/ch03.html#id204` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section wraps up the chapter by recapping how a working MCP client came together. It revisits building a CLI chatbot host to exercise the code, the philosophy of wrapping native server calls inside a client class for custom pre- and postprocessing, and the mechanics of connecting to both stdio and Streamable HTTP servers. It also reviews implementing list-and-use functions for tools, resources, and prompts, plus the application code tying them together. Reach for it when you want a quick refresher on everything covered before moving to the next chapter.

## 4. MCP Clients: Advanced Use and Best Practices
`book:9798341639553/ch04.html#ch04` · claude · 2026-09-23

Covers the client side of MCP beyond basic tool calls: implementing the three client-provided capabilities (sampling, roots, elicitations) as Python SDK callbacks, including the Multi Round-Trip Request pattern that replaced server-initiated requests in the 2026-07-28 spec, then connecting to OAuth-protected remote servers with OAuthClientProvider and CIMD or dynamic client registration. It goes on to translating tool definitions for non-Anthropic model APIs, resolving server connection settings from the MCP Registry by name, managing several servers at once with ClientSessionGroup, and three context-engineering patterns for large tool lists (rebuilding the list every turn with a cached Client, a search_tools meta-tool, and code-mode execution against stubs). It closes with client best practices for security (HITL consent, prompt injection via tool definitions, namespacing, pinning local servers), retry-over-resume connection handling with listen() and SubscriptionLost, pagination, and TTL caching. Open it when a client must let servers ask for LLM completions or user input, needs OAuth against a remote server, juggles many tools or servers, or must recover cleanly from dropped connections.

## Providing MCP Client Capabilities
`book:9798341639553/ch04.html#id35` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how MCP clients grant capabilities back to connected servers through callback functions, covering sampling (letting servers request LLM completions), roots (declaring filesystem access boundaries), and elicitations (letting servers ask users for information). It walks through implementing each callback protocol, registering them with the Client constructor, and the Multi Round-Trip Requests pattern that replaced legacy server-initiated requests, alongside security and human-in-the-loop guidance for each capability. Reach for it when you need to implement client-side callbacks so your MCP client can safely expose sampling, roots, or elicitation support to a connected server.

## Authorizing to Remote Servers with OAuth
`book:9798341639553/ch04.html#authorizing_oauth` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how MCP clients authenticate against protected servers using OAuth 2.1, describing the roles of authorization and resource servers, dynamic client registration versus Client ID Metadata Documents, and how token issuance and validation work. It then walks through the Python SDK's OAuthClientProvider, showing how to configure metadata, storage, and redirect/callback handlers, and how connect() accepts an auth parameter to trigger the flow automatically. Reach for it when you need to implement authorization for an MCP client connecting to an access-controlled remote server.

## Supporting Multiple Models
`book:9798341639553/ch04.html#id40` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how to keep an MCP-based application from being locked into one LLM provider. It introduces an InternalTool class that wraps MCP objects and offers translation methods for different model families, such as translate_to_openai and translate_to_anthropic. The client's get_available_tools method returns these internal objects, letting the host application choose and convert formats without touching client code, further decoupling client from host. Reach for it when you need your client to work across multiple model providers instead of being hardcoded to one.

## Discovering Servers with MCP Registry
`book:9798341639553/ch04.html#id41` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces the MCP Registry, a centralized catalog launched in 2025 where server developers publish their offerings and clients can look them up. It walks through building a resolve_server() helper that queries the registry's API by server name and returns either a URL for remote servers or command and arguments for stdio-based ones, easing manual configuration. It also notes limitations of the example and touches on trust via reverse-DNS naming and version pinning concerns. Reach for it when you need to dynamically locate and connect to MCP servers rather than hardcoding their connection details.

## Using Multiple Servers
`book:9798341639553/ch04.html#using_multiple_servers` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how a single client can manage several concurrent server connections through the SDK's ClientSessionGroup class, which aggregates tools, resources, and prompts across connections into unified properties. It walks through refactoring a client to use connect_to_server, call_tool, and disconnect_from_server against the group rather than a single session, noting that primitive names must stay unique and collisions can be avoided via a component_name_hook. It also notes the group relies on the older handshake protocol rather than handshakeless connections. Reach for it when you need one client to coordinate tools and resources from multiple MCP servers simultaneously.

## Optimizing Your Tool List with Context Engineering
`book:9798341639553/ch04.html#id129` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section addresses how bloated tool lists consume excessive tokens and offers strategies to shrink that footprint. It walks through rebuilding tool lists each turn with client-side caching, using a lightweight search tool to inject only relevant definitions on demand, and finally executing model-written code against typed stubs inside a sandbox so intermediate results and tool schemas never clutter the context window. Each approach trades complexity for progressively larger context savings. Reach for it when your agent connects to many tools or servers and you need to trim token usage without sacrificing access to needed functionality.

## Following Best Practices
`book:9798341639553/ch04.html#id205` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section outlines practical guidance for building resilient MCP clients, organized around three themes: security, connection handling, and user experience. It covers authenticating and sandboxing untrusted servers, treating the client as a trust boundary against prompt injection, recovering from dropped stdio and HTTP connections through retry rather than resumption, handling subscription loss, and improving perceived performance through pagination, caching, and clear error messaging. Reach for it when you're implementing or auditing a production MCP client and need concrete patterns for authentication, reconnection logic, or responsive user-facing behavior.

## Summary
`book:9798341639553/ch04.html#id206` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together the chapter's advanced client techniques: handling sampling, roots, and elicitations with graceful deprecation, securing connections via OAuth 2.1, building model translation layers, querying the MCP Registry for canonical server data, managing multiple servers through ClientSessionGroup, controlling context window usage, and applying security and UX best practices. Reach for it when you want a quick refresher on everything needed to build robust, production-ready MCP clients before moving into server-side topics.

## 5. Building MCP Servers: Providing Tools, Prompts, and Resources to Applications
`book:9798341639553/ch05.html#ch05` · claude · 2026-09-23

Builds an MCP server in Python from scratch: what servers are for, stdio versus Streamable HTTP transports, and the two Python SDK styles, the decorator-based MCPServer (formerly FastMCP) and the low-level Server API with hand-written list and call handlers, JSON schemas, and a lifespan context manager. Most of the chapter is the three primitives on MCPServer: tools (naming and namespacing, structured output inferred from type hints, annotations, list-changed notifications, and choosing between a plain exception the model can retry and an MCPError), prompts (string, UserMessage, AssistantMessage, and multiturn returns plus prompt-engineering basics), and resources (URI schemes, templates, annotations, and serving large files by URL indirection or chunked templates). It also argues against autogenerating servers from REST APIs, favoring a small set of end-to-end tools designed from agent stories. Open it when writing your first Python server or deciding how to shape a tool, prompt, or resource; utilities, security, elicitation, and sampling are left to later chapters.

## Servers, What Are They Good For?
`book:9798341639553/ch05.html#id46` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains why MCP servers matter, describing how they package tools, prompts, and resources so applications gain new capabilities without hardcoding them. It clarifies who controls each primitive—models invoke tools, applications manage resources, users trigger prompts—and notes that these conventions aren't strictly enforced. It also highlights servers' role in solving distribution, letting experts build reusable, shareable integrations instead of every app reimplementing them, and mentions MCP Inspector as a testing tool. Reach for it when you want a conceptual grounding in server design principles before building your own MCP server.

## Connecting Servers to Applications via Transports
`book:9798341639553/ch05.html#id47` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how MCP servers exchange JSON-RPC messages with client applications through transports, contrasting stdio for local subprocess communication with Streamable HTTP for remote access over a single POST endpoint, optionally upgraded to SSE streaming for long tasks and subscriptions. It also touches on running HTTP locally for testing, and the necessity of OAuth-based authorization plus vigilance against threats like session hijacking and tool poisoning when exposing servers remotely. Reach for it when deciding which transport mechanism to implement or debug while building and deploying your own MCP server.

## Building Servers with the Python SDK
`book:9798341639553/ch05.html#id48` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section contrasts the two ways of building MCP servers in Python: the streamlined, decorator-based MCPServer (formerly FastMCP) and the more verbose, manually wired low-level Server API. It walks through instantiating and running each, defining tools with input and output schemas, routing multiple tool calls, and managing server lifespan and shared context. It also warns against naively autogenerating servers from REST APIs, since granular endpoints hurt agent tool-choice accuracy and inflate token costs, recommending instead curated, intent-based "agent stories." Reach for it when you're deciding which SDK approach to use for a new MCP server, need low-level control over tool listing, structured outputs, or lifespan management, or want guidance on avoiding poorly designed autogenerated tool sets.

## Using Server Primitives: Tools, Prompts, and Resources
`book:9798341639553/ch05.html#server_primitives` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through implementing the three MCP server building blocks in Python using MCPServer and its decorators. It covers writing and running a minimal server, designing and documenting tools with structured output and error handling, crafting system and multiturn prompts with prefilling, and exposing static or templated resources including strategies for serving large files and subscriptions. Reach for it when you're implementing or debugging an MCP server's tools, prompts, or resources and need concrete decorator syntax, design guidance, or protocol message flows.

## Summary
`book:9798341639553/ch05.html#id207` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing section recaps the chapter's introduction to MCP servers, reviewing server roles, connection options, and the two SDK approaches for building them—MCPServer and the low-level API. It reiterates how tools, prompts, and resources are designed, exposed, and exchanged between client and server, including inventive usage patterns worth borrowing. It also previews upcoming topics like completions, logging, elicitations, sampling, and roots. Reach for it when you want a quick refresher on the chapter's core concepts before moving into more advanced server development details.

## 6. Building MCP Servers: Advanced Use with Utilities and Integrating Client Capabilities
`book:9798341639553/ch06.html#ch06` · claude · 2026-09-23

Covers the Python MCP SDK features beyond basic tools, prompts, and resources: the server utilities (completions for prompt and resource-template arguments, server icons, the Context object and its server, session, and request sub-objects, in-protocol logging, progress notifications, manual list-changed notifications, and low-level-server pagination for list operations) and the client-provided capabilities requested through the SDK resolver mechanism (elicitations in form and URL mode, sampling with model preferences, roots with path validation, and request cancellation). Each section notes how the 2026-07-28 spec revision changed things, including the deprecation of protocol logging, sampling, and roots, and the shift to subscriptions/listen streams and return-and-retry resolver flows. Open it when a server needs to ask the user a question, report progress on a long tool call, autocomplete prompt arguments, announce that its tool or prompt list changed, or handle cancellation and version-dependent client behavior; skip it if all you need is a plain tool server.

## Using Server Utilities
`book:9798341639553/ch06.html#id62` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through the MCP server utilities available to developers: completions for autocomplete suggestions on prompts and resource templates, the SDK's context object for accessing server, session, and request data, logging, progress notifications, manual list-change notifications, and pagination for large list responses. Extensive code examples show handler signatures, decorators, and best practices like rate limiting, cursor design, and backward-compatible notification calls. Reach for it when you need to implement autocompletion, expose server/session/request metadata, emit logs or progress updates, notify clients of primitive changes, or paginate large tool, resource, or prompt lists in a custom MCP server.

## Using Client-Provided Capabilities
`book:9798341639553/ch06.html#id142` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how MCP servers can draw on capabilities that clients optionally expose: eliciting structured input from users, requesting sampling from the client's language model, and consulting filesystem roots, plus handling client-initiated cancellations. It walks through detecting whether a connected client actually supports a given capability, using the SDK's resolver mechanism to request these capabilities cleanly, and processing user consent, model preferences, and root boundaries with working code examples. It also covers how cancellation notifications differ across transports and spec versions, and how servers should clean up gracefully mid-operation. Reach for it when you're implementing tool logic that needs to gather user input, borrow the client's LLM, respect filesystem boundaries, or respond correctly to a user cancelling a long-running request.

## Summary
`book:9798341639553/ch06.html#id208` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together the chapter's coverage of server-side utilities—autocompletion, contextual session data, change notifications, paginated responses, and progress updates—alongside client-supplied features like elicitation, sampling, filesystem roots, and cancellation of ongoing operations. It also previews upcoming material on testing, evaluating, securing, and deploying MCP servers. Reach for it when you want a quick refresher on which advanced MCP server and client capabilities were introduced before moving into deployment-related topics.

## 7. Testing, Securing, and Sharing Your MCP Server
`book:9798341639553/ch07.html#ch07` · claude · 2026-09-23

Covers the back half of the MCP server lifecycle in Python: an Inspector-driven debug loop (including the Sampling, Elicitations, Roots, and Auth views), unit and integration tests, and tool-choice and prompt evaluations with a sample Anthropic API scoring script plus pointers to Promptfoo, mcp-eval, and mcp-evals. The security section catalogs injection, path traversal, access control, DoS, token pass-through, and confused deputy vulnerabilities, then organizes mitigations into three layers (sandboxing with Docker, OAuth 2.1 via TokenVerifier and AuthSettings, RBAC and MCP gateways, observability and supply-chain scanning) and explains the Lethal Trifecta and MCP Colors frameworks with the 2025 GitHub MCP server attack as the worked example. The sharing section covers MCPB bundles, stateless Streamable HTTP with json_response, mounting under Starlette with uvicorn, Dockerfiles for local and remote servers, and publishing to the official MCP registry with mcp-publisher. Reach for it when a server is functionally done and you need to test it, harden it for remote multitenant use, or ship it.

## Testing Your Server
`book:9798341639553/ch07.html#id143` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how to verify that an MCP server's code behaves correctly, distinguishing manual debugging with MCP Inspector from automated unit and integration testing, and touching on Claude Desktop as a real-world client for integration checks. It walks through a practical build-test-iterate loop, covering sampling, elicitation, roots, and auth views, plus advice on choosing how much testing effort fits your project's risk level. It also notes where model-focused evaluations differ from correctness testing. Reach for it when you're setting up a development and debugging workflow for a new server, deciding what to test manually versus automatically, or troubleshooting sampling, elicitation, roots, or authentication behavior before deployment.

## Performing Evaluations
`book:9798341639553/ch07.html#id77` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section adapts the machine-learning notion of evaluations to MCP server development, explaining that since you control tool and prompt design rather than model training, evaluations focus on accuracy, cost, and tool-choice correctness across multiple models. It walks through practical techniques, including string checks, LLM-as-a-judge rubrics, error analysis, a sample scoring script for tool calls, and dedicated MCP evaluation frameworks like mcp-eval and mcp-evals. Reach for it when you need to decide what metrics matter and how to systematically test your server's prompts, tools, and sampling behavior before or after deployment.

## Keeping Your Server Secure
`book:9798341639553/ch07.html#server_security` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section catalogs the vulnerabilities that threaten MCP servers, from classic injection and access-control flaws to MCP-specific issues like token pass-through and the confused deputy problem, and pairs each with concrete mitigations. It then builds a layered defense model covering sandboxing, OAuth-based access control, and operational monitoring, before introducing conceptual frameworks like the Lethal Trifecta and MCP Colors for reasoning about tool combinations that create risk. Reach for it when you're designing or auditing an MCP server's security posture and need practical guidance on preventing prompt injection, path traversal, unauthorized access, or data exfiltration.

## Sharing Your Server
`book:9798341639553/ch07.html#sharing_your_server` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through the practical mechanics of distributing an MCP server once it's built. It contrasts local delivery methods—sharing code with setup instructions or packaging everything into a single MCPB bundle—with remote deployment, which requires Streamable HTTP transport, stateless configuration options, and optionally an ASGI framework like Starlette mounted behind Uvicorn. It also covers containerizing the server with Docker and publishing it to the emerging MCP server registry via mcp-publisher, including ownership verification steps. Reach for it when you've finished building and securing a server and need concrete steps for packaging, deploying, or registering it so others can actually install and use it.

## Summary
`book:9798341639553/ch07.html#id210` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together the chapter's coverage of validating, hardening, and distributing an MCP server. It revisits debugging with MCP Inspector, unit and integration testing, relevant evaluation approaches, and security architecture against common vulnerabilities. It also recaps distribution paths, from GitHub-based stdio setups to remote deployment via Starlette and Docker, while previewing the upcoming discussion of transports. Reach for it when you want a quick refresher on the chapter's testing, security, and deployment topics before moving into transport mechanics.

## 8. Connecting Clients and Servers: MCP Transports
`book:9798341639553/ch08.html#ch08` · claude · 2026-09-23

A layered walkthrough of how MCP messages actually travel: the JSON-RPC message types (request, result, error, notification, including progress and cancellation), which error codes belong to which layer, content blocks and resource links for binary data, then the Python SDK dispatcher behind ClientSession and ServerSession (pending-request registry, per-request cancel scopes, connection-closed fan-out), and finally code-level tours of the stdio and Streamable HTTP transports under the 2026-07-28 stateless revision plus a short note on the deprecated SSE transport. It closes with the six-step contract a custom transport must satisfy to hand anyio read and write streams to a session, a per-transport threat model (subprocess trust and secrets for stdio; TLS, per-request auth, localhost binding and Origin checks for HTTP), and a decision table for stdio versus Streamable HTTP. Reach for it when a connection hangs or misbehaves and you need to reason at the wire level, when writing a custom transport such as gRPC or WebSocket, or when deciding how a server should be exposed for production.

## The Foundation of MCP Transports: Messaging with JSON-RPC
`book:9798341639553/ch08.html#id92` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how JSON-RPC underlies every MCP exchange, detailing the request, response, error, and notification message formats along with MCP's deviations from the base spec, such as mandatory nonnull IDs and dropped batching support. It also walks through progress and cancellation notifications, error codes, and how binary data and large payloads are handled via Base64 encoding or resource links. Examples illustrate tool calls, structured results, and error propagation across transport, protocol, and application layers. Reach for it when you need to understand or debug the exact wire format of messages passing between an MCP client and server, including how errors, progress updates, cancellations, or binary resources are structured and transmitted.

## The Session Objects
`book:9798341639553/ch08.html#the_session_object` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how ClientSession and ServerSession objects sit between application code and the transport, serializing outgoing calls and deframing incoming bytes. It traces a tool-call request end to end, then details the dispatcher's routing of requests, notifications, responses, and errors, including in-flight tracking, cancellation, and cleanup when a connection closes. It also shows concrete SDK code implementing dispatch and error handling. Reach for it when you need to understand how messages actually travel between session objects and transports, or debug dispatcher behavior, cancellation, or connection-closing logic.

## Transports: Built-in and Custom
`book:9798341639553/ch08.html#transports-built-in-and-custom` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains the transport layer’s job in MCP: carrying JSON-RPC messages between client and server, establishing connections, and framing individual messages. It contrasts stdio, Streamable HTTP, and legacy SSE, walking through connection setup, sending and receiving, disconnection, and the implicit contract custom transports must satisfy. It closes with security concerns specific to each transport and guidance on choosing between them for development versus production. Reach for it when you need to understand how a chosen transport actually moves messages under the hood, troubleshoot connection or framing issues, implement a custom transport, or decide whether stdio or Streamable HTTP suits your deployment.

## Summary
`book:9798341639553/ch08.html#id211` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section recaps the chapter's layered look at MCP transports, moving from message types like requests and responses, through session objects that hide wire-level details from client and server code, down to concrete transports such as stdio, Streamable HTTP, and SSE. It also restates the required contract between transports and sessions for custom implementations, plus guidance for choosing a suitable transport. Reach for it when you want a quick refresher on how MCP's messaging, sessions, and transport choices fit together.

## 9. Wrapping Up: Tools to Help You Build, MCP Extensions, and Contributing to MCP
`book:9798341639553/ch09.html#ch09` · claude · 2026-09-23

Closing chapter that surveys the ecosystem around MCP rather than the protocol itself: the official MCP registry and its subregistry model, enterprise governance tools and gateways (MintMCP, Arcade Cloud, Prefect Horizon, Cloudflare MCP portals, IBM ContextForge, Anthropic MCP tunnels), Cloudflare's Code Mode for cutting tool-schema token cost, the FastMCP and arcade-mcp frameworks, and MCP Inspector versus MCPJam for testing. It then covers the four official extensions (MCP Apps, OAuth Client Credentials, Enterprise-Managed Authorization, and MCP Tasks with its taskId polling state machine), walks through the SEP process for proposing spec changes including tracks, required sections, sponsorship, and conformance tests, and ends with the roadmap and Skills Over MCP. Reach for it when choosing deployment, gateway, or testing tooling for a production MCP server, when deciding whether an extension like Tasks or Apps fits your use case, or when you want to submit a SEP and need the process laid out.

## Tools to Help You Build
`book:9798341639553/ch09.html#id212` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys the ecosystem of supplementary tools that have emerged around MCP to ease server discovery, governance, deployment, and efficient tool use, alongside frameworks and testing utilities. It covers the MCP registry and subregistry model, all-in-one governance platforms and gateways, secure tunneling, Code Mode's approach to reducing token overhead through sandboxed code execution, alternative frameworks like FastMCP and arcade-mcp, and testing tools such as MCP Inspector and MCPJam. Reach for it when you need to choose supporting infrastructure or tooling for discovering, securing, scaling, or validating MCP servers and clients beyond the core protocol itself.

## MCP Extensions
`book:9798341639553/ch09.html#mcp_extensions` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces the extension mechanism that lets developers add optional capabilities to MCP beyond the core spec, identified via vendor/name pairs, and walks through the four official extensions currently available. It explains MCP Apps for rendering sandboxed UI components from servers, the Auth Extensions covering machine-to-machine and enterprise identity provider scenarios, and MCP Tasks for handling long-running, asynchronous tool calls through a durable polling-based state machine. Reach for it when you need to understand how MCP supports richer UIs, non-standard authorization flows, or resilient async job execution beyond the base protocol.

## Contributing to MCP
`book:9798341639553/ch09.html#id123` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through the formal process for proposing changes to the protocol itself via Specification Enhancement Proposals, now governed under the Agentic AI Foundation. It explains when an SEP is warranted versus a simple bug fix, the four available tracks, required document structure, and the lifecycle from pull request through sponsor review to final acceptance and conformance testing. It closes by noting other contribution paths like SDKs, documentation, and community discussion groups. Reach for it when you want to propose a protocol change, understand SEP requirements, or find other ways to get involved in MCP's development community.

## What Comes Next For MCP?
`book:9798341639553/ch09.html#id124` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section looks ahead at MCP's evolving direction, highlighting the experimental Skills Over MCP proposal that would let servers share orchestration know-how rather than just tools. It also summarizes the official roadmap's priority areas—transport and security, agent communication, governance, and enterprise readiness—plus emerging lower-priority interests like event-driven updates and authorization improvements that could spawn new working groups. Reach for it when you want to understand where MCP development is headed and how you might get involved in shaping upcoming proposals.

## A Refresher on Decorators
`book:9798341639553/app01.html#appendix` · claude · 2026-09-23

A two-page appendix on Python decorators: functions as first-class objects, the wrapper-inside-decorator pattern, and how the Python MCP SDK's tool decorator uses it (in v2 the high-level decorator just calls add_tool on the server, registering a Tool object with a ToolManager whose run method handles argument and output validation; pre-v2 low-level servers used decorators like call_tool, now replaced by handler parameters on the constructor). Reach for it if a decorator in the SDK's server code is confusing; it points to Real Python's decorator primer for more.
