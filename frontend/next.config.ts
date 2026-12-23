import type { NextConfig } from "next";
import { localWifiAddress } from "./scripts/local-wifi-address.mjs";
import { backendOrigin } from "./src/lib/api";

const frontendUrl = process.env.CLASSFIX_FRONTEND_URL;
const devHost = frontendUrl ? new URL(frontendUrl).hostname : localWifiAddress();

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", ...(devHost ? [devHost] : [])],
  output: "standalone",
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/healthz",
        destination: `${backendOrigin()}/actuator/health/readiness`,
      },
      {
        source: "/api/:path*",
        destination: `${backendOrigin()}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
