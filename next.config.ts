import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Strict mode remounts the 3D labels and React logs an unmount warning that Next shows as "N Issues".
  reactStrictMode: false,
  devIndicators: false,
  poweredByHeader: false,
};

export default nextConfig;
