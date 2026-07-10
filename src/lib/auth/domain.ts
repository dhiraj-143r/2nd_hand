/**
 * Email domain allowlist. CampusKart is students-only: signups must come
 * from a college-issued address (ALLOWED_EMAIL_DOMAINS, comma-separated).
 */

export function getAllowedDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

/** Case-insensitive exact-match check of the email's domain against the allowlist. */
export function isAllowedEmailDomain(email: string): boolean {
  const allowed = getAllowedDomains();
  if (allowed.length === 0) return false; // fail closed if misconfigured

  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return allowed.includes(domain);
}
