import { randomUUID } from "node:crypto";
import { formatAddress } from "../../utils/email.js";

const encodeHeader = (value = "") =>
  /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;

const wrap64 = (buf) => buf.toString("base64").replace(/.{76}(?=.)/g, "$&\r\n");

/** Builds an RFC 5322 message (used for Gmail's raw send API). */
export function buildMimeMessage({ from, to = [], cc = [], bcc = [], subject, text = "", html = "", inReplyTo, references, attachments = [], messageId }) {
  const headers = [
    `From: ${formatAddress(from)}`,
    to.length && `To: ${to.map(formatAddress).join(", ")}`,
    cc.length && `Cc: ${cc.map(formatAddress).join(", ")}`,
    bcc.length && `Bcc: ${bcc.map(formatAddress).join(", ")}`,
    `Subject: ${encodeHeader(subject || "")}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId || `<${randomUUID()}@mailpilot.ai>`}`,
    inReplyTo && `In-Reply-To: ${inReplyTo}`,
    (references || inReplyTo) && `References: ${references || inReplyTo}`,
    "MIME-Version: 1.0",
  ].filter(Boolean);

  const altBoundary = `alt_${randomUUID()}`;
  const alternative = [
    `--${altBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap64(Buffer.from(text || "", "utf8")),
    `--${altBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap64(Buffer.from(html || `<div>${escapeHtml(text).replace(/\n/g, "<br>")}</div>`, "utf8")),
    `--${altBoundary}--`,
  ].join("\r\n");

  if (!attachments.length) {
    return [...headers, `Content-Type: multipart/alternative; boundary="${altBoundary}"`, "", alternative].join("\r\n");
  }

  const mixedBoundary = `mixed_${randomUUID()}`;
  const parts = [`--${mixedBoundary}`, `Content-Type: multipart/alternative; boundary="${altBoundary}"`, "", alternative];
  for (const file of attachments) {
    parts.push(
      `--${mixedBoundary}`,
      `Content-Type: ${file.mimeType || "application/octet-stream"}; name="${file.filename}"`,
      `Content-Disposition: attachment; filename="${file.filename}"`,
      "Content-Transfer-Encoding: base64",
      "",
      wrap64(file.content)
    );
  }
  parts.push(`--${mixedBoundary}--`);
  return [...headers, `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`, "", parts.join("\r\n")].join("\r\n");
}

export const toBase64Url = (str) => Buffer.from(str, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function escapeHtml(s = "") {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
