const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const AMOUNT_RE = /^-?\d+(?:[.,]\d{1,6})?$/;

export function isNonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

export function isValidEmail(email) {
  const normalized = String(email ?? "").trim();
  return normalized.length <= 254 && EMAIL_RE.test(normalized);
}

export function validatePassword(password, { minLength = 8 } = {}) {
  const value = String(password ?? "");
  const errors = [];
  if (value.length < minLength) errors.push(`Минимум ${minLength} символов`);
  if (value.length > 128) errors.push("Максимум 128 символов");
  return { valid: errors.length === 0, errors };
}

export function isUuidV4(value) {
  return UUID_V4_RE.test(String(value ?? ""));
}

export function isIsoDate(value) {
  const str = String(value ?? "");
  if (!ISO_DATE_RE.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateAmountInput(raw, { allowNegative = false, allowZero = false } = {}) {
  const normalized = String(raw ?? "").replace(/\s+/g, "").replace(",", ".");
  if (!AMOUNT_RE.test(normalized)) return { valid: false, error: "Некорректный формат суммы" };
  const num = Number(normalized);
  if (!Number.isFinite(num)) return { valid: false, error: "Некорректное число" };
  if (!allowNegative && num < 0) return { valid: false, error: "Сумма не может быть отрицательной" };
  if (!allowZero && num === 0) return { valid: false, error: "Сумма должна быть больше нуля" };
  return { valid: true, normalized };
}

export function validateForm(values, rules) {
  const errors = {};
  for (const [field, checks] of Object.entries(rules)) {
    const val = values[field];
    for (const check of checks) {
      const result = check(val, values);
      if (result !== true && result !== null && result !== undefined) {
        errors[field] = typeof result === "string" ? result : "Некорректное значение";
        break;
      }
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
