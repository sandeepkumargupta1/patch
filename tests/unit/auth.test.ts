import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { Login } from "../../lib/auth";
it("uses SDK discovery, per-session dynamic registration, S256 and single use state", async () => {
  const issuer = "https://mcp.swiggy.com";
  let registrations = 0;
  vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit) => {
    const path = new URL(url).pathname;
    if (path.includes("oauth-protected-resource"))
      return Response.json({
        resource: issuer + "/im",
        authorization_servers: [issuer],
      });
    if (path.includes("oauth-authorization-server"))
      return Response.json({
        issuer,
        authorization_endpoint: issuer + "/authorize",
        token_endpoint: issuer + "/token",
        registration_endpoint: issuer + "/clients",
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
      });
    if (path === "/clients")
      return Response.json(
        {
          ...JSON.parse(String(init.body)),
          client_id: "mock-" + ++registrations,
        },
        { status: 201 },
      );
    throw Error("Unexpected request");
  });
  try {
    const origin = "http://localhost:3000";
    const a = new Login(origin),
      b = new Login(origin);
    const url = new URL(await a.begin());
    await b.begin();
    expect(registrations).toBe(2);
    expect(b.clientInformation()).not.toEqual(a.clientInformation());
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("redirect_uri")).toBe(origin + "/api/callback");
    expect(a.state()).not.toBe(b.state());
    expect(a.codeVerifier()).not.toBe(b.codeVerifier());
    const valid = new URL(a.redirectUrl + "?code=unused&state=" + a.state());
    await expect(
      a.finish(new URL(a.redirectUrl + "?code=unused&state=" + b.state())),
    ).rejects.toThrow();
    await expect(a.finish(valid)).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
