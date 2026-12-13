import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: import.meta.dirname,
  // Vinext applies the action limit before handing multipart requests to route handlers.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
