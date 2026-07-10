/**
 * Promote an existing user to ADMIN by email — the one-time bootstrap for the
 * operator's admin account on a fresh (production) database.
 *
 *   npx tsx scripts/make-admin.ts <email>
 *
 * The account must already exist (sign up normally first so the password is
 * set through the real flow). This only flips the DB role; the account ALSO
 * has to be listed in the server's ADMIN_EMAILS env var to actually gain
 * admin access — this script alone is not enough, by design (defense in depth).
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npx tsx scripts/make-admin.ts <email>");
    process.exit(1);
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    console.error(
      `No account found for ${email}. Sign up in the app first, then re-run.`
    );
    process.exit(1);
  }

  if (user.role === "ADMIN") {
    console.log(`${email} is already ADMIN. Nothing to do.`);
  } else {
    await db.user.update({ where: { email }, data: { role: "ADMIN" } });
    console.log(`✅ ${email} promoted to ADMIN.`);
  }

  const allow = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!allow.includes(email)) {
    console.warn(
      `\n⚠️  Reminder: ${email} is NOT in ADMIN_EMAILS yet.\n` +
        `   Admin access requires BOTH the role (done) AND the email on the\n` +
        `   server allowlist. Add it to ADMIN_EMAILS in your production env\n` +
        `   and redeploy/restart, or admin stays locked (fails closed).`
    );
  } else {
    console.log(`${email} is on the ADMIN_EMAILS allowlist — access is live.`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
