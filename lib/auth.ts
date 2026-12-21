import "server-only";
import {
  auth,
  type OAuthClientProvider,
} from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type {
  OAuthClientInformationMixed,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { SwiggyLiveMCPProvider } from "./live";
import { RateLimit } from "./providers";
const serverUrl = new URL("https://mcp.swiggy.com/im");
export class Login implements OAuthClientProvider {
  readonly redirectUrl: string;
  private nonce = crypto.randomUUID() as string;
  private verifier = "";
  private info?: OAuthClientInformationMixed;
  private token?: OAuthTokens;
  private destination = "";
  private until = 0;
  private expiry = Date.now() + 600000;
  constructor(origin: string) {
    this.redirectUrl = origin + "/api/callback";
  }
  get clientMetadata() {
    return {
      client_name: "Patch student prototype",
      redirect_uris: [this.redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools",
    };
  }
  state() {
    return this.nonce;
  }
  clientInformation() {
    return this.info;
  }
  saveClientInformation(value: OAuthClientInformationMixed) {
    this.info = value;
  }
  tokens() {
    return this.token;
  }
  saveTokens(value: OAuthTokens) {
    this.token = value;
  }
  redirectToAuthorization(url: URL) {
    if (
      url.origin !== serverUrl.origin ||
      url.searchParams.get("code_challenge_method") !== "S256" ||
      url.searchParams.get("state") !== this.nonce ||
      url.searchParams.get("redirect_uri") !== this.redirectUrl
    )
      throw Error();
    this.destination = url.href;
  }
  saveCodeVerifier(s: string) {
    this.verifier = s;
  }
  codeVerifier() {
    if (!this.verifier) throw Error();
    return this.verifier;
  }
  private fetchFn = async (url: string | URL | Request, init?: RequestInit) => {
    if (
      new URL(url instanceof Request ? url.url : url).origin !==
      serverUrl.origin
    )
      throw Error();
    if (Date.now() < this.until)
      throw new RateLimit("Please wait before trying again.");
    const signal = AbortSignal.timeout(15000);
    const r = await fetch(url, {
      ...init,
      redirect: "error",
      cache: "no-store",
      signal: init?.signal ? AbortSignal.any([init.signal, signal]) : signal,
    });
    if (r.status === 429) {
      const retry = r.headers.get("Retry-After") ?? "60";
      this.until = /^\d+$/.test(retry)
        ? Date.now() + 1000 * Number(retry)
        : Date.parse(retry) || Date.now() + 60000;
      throw new RateLimit(
        "Too many requests. Wait " +
          Math.max(1, Math.ceil((this.until - Date.now()) / 1000)) +
          " seconds.",
      );
    }
    return r;
  };
  async begin() {
    await auth(this, { serverUrl, scope: "mcp:tools", fetchFn: this.fetchFn });
    if (!this.destination) throw Error();
    return this.destination;
  }
  async finish(url: URL) {
    const state = this.nonce;
    this.nonce = "";
    if (
      !state ||
      url.origin + url.pathname !== this.redirectUrl ||
      state !== url.searchParams.get("state") ||
      Date.now() > this.expiry ||
      !url.searchParams.get("code")
    )
      throw Error();
    if (
      (await auth(this, {
        serverUrl,
        authorizationCode: url.searchParams.get("code")!,
        scope: "mcp:tools",
        fetchFn: this.fetchFn,
      })) !== "AUTHORIZED" ||
      !this.token
    )
      throw Error();
    this.verifier = "";
    const client = new Client({ name: "patch", version: "1.0.0" });
    // Send a fixed bearer for this session. Never let transport re-authorize and replay a write.
    await client.connect(
      new StreamableHTTPClientTransport(serverUrl, {
        fetch: this.fetchFn,
        requestInit: {
          headers: { Authorization: "Bearer " + this.token.access_token },
          redirect: "error",
        },
      }),
      { timeout: 15000 },
    );
    try {
      return await new SwiggyLiveMCPProvider(client).open();
    } catch (e) {
      await client.close().catch(() => {});
      throw e;
    }
  }
}
