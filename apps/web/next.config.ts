import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@swaadsetu/shared"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
