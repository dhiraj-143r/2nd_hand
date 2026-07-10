/**
 * WhatsApp delivery abstraction — same pattern as src/lib/email.ts.
 *
 * Provider is selected by env WHATSAPP_PROVIDER:
 *   "console" (default) — logs the message and appends to .dev-whatsapp.log,
 *     so the full alert pipeline is testable without any external account.
 *   "meta" / "twilio" — TODO: real delivery (Phase 10). WhatsApp requires an
 *     approved Business API sender (Meta Cloud API) or Twilio's WhatsApp
 *     channel; both need template pre-approval for business-initiated pings.
 *
 * Sends are best-effort: callers must never let a failed WhatsApp ping fail
 * the action that triggered it.
 */
import { appendFile } from "node:fs/promises";
import path from "node:path";
import twilio from "twilio";

const provider = process.env.WHATSAPP_PROVIDER ?? "console";

export interface WhatsAppMessage {
  /** E.164, e.g. +919876543210 */
  to: string;
  body: string;
}

async function sendViaConsole(msg: WhatsAppMessage): Promise<void> {
  const line = `\n--- WhatsApp → ${msg.to} @ ${new Date().toISOString()} ---\n${msg.body}\n`;
  console.log(`[whatsapp:console]${line}`);
  await appendFile(path.join(process.cwd(), ".dev-whatsapp.log"), line).catch(
    () => {}
  );
}

// Twilio WhatsApp provider. Credentials + sender from env; lazy singleton.
let twilioClient: ReturnType<typeof twilio> | null = null;
function getTwilio() {
  if (!twilioClient) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token) throw new Error("Twilio credentials not configured");
    twilioClient = twilio(sid, token);
  }
  return twilioClient;
}

async function sendViaTwilio(msg: WhatsAppMessage): Promise<void> {
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!from) throw new Error("TWILIO_WHATSAPP_FROM is not configured");
  await getTwilio().messages.create({
    from,
    to: `whatsapp:${msg.to}`,
    body: msg.body,
  });
}

export async function sendWhatsApp(msg: WhatsAppMessage): Promise<void> {
  switch (provider) {
    case "console":
      return sendViaConsole(msg);
    case "twilio":
      return sendViaTwilio(msg);
    // Meta WhatsApp Cloud API remains an alternative if you get an approved
    // Business sender later (graph.facebook.com messages endpoint).
    default:
      console.warn(
        `[whatsapp] provider "${provider}" not implemented — dropping message to ${msg.to}`
      );
  }
}
