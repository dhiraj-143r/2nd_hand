import type { NextConfig } from "next";

/**
 * Security headers on every response. HSTS is added by the HTTPS terminator
 * (ALB/Vercel) in production; a full CSP is deferred until assets/CDN settle
 * (Next.js inline runtime needs nonces — revisit at deploy).
 */
const securityHeaders = [
  // Never render CampusKart inside someone else's iframe (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Browsers must respect our Content-Type, not sniff their own.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send only the origin as referrer to other sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // We don't use these device APIs — block them outright.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Lean, self-contained server bundle for the Docker/Fargate image.
  output: "standalone",
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      // S3 uploads bucket (any region) — user-uploaded item photos in prod.
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      // CloudFront CDN (added when a distribution/domain is configured).
      {
        protocol: "https",
        hostname: "*.cloudfront.net",
      },
    ],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
