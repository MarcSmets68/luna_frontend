import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const extraDevOrigins = (process.env.NEXT_DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["127.0.0.1", "localhost", ...extraDevOrigins],
  // `next dev` logs every Server Function call with its arguments, which
  // would write loginAction's plaintext password to the terminal.
  logging: { serverFunctions: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders(process.env.NODE_ENV === "production"),
      },
    ];
  },
};

export default nextConfig;
