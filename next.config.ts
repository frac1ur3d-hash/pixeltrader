import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* cacheComponents off: pages use force-dynamic + fetch revalidate for fresh prices. */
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
