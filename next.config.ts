import type { NextConfig } from "next";

/**
 * Security headers on every response. HSTS is added by the HTTPS terminator
 * (ALB/Vercel) in production; a full CSP is deferred until assets/CDN settle
 * (Next.js inline runtime needs nonces — revisit at deploy).
 */
const securityHeaders = [
  // Never render FARZii inside someone else's iframe (clickjacking).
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
    return [
      // Security headers on every response
      { source: "/(.*)", headers: securityHeaders },
      // Dynamic pages (HTML): always revalidate with the server so WebView
      // users see fresh content immediately after a deploy. "no-cache" means
      // "always check with the server" — the browser CAN cache, but must
      // revalidate before using the cached version. This is NOT the same as
      // "no-store" which would prevent caching entirely.
      {
        source: "/((?!_next/static|_next/image|favicon.ico|icons|splash).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Pragma", value: "no-cache" },
          { key: "Expires", value: "0" },
        ],
      },
    ];
  },
};

export default nextConfig;
