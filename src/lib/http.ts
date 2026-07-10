/**
 * Resolve the app's PUBLIC origin for building absolute redirect URLs.
 *
 * Behind a proxy/load balancer (App Runner, ALB), a request's own `url`/`host`
 * is the container's internal address (e.g. 0.0.0.0:3000), so redirects built
 * from it point somewhere unreachable. The real public host arrives in the
 * `x-forwarded-host` / `x-forwarded-proto` headers; we prefer those, then fall
 * back to NEXT_PUBLIC_APP_URL, and only then to the request host (local dev).
 */
export function getPublicOrigin(req: Request): string {
  const fwdHost = req.headers.get("x-forwarded-host");
  const fwdProto = req.headers.get("x-forwarded-proto");
  if (fwdHost && !fwdHost.startsWith("0.0.0.0") && !fwdHost.startsWith("127.")) {
    return `${fwdProto ?? "https"}://${fwdHost}`;
  }

  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");

  const host = req.headers.get("host") ?? "localhost:3000";
  const proto = fwdProto ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
