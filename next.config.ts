import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CSV da Shopee: o arquivo (até 5 MB) viaja dentro da Server Action.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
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
