import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Static export: produces a plain `out/` directory that Cloudflare Pages
   * serves directly, with no Next.js adapter in the loop. See the note in
   * README.md about why we deliberately avoid the OpenNext/vinext path.
   */
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
