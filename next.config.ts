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

  /**
   * Dev only. Next blocks cross-origin requests to dev assets, and the dev
   * server initialises on `localhost` — so opening the app at 127.0.0.1
   * silently fails the HMR handshake, React never hydrates, and you sit on
   * the boot splash forever with no error. Nothing to do with the export.
   */
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
