import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',           // Enables full static export (perfect for Tailscale hosting)
  trailingSlash: false,
  images: {
    unoptimized: true,        // Required for static export
  },
};

export default nextConfig;
