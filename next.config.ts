import type { NextConfig } from "next";
import { randomBytes } from "node:crypto";
const config: NextConfig = {
  // All workers of this build share one key. Redeploying starts a fresh replay.
  compiler: {
    defineServer: { __PATCH_REPLAY_KEY__: randomBytes(32).toString("hex") },
  },
  devIndicators: false,
  logging: false,
  poweredByHeader: false,
  serverExternalPackages: ["@modelcontextprotocol/sdk"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
