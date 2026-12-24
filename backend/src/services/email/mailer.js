import nodemailer from "nodemailer";
import { env, integrations } from "../../config/environment.js";
import { logger } from "../../utils/logger.js";
import { formatAddress } from "../../utils/email.js";

let transporter;
function getTransporter() {
  if (!integrations.smtpConfigured) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

/** System emails (verification, password reset, invites). Logged to the console when SMTP is not configured. */
export async function sendSystemEmail({ to, subject, text }) {
  const t = getTransporter();
  if (!t) {
    logger.info(`[system email → ${to}] ${subject}\n${text}`);
    return { delivered: false };
  }
  await t.sendMail({ from: env.SMTP_FROM, to, subject, text });
  return { delivered: true };
}

/** Sends a user email through SMTP. Returns null when SMTP is not configured. */
export async function sendViaSmtp(email, attachments = []) {
  const t = getTransporter();
  if (!t) return null;
  const info = await t.sendMail({
    from: formatAddress(email.from),
    to: email.to.map(formatAddress).join(", "),
    cc: email.cc.map(formatAddress).join(", ") || undefined,
    bcc: email.bcc.map(formatAddress).join(", ") || undefined,
    subject: email.subject,
    text: email.bodyText,
    html: email.bodyHtml || undefined,
    inReplyTo: email.inReplyTo || undefined,
    references: email.inReplyTo || undefined,
    attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: a.mimeType })),
  });
  return { messageId: info.messageId };
}
