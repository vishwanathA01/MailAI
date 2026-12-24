/** Parses "Name <a@b.com>" or "a@b.com" into { name, email }. */
export function parseAddress(value) {
  if (!value) return null;
  if (typeof value === "object") return { name: value.name || "", email: String(value.email || "").toLowerCase() };
  const match = String(value).match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim(), email: match[2].trim().toLowerCase() };
  return { name: "", email: String(value).trim().toLowerCase() };
}

export function parseAddressList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(parseAddress).filter((a) => a?.email);
  return String(value)
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map(parseAddress)
    .filter((a) => a?.email);
}

export function formatAddress({ name, email }) {
  return name ? `"${name.replace(/"/g, "'")}" <${email}>` : email;
}

export function htmlToText(html = "") {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function makeSnippet(text = "", length = 160) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean;
}

export function normalizeSubject(subject = "") {
  return String(subject).replace(/^\s*((re|fw|fwd)\s*:\s*)+/i, "").trim().toLowerCase();
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
