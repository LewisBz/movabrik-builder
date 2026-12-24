import type { NextConfig } from "next";
import { securityHeaders } from "./src/config/security-headers";

// A build with an Amplify backend uses it, and any other build runs on simulated data. Set the variable to force one.
const gatewaySource = process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? (process.env.AMPLIFY_BACKEND_URL ? "amplify" : "simulated");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_GATEWAY_SOURCE: gatewaySource },
  poweredByHeader: false,
  // Groups the styles by route. The default puts the faces of every font in one file, and with it a public store
  // downloads the fonts of the app first.
  experimental: { cssChunking: "graph" },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV === "development") }];
  },
  turbopack: {
    resolveAlias: {
      // The trial render of each block needs react-dom/server, which the browser must not download.
      "@/features/blocks/client/server-probe": { browser: "./src/features/blocks/client/server-probe.browser.ts" },
      ...(gatewaySource === "amplify" ? { "@/mocks/gateway-mock": "./src/features/gateway/no-simulation.ts" } : {}),
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
