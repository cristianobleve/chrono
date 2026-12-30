import type { NextConfig } from "next";

const isDesktop = process.env.NEXT_PUBLIC_IS_DESKTOP === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["@astryxdesign/core"],
  },
  output: isDesktop ? "export" : undefined,
  images: {
    unoptimized: isDesktop ? true : undefined,
  },
  webpack: (config, { webpack }) => {
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/pdf\.js\//,
      })
    );
    return config;
  },
  ...(isDesktop
    ? {}
    : {
        outputFileTracingIncludes: {
          "/api/og/image": ["./src/lib/og/fonts/**/*"],
        },
        async rewrites() {
          return [
            {
              source: "/@:username",
              destination: "/u/@:username",
            },
          ];
        },
      }),
};

export default nextConfig;
