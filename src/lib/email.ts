/**
 * Email abstraction. Provider selected by EMAIL_PROVIDER env (default "console").
 *
 * "console" (development): logs the message to stdout and appends it to
 * .dev-mail.log (git-ignored) so scripts/tests can extract links.
 *
 * "ses": production provider — not yet implemented.
 */
import { appendFile } from "fs/promises";
import path from "path";

const DEV_MAIL_LOG = path.join(process.cwd(), ".dev-mail.log");

interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

async function sendViaConsole(mail: OutgoingEmail): Promise<void> {
  const banner = [
    "",
    "========================= DEV EMAIL =========================",
    `To:      ${mail.to}`,
    `Subject: ${mail.subject}`,
    "--------------------------------------------------------------",
    mail.text,
    "==============================================================",
    "",
  ].join("\n");

  console.log(banner);
  try {
    await appendFile(
      DEV_MAIL_LOG,
      `[${new Date().toISOString()}] to=${mail.to} subject=${mail.subject}\n${mail.text}\n\n`,
      "utf8"
    );
  } catch (err) {
    console.warn("[email] could not write .dev-mail.log:", err);
  }
}

// AWS SES (v2) production provider. Credentials come from the ECS task IAM
// role (default AWS provider chain) — never hardcoded. Sender must be a
// verified SES identity (SES_FROM_EMAIL); AWS_REGION selects the SES region.
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

let sesClient: SESv2Client | null = null;
function getSes(): SESv2Client {
  sesClient ??= new SESv2Client({ region: process.env.AWS_REGION });
  return sesClient;
}

async function sendViaSes(mail: OutgoingEmail): Promise<void> {
  const from = process.env.SES_FROM_EMAIL;
  if (!from) throw new Error("SES_FROM_EMAIL is not configured");
  await getSes().send(
    new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: [mail.to] },
      Content: {
        Simple: {
          Subject: { Data: mail.subject, Charset: "UTF-8" },
          Body: { Text: { Data: mail.text, Charset: "UTF-8" } },
        },
      },
    })
  );
}

async function send(mail: OutgoingEmail): Promise<void> {
  const provider = process.env.EMAIL_PROVIDER ?? "console";
  switch (provider) {
    case "ses":
      return sendViaSes(mail);
    case "console":
    default:
      return sendViaConsole(mail);
  }
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  await send({
    to,
    subject: "Your CampusKart verification code",
    text: [
      "Welcome to CampusKart — the exclusive student marketplace!",
      "",
      `CampusKart OTP for ${to}: ${code}`,
      "",
      "Enter this 6-digit code on the verification screen. It expires in 10 minutes.",
      "",
      "If you didn't sign up, you can safely ignore this email.",
    ].join("\n"),
  });
}

/**
 * Generic transactional/broadcast email. Same provider pipeline as
 * sendOtpEmail (console in dev → .dev-mail.log, SES in prod). Used by the
 * admin broadcast tool. Throws on provider failure — callers that fan out to
 * many recipients should treat each send as best-effort (catch per recipient).
 */
export async function sendGenericEmail(
  to: string,
  subject: string,
  text: string
): Promise<void> {
  await send({ to, subject, text });
}
