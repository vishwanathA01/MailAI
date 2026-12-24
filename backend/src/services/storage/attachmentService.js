import { storage } from "../../config/storage.js";
import { ApiError } from "../../utils/ApiError.js";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Persists base64 attachments sent by the composer and returns attachment metadata. */
export async function storeAttachments(organizationId, attachments = []) {
  const stored = [];
  for (const file of attachments) {
    if (!file?.contentBase64) continue;
    const buffer = Buffer.from(file.contentBase64, "base64");
    if (buffer.length > MAX_ATTACHMENT_BYTES) throw ApiError.badRequest(`${file.filename} exceeds the 10 MB attachment limit`);
    const storageKey = await storage.save(String(organizationId), file.filename || "attachment", buffer);
    stored.push({ filename: file.filename || "attachment", mimeType: file.mimeType || "application/octet-stream", size: buffer.length, storageKey });
  }
  return stored;
}

export const readAttachment = (organizationId, storageKey) => storage.read(String(organizationId), storageKey);
