const HTML_ESCAPE_MAP = Object.freeze({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;"
});

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"'`]/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function sanitizeText(value, { maxLength = 2000, multiline = false } = {}) {
  let str = String(value ?? "");
  str = multiline
    ? str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : str.replace(/[\u0000-\u001F\u007F]/g, " ");
  str = multiline ? str.trim() : str.replace(/\s+/g, " ").trim();
  return maxLength > 0 ? str.slice(0, maxLength) : str;
}

export function sanitizeUrl(rawUrl, { allowRelative = true } = {}) {
  const input = String(rawUrl ?? "").trim();
  if (!input) return "";

  if (allowRelative && (input.startsWith("/") || input.startsWith("./") || input.startsWith("../"))) {
    if (input.startsWith("//")) return "";
    return input;
  }

  try {
    const parsed = new URL(input);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

export function sanitizeFilename(name, fallback = "export") {
  const cleaned = String(name ?? "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  return cleaned || fallback;
}

export function stripPrototypePollution(value, depth = 0) {
  if (depth > 16 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypePollution(item, depth + 1));
  }
  const clean = Object.create(null);
  for (const [key, val] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripPrototypePollution(val, depth + 1);
  }
  return { ...clean };
}

export function setSafeText(element, value) {
  if (!element) return;
  element.textContent = String(value ?? "");
}
