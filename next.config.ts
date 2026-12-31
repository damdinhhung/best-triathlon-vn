import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/v17-2": ["./src/app/v17-2/site.html"] },
  async rewrites() {
    return process.env.V172_HOME === "1" ? {
      beforeFiles: [{ source: "/", destination: "/v17-2" }],
      afterFiles: [],
      fallback: [],
    } : [];
  },
};

export default nextConfig;
