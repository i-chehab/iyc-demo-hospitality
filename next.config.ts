import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  // a bilingual 404 page for a site with one root layout per language group
  experimental: { globalNotFound: true },
};

export default nextConfig;
