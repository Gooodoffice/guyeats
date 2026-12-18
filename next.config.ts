import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: import.meta.dirname,
  webpack(config) {
    config.module.rules.push({ test: /\.html$/, resourceQuery: /raw/, type: "asset/source" });
    return config;
  },
  // Vinext applies the action limit before handing multipart requests to route handlers.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
