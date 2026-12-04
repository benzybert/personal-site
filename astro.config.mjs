import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";
import { site } from "./site.config.ts";

// Public pages are static (fast, cacheable). Only /admin and /api run on the server.
export default defineConfig({
  site: site.url,
  output: "static",
  adapter: vercel({ maxDuration: 120 }),
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
});
