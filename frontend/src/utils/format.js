export function timeAgo(value) {
  if (!value) return "";
  const date = new Date(value);
  const diff = (Date.now() - date.getTime()) / 1000;
  const future = diff < 0;
  const s = Math.abs(diff);
  const fmt = (n, unit) => (future ? `in ${n}${unit}` : `${n}${unit} ago`);
  if (s < 60) return future ? "in a moment" : "just now";
  if (s < 3600) return fmt(Math.floor(s / 60), "m");
  if (s < 86400) return fmt(Math.floor(s / 3600), "h");
  if (s < 7 * 86400) return fmt(Math.floor(s / 86400), "d");
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

export function mailDate(value) {
  if (!value) return "";
  const d = new Date(value);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export const fullDate = (value) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");

export function initials(name = "", email = "") {
  const source = name.trim() || email;
  const parts = source.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "?") + (parts[1]?.[0] || "")).toUpperCase();
}

export const formatNumber = (n) => new Intl.NumberFormat().format(n ?? 0);
export const formatMoney = (n) => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n ?? 0);
export const titleCase = (s = "") => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** "Jane <j@x.com>, bob@y.com" → [{ name, email }] */
export function parseRecipients(value = "") {
  return value
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
      return m ? { name: m[1].trim(), email: m[2].trim() } : { name: "", email: part };
    });
}

export const formatRecipients = (list = []) => list.map((r) => (r.name ? `${r.name} <${r.email}>` : r.email)).join(", ");

export const toLocalInput = (date) => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
