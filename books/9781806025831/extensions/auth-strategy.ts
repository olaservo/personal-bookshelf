// auth_strategy: how clients authenticate to an MCP server and how the server reaches downstream
// systems, from MCP Engineering Handbook (Peder Holdgaard Pedersen, 2026) ch. 9, section 9.7.5 and
// the sections it draws on. The author offers this as his own opinionated path. The wording is ours.

import { z } from "zod";
import type { Extension } from "../../../data/bundle.js";

const CHOOSE = "book:9781806025831/ch09#h2_374";
const FAILURES = "book:9781806025831/ch09#h2_375";
const PASSTHROUGH = "book:9781806025831/ch09#h2_336";
const CIMD = "book:9781806025831/ch09#h2_340";
const EXCHANGE = "book:9781806025831/ch09#h2_349";
const IDJAG = "book:9781806025831/ch09#h2_350";
const URL_ELICIT = "book:9781806025831/ch09#h2_362";

const yesNo = z.enum(["no", "yes"]);
const input = z.object({
  deployment: z.enum(["local stdio, single user", "internal network, known clients, low sensitivity", "remote or beyond a trust boundary"]),
  prototype: yesNo,
  userPresent: yesNo,
  enterpriseSso: yesNo,
  mixedClients: yesNo,
  downstream: z.enum(["none", "same IdP or exchange configured", "another organization's IdP", "OAuth, no exchange set up", "needs a browser step", "PAT or API key only", "no OAuth at all"]),
});

export default {
  name: "auth_strategy",
  title: "Auth strategy",
  description: "Choose how clients authenticate to an MCP server (none, API key, OAuth 2.1 with PKCE, the Enterprise-Managed Authorization extension, the Client Credentials extension, or several grants) and how the server reaches downstream systems as the user (token exchange, ID-JAG, its own OAuth flow, URL elicitation), with client registration advice and the warnings that apply. Cites MCP Engineering Handbook ch. 9.",
  inputSchema: input,
  sources: [
    { locator: CHOOSE, covers: "ch. 9 › 9.7 Enterprise integration › 9.7.5 Choosing an auth strategy" },
    { locator: FAILURES, covers: "ch. 9 › 9.7 Enterprise integration › 9.7.6 Common failure modes" },
    { locator: PASSTHROUGH, covers: "ch. 9 › 9.2 OAuth 2.1 › 9.2.8 Token passthrough" },
    { locator: CIMD, covers: "ch. 9 › 9.3 Client identity › 9.3.2 Client ID metadata documents" },
    { locator: EXCHANGE, covers: "ch. 9 › 9.4 Identity delegation › 9.4.2 Token exchange" },
    { locator: IDJAG, covers: "ch. 9 › 9.4 Identity delegation › 9.4.3 ID-JAG" },
    { locator: URL_ELICIT, covers: "ch. 9 › 9.6 URL out-of-band elicitation › 9.6.4 Constraints and considerations" },
  ],
  run(a) {
    const lines: string[] = [];
    const used = new Set([CHOOSE]);
    let grant: string;
    let oauth = true;
    if (a.deployment === "local stdio, single user") {
      grant = "no OAuth: the operating system's process separation is the boundary, and credentials come from the environment";
      oauth = false;
    } else if (a.deployment === "internal network, known clients, low sensitivity" && a.downstream === "none" && a.mixedClients === "no") {
      grant = "an API key or pre-shared token. The server learns nothing about the user, so keep the upgrade path to OAuth open: the server already validates tokens, and only how they are issued changes";
      oauth = false;
    } else if (a.mixedClients === "yes") {
      grant = "several grant types on one Authorization Server, planned from the start: end-user OAuth 2.1 with PKCE, the Enterprise-Managed extension where SSO is needed, and Client Credentials for workloads. The server's token validation stays the same";
    } else if (a.userPresent === "no") {
      grant = "the OAuth Client Credentials extension (still a draft): the client authenticates as itself, preferably with a signed JWT, using credentials registered out of band. Do not invent a fake user account for a service";
    } else if (a.enterpriseSso === "yes") {
      grant = "OAuth 2.1 with the Enterprise-Managed Authorization extension: the enterprise IdP issues an ID-JAG for this server, so administrators decide access and users see no consent prompt. Plan on working with the IdP team";
    } else {
      grant = "OAuth 2.1 Authorization Code with PKCE and explicit consent: narrow initial scopes, then step up";
    }
    if (a.prototype === "yes" && oauth) lines.push("While prototyping, an API key or no auth is fine. Ship with the strategy below.");
    lines.push(`Client to server: ${grant}.`);

    if (oauth) {
      used.add(CIMD);
      lines.push("Client registration: pre-registered credentials if you have them, else a client ID metadata document (CIMD), else Dynamic Client Registration (deprecated but still common), else manual setup. New servers should pick an Authorization Server that supports CIMD. One registration per client application, never per user.");
    }

    const down: Record<typeof a.downstream, [string, string?]> = {
      none: [""],
      "same IdP or exchange configured": ["token exchange (RFC 8693): the server trades the client's token for one addressed to the downstream API, asking only for the scopes the operation needs, and authenticates to the IdP as a confidential client", EXCHANGE],
      "another organization's IdP": ["ID-JAG: the server gets a signed identity assertion from its own IdP and presents it to the other organization's IdP, where it is pre-registered and federation trust is configured on both sides", IDJAG],
      "OAuth, no exchange set up": ["the server runs its own OAuth 2.1 flow against the downstream system and holds its own token. That is ordinary client behaviour, not passthrough", undefined],
      "needs a browser step": ["URL-mode elicitation for the third-party sign-in, MFA or consent step, resumed when the client retries. Bind the flow to the user who started it, give it a short life, and let it finish once. If no browser is available, fail with a clear error", URL_ELICIT],
      "PAT or API key only": ["the server collects the token itself through URL elicitation to a page on its own domain and stores it against the user, so neither client nor model sees it. The author also allows a deliberate, documented relay through a dedicated header inside one trust boundary, as an acknowledged deviation from the spec", URL_ELICIT],
      "no OAuth at all": ["translate identity per system, for example mapping token claims to database roles. Avoid one privileged service account with authorization emulated in server code", undefined],
    };
    const [path, loc] = down[a.downstream];
    if (path) { lines.push(`Server to downstream: ${path}.`); if (loc) used.add(loc); }

    used.add(PASSTHROUGH);
    used.add(FAILURES);
    const always = [
      "Validate every token: authentic, unexpired, and issued for this server (audience check with resource indicators).",
      "Publish Protected Resource Metadata and answer requests without credentials with a 401 that points to it.",
      "Never pass the client's token through to another API, and never accept a token minted for a different audience.",
      "Scope by capability class (read, write, admin), not one scope per tool.",
    ];
    lines.push("On every path:", ...always.map((x) => `- ${x}`));
    return { text: lines.join("\n"), data: { clientToServer: grant, downstream: path || null, registration: oauth, always }, sources: [...used] };
  },
} satisfies Extension<typeof input>;
