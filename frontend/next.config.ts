import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // CRITICAL: Creates .next/standalone folder needed by the Dockerfile
  output: "standalone",

  // Allow MinIO images to load in the frontend
  images: {
    remotePatterns: [{
      protocol: "http",
      hostname: "localhost",
      port: "9000",
      pathname: "/realmforge-images/**",
    }],
  },

  poweredByHeader: false,
  reactStrictMode: true,
}

export default nextConfig