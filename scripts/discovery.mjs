import { discoverOAuthServerInfo } from "@modelcontextprotocol/sdk/client/auth.js";

const server = new URL("https://mcp.swiggy.com/im");
const info = await discoverOAuthServerInfo(server, {
  fetchFn: async (url, opts) => {
    const endpoint = new URL(url);
    if (endpoint.origin !== server.origin || !endpoint.pathname.startsWith("/.well-known/") || (opts?.method ?? "GET") !== "GET") {
      throw Error("Only public discovery GETs are allowed");
    }
    const response = await fetch(url, { ...opts, redirect: "error", signal: AbortSignal.timeout(12000) });
    console.log(endpoint.pathname, response.status);
    return response;
  },
});
const metadata = info.authorizationServerMetadata;
if (!metadata?.registration_endpoint || !metadata.code_challenge_methods_supported?.includes("S256")) {
  throw Error("Cannot confirm dynamic registration and S256");
}
console.log("Discovered dynamic registration and S256. No client registration or tool calls.");
