import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  allowedDevOrigins: [],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
      },
      {
        protocol: "https",
        hostname: "html.tailus.io",
      },
    ],
  },
  env: {
    APP_NAME: process.env.APP_NAME,
    ENVIRONMENT: process.env.ENVIRONMENT,
    SESSION_SECRET: process.env.SESSION_SECRET,
  },
};

export default nextConfig;
