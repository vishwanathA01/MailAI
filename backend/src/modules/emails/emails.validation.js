import { z } from "zod";
import { FOLDERS } from "../../models/Email.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const address = z.union([
  z.string().trim().email().transform((email) => ({ name: "", email: email.toLowerCase() })),
  z.object({ name: z.string().optional().default(""), email: z.string().trim().email().transform((e) => e.toLowerCase()) }),
]);
const attachment = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.string().max(120).optional(),
  contentBase64: z.string().min(1),
});

export const listEmailsQuery = z.object({
  folder: z.enum([...FOLDERS, "starred"]).optional(),
  q: z.string().max(200).optional(),
  unread: z.enum(["true", "false"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  category: z.string().max(40).optional(),
  sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
  label: z.string().max(60).optional(),
  status: z.string().max(30).optional(),
  mailboxId: objectId.optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

export const composeSchema = z.object({
  to: z.array(address).max(100).default([]),
  cc: z.array(address).max(50).default([]),
  bcc: z.array(address).max(50).default([]),
  subject: z.string().max(500).default(""),
  bodyText: z.string().max(200000).default(""),
  bodyHtml: z.string().max(500000).default(""),
  mailboxId: objectId.optional(),
  inReplyToEmailId: objectId.optional(),
  attachments: z.array(attachment).max(10).default([]),
  action: z.enum(["send", "draft", "schedule"]).default("send"),
  scheduledAt: z.coerce.date().optional(),
});

export const updateEmailSchema = z
  .object({
    isRead: z.boolean().optional(),
    isStarred: z.boolean().optional(),
    labels: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    folder: z.enum(["inbox", "archive", "trash", "spam"]).optional(),
    to: z.array(address).max(100).optional(),
    cc: z.array(address).max(50).optional(),
    bcc: z.array(address).max(50).optional(),
    subject: z.string().max(500).optional(),
    bodyText: z.string().max(200000).optional(),
    scheduledAt: z.coerce.date().nullable().optional(),
  })
  .strict();

export const bulkSchema = z.object({
  ids: z.array(objectId).min(1).max(200),
  action: z.enum(["read", "unread", "star", "unstar", "archive", "trash", "inbox", "delete", "label", "unlabel"]),
  label: z.string().trim().min(1).max(60).optional(),
});

export const simulateInboundSchema = z.object({
  from: address,
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(50000),
  inReplyToEmailId: objectId.optional(),
});
