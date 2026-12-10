import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // @ts-expect-error Next.js agent upgrade flag
    agentUpgrade: "security",
  },
};

export default nextConfig;
