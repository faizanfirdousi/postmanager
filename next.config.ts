import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Note: Cache Components (cacheComponents) is intentionally disabled. This is a
  // cookie-authenticated internal dashboard where every route reads request-time
  // data (session), so classic dynamic rendering is the correct model.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
