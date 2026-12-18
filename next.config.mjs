/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["three"],
  images: { unoptimized: true },
  experimental: {
    // Keep heavy static 3D models & audio on CDN instead of tracing into Vercel serverless functions
    outputFileTracingExcludes: {
      "/api/**": ["./public/models/**", "./public/audio/**"],
    },
  },
  webpack: (config) => {
    config.externals = [...config.externals, { canvas: "canvas" }];
    return config;
  },
};

export default nextConfig;
