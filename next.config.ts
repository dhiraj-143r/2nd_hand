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
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), accelerometer=(), gyroscope=(), magnetometer=(), usb=(), payment=(), autoplay=(self)",
  },
  // Force HTTPS for 1 year; includeSubDomains covers www. and future subdomains.
  // The ALB terminates TLS, but HSTS tells browsers to ALWAYS use HTTPS — even
  // if the user types http:// or clicks an http:// link. Prevents SSL stripping.
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  // Basic CSP: restrict scripts/styles to same-origin + Google Analytics, block
  // object/embed, allow images from our S3/CDN + data URIs (for inline previews).
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.s3.amazonaws.com https://*.s3.*.amazonaws.com https://campuskart-uploads-9d4a.s3.ap-south-1.amazonaws.com https://*.cloudfront.net https://*.googleusercontent.com https://www.google-analytics.com",
      "media-src 'self' blob: https://*.s3.amazonaws.com https://*.s3.*.amazonaws.com https://campuskart-uploads-9d4a.s3.ap-south-1.amazonaws.com https://*.cloudfront.net",
      "connect-src 'self' https://www.google-analytics.com https://www.googletagmanager.com https://accounts.google.com https://*.s3.amazonaws.com https://*.s3.*.amazonaws.com https://campuskart-uploads-9d4a.s3.ap-south-1.amazonaws.com",
      "frame-src 'self' https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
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
