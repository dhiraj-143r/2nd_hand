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
  templateName?: "new_item_alert" | "new_message_alert";
  templateParams?: string[];
  templateButtonUrlParam?: string; // Added to end of URL in dynamic button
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

async function sendViaMeta(msg: WhatsAppMessage): Promise<void> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) throw new Error("Meta credentials not configured");
  if (!msg.templateName) throw new Error("Meta requires templateName");

  const components: any[] = [];
  
  if (msg.templateParams && msg.templateParams.length > 0) {
    components.push({
      type: "body",
      parameters: msg.templateParams.map((text) => ({ type: "text", text })),
    });
  }

  if (msg.templateButtonUrlParam) {
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: msg.templateButtonUrlParam }],
    });
  }

  const payload = {
    messaging_product: "whatsapp",
    to: msg.to.replace(/^\+/, ""), // Meta wants no + prefix
    type: "template",
    template: {
      name: msg.templateName,
      language: { code: "en_US" },
      components,
    },
  };

  const res = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error?.message || "Meta API error");
  }
}

export async function sendWhatsApp(msg: WhatsAppMessage): Promise<void> {
  switch (provider) {
    case "console":
      return sendViaConsole(msg);
    case "twilio":
      return sendViaTwilio(msg);
    case "meta":
      try {
        await sendViaMeta(msg);
      } catch (err) {
        console.error("[whatsapp:meta] Failed, falling back to Twilio:", err);
        try {
          await sendViaTwilio(msg);
        } catch (twilioErr) {
          console.error("[whatsapp:twilio] Fallback failed:", twilioErr);
        }
      }
      return;
    default:
      console.warn(
        `[whatsapp] provider "${provider}" not implemented — dropping message to ${msg.to}`
      );
  }
}
