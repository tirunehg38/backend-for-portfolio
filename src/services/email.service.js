import { getEnv } from "../config/env.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Send a contact form notification via Resend REST API.
 * Never throws on configuration absence or test runs unless fetchImpl is explicitly injected.
 */
export async function sendContactNotificationEmail(
  message,
  { env = getEnv(), fetchImpl = null } = {}
) {
  if (!fetchImpl && env.isTest) {
    return { sent: false, skipped: true, reason: "test_environment" };
  }

  if (!env.resendApiKey || !env.contactNotifyEmail) {
    return { sent: false, skipped: true, reason: "email_not_configured" };
  }

  const requester = fetchImpl || fetch;
  const senderName = message.name || "Portfolio Visitor";
  const senderEmail = message.email || "";
  const subject = message.subject || "New Contact Message";
  const bodyText = message.message || "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #17161e; color: #f5f5f8; border-radius: 12px;">
      <p style="margin: 0 0 8px; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #f8d49a;">
        New Portfolio Inquiry
      </p>
      <h2 style="margin: 0 0 16px; font-size: 20px; color: #ffffff;">
        ${escapeHtml(subject)}
      </h2>
      <div style="padding: 16px; background: #201f29; border-radius: 10px; margin-bottom: 16px; font-size: 14px; line-height: 1.6;">
        <p style="margin: 0 0 6px;"><strong>From:</strong> ${escapeHtml(senderName)}</p>
        <p style="margin: 0;"><strong>Email:</strong> <a href="mailto:${escapeHtml(senderEmail)}" style="color: #f8d49a;">${escapeHtml(senderEmail)}</a></p>
      </div>
      <div style="padding: 16px; background: #201f29; border-radius: 10px; font-size: 14px; line-height: 1.65; white-space: pre-wrap;">${escapeHtml(bodyText)}</div>
    </div>
  `.trim();

  const text = [
    "New Portfolio Contact Message",
    `From: ${senderName} <${senderEmail}>`,
    `Subject: ${subject}`,
    "",
    bodyText,
  ].join("\n");

  const response = await requester("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.resendFromEmail,
      to: [env.contactNotifyEmail],
      reply_to: senderEmail,
      subject: `[Portfolio Contact] ${subject}`,
      text,
      html,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Resend API error (${response.status}): ${errorBody || response.statusText}`
    );
  }

  const data = await response.json().catch(() => ({}));
  return { sent: true, id: data?.id || null };
}
