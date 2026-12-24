import type { NextConfig } from "next";

// A build with an Amplify backend uses it, and any other build runs on simulated data. Set the variable to force one.
const gatewaySource = process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? (process.env.AMPLIFY_BACKEND_URL ? "amplify" : "simulated");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_GATEWAY_SOURCE: gatewaySource },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
