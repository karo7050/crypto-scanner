import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use standalone for general builds; Cloudflare adapter overrides this.
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
