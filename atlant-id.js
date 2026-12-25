/* ATLANT-ID v1.0.0 — Immutable Release ES Module */

/* --- src/core/config.js --- */
const LITE_MODE_KEY = "atlant:pref:lite-mode";

const DEFAULT_CONFIG = Object.freeze({
  appId: "id",
  version: "1.0.0",
  basePath: "/ATLANT-ID/",
  supabaseUrl: "",
  supabaseAnonKey: "",
  redirectPath: "",
  ecosystem: [
    { appId: "finance", name: "ATLANT Finance", subtitle: "Личные финансы и контроль", basePath: "/ATLANT-Finance/", icon: "wallet" },
    { appId: "tasks", name: "ATLANT Tasks", subtitle: "Планирование и фокус", basePath: "/ATLANT-Tasks/", icon: "check-circle" },
    { appId: "workout", name: "ATLANT Workout", subtitle: "Тренировки и прогресс", basePath: "/ATLANT-Workout/", icon: "dumbbell" },
    { appId: "crm", name: "ATLANT CRM", subtitle: "Клиенты, сделки и воронка", basePath: "/ATLANT-CRM/", icon: "briefcase" }
  ]
});

let runtimeConfig = { ...DEFAULT_CONFIG };

export function normalizeBasePath(path = "/") {
  if (!path || typeof path !== "string") return "/";
  const trimmed = path.trim();
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export function resolvePath(relativePath = "", basePath = runtimeConfig.basePath) {
  const base = normalizeBasePath(basePath);
  const clean = String(relativePath || "").replace(/^\/+/, "");
  return `${base}${clean}`;
}

export function configureAtlant(overrides = {}) {
  const globalCfg = (typeof globalThis !== "undefined" && globalThis.__ATLANT_CONFIG__) || {};
  const merged = { ...DEFAULT_CONFIG, ...globalCfg, ...overrides };
  merged.basePath = normalizeBasePath(merged.basePath);
  if (Array.isArray(merged.ecosystem)) {
    merged.ecosystem = merged.ecosystem.map((app) => ({
      ...app,
      basePath: normalizeBasePath(app.basePath)
    }));
  }
  runtimeConfig = Object.freeze(merged);
  return runtimeConfig;
}

export function getConfig() {
  return runtimeConfig;
}

export function getLiteModePreference() {
  try {
    const saved = localStorage.getItem(LITE_MODE_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {
    // Storage unavailable
  }
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function setLiteMode(enabled) {
  const value = Boolean(enabled);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.liteMode = value ? "true" : "false";
  }
  try {
    localStorage.setItem(LITE_MODE_KEY, value ? "true" : "false");
  } catch {
    // Ignore storage error
  }
  return value;
}

export function initLiteMode() {
  return setLiteMode(getLiteModePreference());
}

/* --- src/core/viewport-keyboard.js --- */
export function initViewportKeyboard({ thresholdPx = 110 } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const root = document.documentElement;
  const vv = window.visualViewport;
  let rafId = 0;

  const isEditable = (el) => {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  };

  const applyMetrics = () => {
    rafId = 0;
    const layoutHeight = window.innerHeight;
    const visualHeight = vv ? Math.round(vv.height) : layoutHeight;
    const offsetTop = vv ? Math.round(vv.offsetTop) : 0;
    const rawKb = Math.max(0, Math.round(layoutHeight - visualHeight - offsetTop));
    const kbOpen = rawKb >= thresholdPx && isEditable(document.activeElement);
    const kbHeight = kbOpen ? rawKb : 0;

    root.style.setProperty("--atl-vvh", `${visualHeight}px`);
    root.style.setProperty("--atl-kb-height", `${kbHeight}px`);
    root.dataset.keyboardOpen = kbOpen ? "true" : "false";
  };

  const scheduleUpdate = () => {
    if (!rafId) rafId = window.requestAnimationFrame(applyMetrics);
  };

  const onFocusIn = (event) => {
    if (!isEditable(event.target)) return;
    scheduleUpdate();
    window.setTimeout(() => {
      if (document.activeElement === event.target && typeof event.target.scrollIntoView === "function") {
        event.target.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }, 240);
  };

  const onFocusOut = () => window.setTimeout(scheduleUpdate, 120);

  applyMetrics();

  if (vv) {
    vv.addEventListener("resize", scheduleUpdate);
    vv.addEventListener("scroll", scheduleUpdate);
  }
  window.addEventListener("resize", scheduleUpdate);
  window.addEventListener("orientationchange", scheduleUpdate);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    if (vv) {
      vv.removeEventListener("resize", scheduleUpdate);
      vv.removeEventListener("scroll", scheduleUpdate);
    }
    window.removeEventListener("resize", scheduleUpdate);
    window.removeEventListener("orientationchange", scheduleUpdate);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("focusout", onFocusOut, true);
  };
}

/* --- src/core/sanitize.js --- */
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

/* --- src/core/validators.js --- */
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

/* --- src/core/money.js --- */
export const CURRENCY_MINOR_UNITS = Object.freeze({
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0,
  RUB: 2, USD: 2, EUR: 2, GBP: 2, CHF: 2, CNY: 2, KZT: 2, BYN: 2, TRY: 2, AED: 2,
  KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3
});

export function getMinorUnits(currency = "RUB", customMap = null) {
  const code = String(currency || "RUB").toUpperCase();
  if (customMap && Number.isInteger(customMap[code])) return customMap[code];
  return Object.prototype.hasOwnProperty.call(CURRENCY_MINOR_UNITS, code)
    ? CURRENCY_MINOR_UNITS[code]
    : 2;
}

function pow10(exp) {
  return 10n ** BigInt(exp);
}

export function roundHalfUpDiv(numerator, denominator) {
  let num = BigInt(numerator);
  let den = BigInt(denominator);
  if (den === 0n) throw new RangeError("Division by zero in monetary calculation");
  if (den < 0n) { num = -num; den = -den; }
  const sign = num < 0n ? -1n : 1n;
  const absNum = num < 0n ? -num : num;
  const quotient = absNum / den;
  const remainder = absNum % den;
  const rounded = remainder * 2n >= den ? quotient + 1n : quotient;
  return sign * rounded;
}

export function createMoney(amountMinor, currency = "RUB", minorUnits = getMinorUnits(currency)) {
  const code = String(currency || "RUB").toUpperCase();
  const units = Number.isInteger(minorUnits) ? minorUnits : getMinorUnits(code);
  return Object.freeze({ amount: BigInt(amountMinor), currency: code, minorUnits: units });
}

export function parseMoney(input, currency = "RUB", minorUnits = getMinorUnits(currency)) {
  const code = String(currency || "RUB").toUpperCase();
  const units = Number.isInteger(minorUnits) ? minorUnits : getMinorUnits(code);
  const raw = String(input ?? "").replace(/[\s\u00A0_]/g, "").replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid monetary string: "${input}"`);

  const isNegative = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");

  let minorAbs;
  if (fracPart.length <= units) {
    const padded = fracPart.padEnd(units, "0");
    minorAbs = BigInt(intPart) * pow10(units) + (padded ? BigInt(padded) : 0n);
  } else {
    const scaleDown = pow10(fracPart.length - units);
    minorAbs = roundHalfUpDiv(BigInt(intPart + fracPart), scaleDown);
  }
  const amount = isNegative && minorAbs !== 0n ? -minorAbs : minorAbs;
  return createMoney(amount, code, units);
}

function assertSameCurrency(a, b) {
  if (a.currency !== b.currency || a.minorUnits !== b.minorUnits) {
    throw new TypeError(`Currency mismatch: ${a.currency} vs ${b.currency}`);
  }
}

export function addMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount + b.amount, a.currency, a.minorUnits);
}

export function subMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount - b.amount, a.currency, a.minorUnits);
}

export function mulMoney(money, factorStr) {
  const raw = String(factorStr ?? "").trim().replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid multiplier: "${factorStr}"`);
  const isNeg = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");
  const factorInt = BigInt(intPart + fracPart) * (isNeg ? -1n : 1n);
  return createMoney(roundHalfUpDiv(money.amount * factorInt, pow10(fracPart.length)), money.currency, money.minorUnits);
}

export function divMoney(money, divisorStr) {
  const raw = String(divisorStr ?? "").trim().replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid divisor: "${divisorStr}"`);
  const isNeg = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");
  const divisorInt = BigInt(intPart + fracPart) * (isNeg ? -1n : 1n);
  return createMoney(roundHalfUpDiv(money.amount * pow10(fracPart.length), divisorInt), money.currency, money.minorUnits);
}

export function percentMoney(money, percentStr) {
  const scaled = mulMoney(money, percentStr);
  return createMoney(roundHalfUpDiv(scaled.amount, 100n), money.currency, money.minorUnits);
}

export function convertMoney(money, targetCurrency, rateStr, targetMinorUnits = getMinorUnits(targetCurrency)) {
  const raw = String(rateStr ?? "").trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid FX rate: "${rateStr}"`);
  const [intPart, fracPart = ""] = raw.split(".");
  const rateInt = BigInt(intPart + fracPart);
  const numerator = money.amount * rateInt * pow10(targetMinorUnits);
  const denominator = pow10(money.minorUnits) * pow10(fracPart.length);
  return createMoney(roundHalfUpDiv(numerator, denominator), targetCurrency, targetMinorUnits);
}

export function toDecimalString(money) {
  const sign = money.amount < 0n ? "-" : "";
  const abs = money.amount < 0n ? -money.amount : money.amount;
  if (money.minorUnits === 0) return `${sign}${abs.toString()}`;
  const str = abs.toString().padStart(money.minorUnits + 1, "0");
  const splitIdx = str.length - money.minorUnits;
  return `${sign}${str.slice(0, splitIdx)}.${str.slice(splitIdx)}`;
}

export function formatMoney(money, { locale = "ru-RU", showSymbol = true, trimZeroDecimals = false } = {}) {
  const decimalStr = toDecimalString(money);
  const [intPart, fracPart = ""] = decimalStr.replace("-", "").split(".");
  const sign = money.amount < 0n ? "−" : "";
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  const hideFrac = trimZeroDecimals && (!fracPart || /^0+$/.test(fracPart));
  const sep = locale.startsWith("ru") ? "," : ".";
  const numPart = money.minorUnits > 0 && !hideFrac ? `${groupedInt}${sep}${fracPart}` : groupedInt;
  if (!showSymbol) return `${sign}${numPart}`;

  let symbol = money.currency;
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: money.currency,
      currencyDisplay: "narrowSymbol"
    }).formatToParts(0);
    symbol = parts.find((p) => p.type === "currency")?.value || money.currency;
  } catch {
    symbol = money.currency;
  }
  return locale.startsWith("ru") ? `${sign}${numPart}\u00A0${symbol}` : `${sign}${symbol}${numPart}`;
}

export function serializeMoney(money) {
  return { amount_minor: money.amount.toString(), currency: money.currency, minor_units: money.minorUnits };
}

export function deserializeMoney(dto) {
  if (!dto || dto.amount_minor === undefined) throw new TypeError("Invalid serialized money object");
  return createMoney(BigInt(String(dto.amount_minor)), dto.currency, dto.minor_units);
}

/* --- src/core/idb-store.js --- */
const DB_VERSION = 1;
const LOCK_PREFIX = "atlant:idb-lock:";

export async function sha256Hex16(input) {
  const text = String(input ?? "");
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
    const bytes = new Uint8Array(hashBuffer);
    let hex = "";
    for (let i = 0; i < 8; i += 1) hex += bytes[i].toString(16).padStart(2, "0");
    return hex;
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export async function buildUserDbName(appId, userId) {
  if (!appId || !userId) throw new Error("Both appId and userId are required for user-scoped IndexedDB");
  const cleanApp = String(appId).toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const hash16 = await sha256Hex16(userId);
  return `atlant_${cleanApp}_${hash16}`;
}

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function waitForTx(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
  });
}

export class AtlantIDBStore {
  constructor({ appId, userId }) {
    this.appId = appId;
    this.userId = userId;
    this.dbName = null;
    this.db = null;
  }

  async open() {
    if (this.db) return this.db;
    this.dbName = await buildUserDbName(this.appId, this.userId);
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("records")) {
          const records = db.createObjectStore("records", { keyPath: "pk" });
          records.createIndex("by_entity", "entity", { unique: false });
          records.createIndex("by_updated", "updated_at", { unique: false });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          const outbox = db.createObjectStore("outbox", { keyPath: "mutation_id" });
          outbox.createIndex("by_created", "created_at", { unique: false });
        }
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
        if (!db.objectStoreNames.contains("sync_log")) db.createObjectStore("sync_log", { keyPath: "seq" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error(`Cannot open ${this.dbName}`));
      req.onblocked = () => reject(new Error(`IndexedDB ${this.dbName} is blocked`));
    });
    this.unlockForUser();
    return this.db;
  }

  close() {
    if (this.db) { this.db.close(); this.db = null; }
  }

  static makePk(entity, id) { return `${entity}:${id}`; }

  async _tx(storeNames, mode, fn) {
    const db = await this.open();
    const tx = db.transaction(storeNames, mode);
    const result = await fn(tx);
    await waitForTx(tx);
    return result;
  }

  async putRecord(entity, id, payload, meta = {}) {
    const record = {
      pk: AtlantIDBStore.makePk(entity, id),
      entity, id, payload,
      server_version: meta.server_version ?? 0,
      deleted_at: meta.deleted_at ?? null,
      updated_at: meta.updated_at ?? new Date().toISOString()
    };
    await this._tx(["records"], "readwrite", (tx) => tx.objectStore("records").put(record));
    return record;
  }

  async getRecord(entity, id) {
    const db = await this.open();
    return promisifyRequest(db.transaction(["records"], "readonly").objectStore("records").get(AtlantIDBStore.makePk(entity, id)));
  }

  async listRecords(entity, { includeDeleted = false } = {}) {
    const db = await this.open();
    const all = await promisifyRequest(db.transaction(["records"], "readonly").objectStore("records").index("by_entity").getAll(entity));
    return includeDeleted ? all : all.filter((r) => !r.deleted_at);
  }

  async removeRecordHard(entity, id) {
    await this._tx(["records"], "readwrite", (tx) => tx.objectStore("records").delete(AtlantIDBStore.makePk(entity, id)));
  }

  async enqueueMutation(mutation) {
    const entry = {
      mutation_id: mutation.mutation_id || crypto.randomUUID(),
      entity: mutation.entity,
      record_id: mutation.record_id,
      op: mutation.op,
      payload: mutation.payload ?? null,
      expected_server_version: mutation.expected_server_version ?? 0,
      created_at: mutation.created_at || new Date().toISOString(),
      attempts: mutation.attempts ?? 0,
      last_error: mutation.last_error ?? null
    };
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").put(entry));
    return entry;
  }

  async getOutbox() {
    const db = await this.open();
    return promisifyRequest(db.transaction(["outbox"], "readonly").objectStore("outbox").index("by_created").getAll());
  }

  async countOutbox() {
    const db = await this.open();
    return promisifyRequest(db.transaction(["outbox"], "readonly").objectStore("outbox").count());
  }

  async removeOutboxItem(mutationId) {
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").delete(mutationId));
  }

  async updateOutboxItem(entry) {
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").put(entry));
  }

  async getMeta(key, fallback = null) {
    const db = await this.open();
    const row = await promisifyRequest(db.transaction(["meta"], "readonly").objectStore("meta").get(key));
    return row ? row.value : fallback;
  }

  async setMeta(key, value) {
    await this._tx(["meta"], "readwrite", (tx) => tx.objectStore("meta").put({ key, value, updated_at: new Date().toISOString() }));
  }

  async exportSnapshot() {
    const db = await this.open();
    const tx = db.transaction(["records", "outbox", "meta"], "readonly");
    const [records, outbox, meta] = await Promise.all([
      promisifyRequest(tx.objectStore("records").getAll()),
      promisifyRequest(tx.objectStore("outbox").getAll()),
      promisifyRequest(tx.objectStore("meta").getAll())
    ]);
    return { schema: "atlant-idb-export/v1", appId: this.appId, dbName: this.dbName, exportedAt: new Date().toISOString(), records, outbox, meta };
  }

  lockForUser() {
    if (!this.dbName) return;
    try { localStorage.setItem(`${LOCK_PREFIX}${this.dbName}`, JSON.stringify({ locked: true, lockedAt: new Date().toISOString() })); } catch {}
    this.close();
  }

  unlockForUser() {
    if (!this.dbName) return;
    try { localStorage.removeItem(`${LOCK_PREFIX}${this.dbName}`); } catch {}
  }

  async isLocked() {
    const name = this.dbName || (await buildUserDbName(this.appId, this.userId));
    try { return Boolean(localStorage.getItem(`${LOCK_PREFIX}${name}`)); } catch { return false; }
  }

  async destroy() {
    const name = this.dbName || (await buildUserDbName(this.appId, this.userId));
    this.close();
    this.unlockForUser();
    await new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error(`Delete blocked for ${name}`));
    });
  }
}

/* --- src/core/sync-engine.js --- */
export class SyncEngine {
  constructor({ store, transport, pageSize = 200, onConflict = null, onStatusChange = null }) {
    if (!store) throw new Error("SyncEngine requires an AtlantIDBStore instance");
    if (!transport) throw new Error("SyncEngine requires a transport adapter");
    this.store = store;
    this.transport = transport;
    this.pageSize = pageSize;
    this.onConflict = onConflict;
    this.onStatusChange = onStatusChange;
    this.status = navigator.onLine ? "idle" : "offline";
    this.lastSyncedAt = null;
    this.lastError = null;
    this._syncing = false;
    this._listeners = new Set();

    this._onOnline = () => { this._setStatus("idle"); this.syncNow().catch(() => {}); };
    this._onOffline = () => this._setStatus("offline");
    if (typeof window !== "undefined") {
      window.addEventListener("online", this._onOnline);
      window.addEventListener("offline", this._onOffline);
    }
  }

  destroy() {
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this._onOnline);
      window.removeEventListener("offline", this._onOffline);
    }
    this._listeners.clear();
  }

  subscribe(listener) {
    this._listeners.add(listener);
    listener(this.getState());
    return () => this._listeners.delete(listener);
  }

  getState() { return { status: this.status, lastSyncedAt: this.lastSyncedAt, lastError: this.lastError }; }

  _setStatus(status, error = null) {
    this.status = status;
    this.lastError = error ? String(error.message || error) : null;
    const state = this.getState();
    this.onStatusChange?.(state);
    for (const listener of this._listeners) listener(state);
  }

  async queueChange({ entity, record_id, op, payload = null }) {
    const existing = await this.store.getRecord(entity, record_id);
    const expectedVersion = existing?.server_version ?? 0;
    const now = new Date().toISOString();
    await this.store.putRecord(entity, record_id, op === "delete" ? (existing?.payload ?? null) : payload, {
      server_version: expectedVersion,
      deleted_at: op === "delete" ? now : null,
      updated_at: now
    });
    const mutation = await this.store.enqueueMutation({
      mutation_id: crypto.randomUUID(),
      entity, record_id, op, payload,
      expected_server_version: expectedVersion
    });
    if (navigator.onLine) this.syncNow().catch(() => {});
    return mutation;
  }

  async pushOutbox() {
    const outbox = await this.store.getOutbox();
    let pushed = 0;
    for (const item of outbox) {
      const response = await this.transport.pushMutation({
        mutation_id: item.mutation_id,
        entity: item.entity,
        record_id: item.record_id,
        op: item.op,
        payload: item.payload,
        expected_server_version: item.expected_server_version
      });

      if (response.status === 200 || response.status === 201) {
        await this.store.putRecord(item.entity, item.record_id, response.record?.payload ?? item.payload, {
          server_version: response.record?.server_version ?? item.expected_server_version + 1,
          deleted_at: response.record?.deleted_at ?? (item.op === "delete" ? new Date().toISOString() : null),
          updated_at: response.record?.updated_at ?? new Date().toISOString()
        });
        await this.store.removeOutboxItem(item.mutation_id);
        pushed += 1;
        continue;
      }

      if (response.status === 410) {
        await this.store.putRecord(item.entity, item.record_id, null, {
          server_version: response.server_version ?? item.expected_server_version + 1,
          deleted_at: response.deleted_at || new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
        await this.store.removeOutboxItem(item.mutation_id);
        pushed += 1;
        continue;
      }

      if (response.status === 409) {
        const resolution = this.onConflict
          ? await this.onConflict({ localMutation: item, serverRecord: response.server_record })
          : { strategy: "server-wins" };
        if (resolution?.strategy === "retry-with-merged" && resolution.payload) {
          await this.store.updateOutboxItem({
            ...item,
            payload: resolution.payload,
            expected_server_version: response.server_record?.server_version ?? item.expected_server_version,
            attempts: item.attempts + 1,
            last_error: "409 merged retry"
          });
        } else {
          if (response.server_record) {
            await this.store.putRecord(item.entity, item.record_id, response.server_record.payload, {
              server_version: response.server_record.server_version,
              deleted_at: response.server_record.deleted_at ?? null,
              updated_at: response.server_record.updated_at ?? new Date().toISOString()
            });
          }
          await this.store.removeOutboxItem(item.mutation_id);
        }
        continue;
      }

      await this.store.updateOutboxItem({
        ...item,
        attempts: item.attempts + 1,
        last_error: response.error || `HTTP ${response.status}`
      });
      throw new Error(response.error || `Sync push failed with HTTP ${response.status}`);
    }
    return pushed;
  }

  async pullChanges() {
    let cursor = Number(await this.store.getMeta("last_seq", 0)) || 0;
    let totalPulled = 0;
    let hasMore = true;

    while (hasMore) {
      const page = await this.transport.pullChanges({ after_seq: cursor, limit: this.pageSize });
      const safeXmin = page.safe_xmin != null ? BigInt(page.safe_xmin) : null;
      const changes = Array.isArray(page.changes) ? page.changes : [];

      for (const change of changes) {
        if (safeXmin !== null && change.txid != null && BigInt(change.txid) >= safeXmin) {
          hasMore = false;
          break;
        }
        await this.store.putRecord(change.entity, change.record_id, change.deleted_at ? null : change.payload, {
          server_version: change.server_version,
          deleted_at: change.deleted_at ?? null,
          updated_at: change.updated_at ?? new Date().toISOString()
        });
        if (typeof change.seq === "number" && change.seq > cursor) cursor = change.seq;
        totalPulled += 1;
      }

      await this.store.setMeta("last_seq", cursor);
      if (safeXmin !== null) await this.store.setMeta("last_safe_xmin", safeXmin.toString());
      hasMore = Boolean(page.has_more) && changes.length > 0 && hasMore;
    }
    return totalPulled;
  }

  async syncNow() {
    if (!navigator.onLine) { this._setStatus("offline"); return { ok: false, reason: "offline" }; }
    if (this._syncing) return { ok: true, reason: "in-progress" };
    this._syncing = true;
    this._setStatus("syncing");
    try {
      const pushed = await this.pushOutbox();
      const pulled = await this.pullChanges();
      this.lastSyncedAt = new Date().toISOString();
      await this.store.setMeta("last_synced_at", this.lastSyncedAt);
      this._setStatus("synced");
      return { ok: true, pushed, pulled };
    } catch (error) {
      this._setStatus("error", error);
      return { ok: false, error };
    } finally {
      this._syncing = false;
    }
  }

  async flushBeforeLogout() {
    const pending = await this.store.countOutbox();
    if (pending === 0) return { clean: true, pending: 0 };
    const result = await this.syncNow();
    const remaining = await this.store.countOutbox();
    return { clean: result.ok && remaining === 0, pending: remaining, error: result.error || null };
  }
}

/* --- src/core/update-guard.js --- */
export class UpdateGuard {
  constructor({ onUpdateReady = null } = {}) {
    this._locks = new Map();
    this._waitingWorker = null;
    this._pendingReload = false;
    this._onUpdateReady = onUpdateReady;
    this._listeners = new Set();
  }

  acquire(reason = "operation") {
    const token = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    this._locks.set(token, { reason, acquiredAt: Date.now() });
    this._emit();
    return token;
  }

  release(token) {
    if (!this._locks.has(token)) return;
    this._locks.delete(token);
    this._emit();
    if (this._pendingReload && !this.isBusy()) this.applyUpdate();
  }

  isBusy() { return this._locks.size > 0; }
  getActiveReasons() { return Array.from(this._locks.values()).map((entry) => entry.reason); }
  hasPendingUpdate() { return Boolean(this._waitingWorker); }

  setWaitingWorker(worker) {
    this._waitingWorker = worker;
    this._emit();
    if (worker) this._onUpdateReady?.({ busy: this.isBusy(), reasons: this.getActiveReasons() });
  }

  requestUpdate() {
    if (!this._waitingWorker) return false;
    if (this.isBusy()) { this._pendingReload = true; this._emit(); return false; }
    return this.applyUpdate();
  }

  applyUpdate() {
    if (!this._waitingWorker || this.isBusy()) return false;
    this._pendingReload = false;
    this._waitingWorker.postMessage({ type: "ATLANT_SKIP_WAITING" });
    return true;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    fn(this.getSnapshot());
    return () => this._listeners.delete(fn);
  }

  getSnapshot() {
    return { busy: this.isBusy(), reasons: this.getActiveReasons(), hasUpdate: this.hasPendingUpdate(), queuedReload: this._pendingReload };
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) fn(snap);
  }
}

/* --- src/core/sw-kit.js --- */
const SUPABASE_HOST_RE = /(^|\.)supabase\.co$/i;

export function isSupabaseOrAuthRequest(requestUrl) {
  try {
    const url = typeof requestUrl === "string" ? new URL(requestUrl) : requestUrl;
    if (SUPABASE_HOST_RE.test(url.hostname)) return true;
    if (url.pathname.includes("/auth/v1/")) return true;
    if (url.pathname.includes("/rest/v1/")) return true;
    if (url.pathname.includes("/realtime/v1/")) return true;
    return false;
  } catch {
    return true;
  }
}

export function buildCacheName(appId, version, bucket = "static") {
  const cleanApp = String(appId || "id").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const cleanVer = String(version || "1.0.0").replace(/[^a-zA-Z0-9._-]/g, "");
  return `atlant-${cleanApp}-${bucket}-v${cleanVer}`;
}

export function initAtlantServiceWorker({ appId, version, basePath = "/", precacheUrls = [] }) {
  const scopePrefix = `atlant-${String(appId).toLowerCase().replace(/[^a-z0-9-]/g, "")}-`;
  const staticCache = buildCacheName(appId, version, "static");
  const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const offlineFallbackUrl = `${normalizedBase}index.html`;

  self.addEventListener("install", (event) => {
    event.waitUntil(
      caches.open(staticCache).then((cache) =>
        cache.addAll(precacheUrls.map((url) => new Request(url, { cache: "reload" })))
      )
    );
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith(scopePrefix) && key !== staticCache).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })());
  });

  self.addEventListener("message", (event) => {
    if (event.data?.type === "ATLANT_SKIP_WAITING") self.skipWaiting();
  });

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);

    if (isSupabaseOrAuthRequest(url)) {
      event.respondWith(fetch(request));
      return;
    }

    if (url.origin !== self.location.origin) return;
    if (!url.pathname.startsWith(normalizedBase)) return;

    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(staticCache).then((cache) => cache.put(offlineFallbackUrl, copy));
            }
            return response;
          })
          .catch(() => caches.match(offlineFallbackUrl))
      );
      return;
    }

    event.respondWith(
      caches.open(staticCache).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") cache.put(request, response.clone());
            return response;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response("Offline", { status: 503 });
      })
    );
  });
}

export async function registerAtlantServiceWorker({ swPath = "sw.js", basePath = "/", updateGuard = null } = {}) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const scriptUrl = `${normalizedBase}${swPath.replace(/^\/+/, "")}`;

  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading || updateGuard?.isBusy()) return;
    reloading = true;
    window.location.reload();
  });

  const registration = await navigator.serviceWorker.register(scriptUrl, {
    scope: normalizedBase,
    type: "module",
    updateViaCache: "none"
  });

  const attachWaiting = (worker) => {
    if (worker && updateGuard) updateGuard.setWaitingWorker(worker);
  };
  if (registration.waiting) attachWaiting(registration.waiting);

  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener("statechange", () => {
      if (installing.state === "installed" && navigator.serviceWorker.controller) attachWaiting(installing);
    });
  });

  return registration;
}

/* --- src/ui/icons.js --- */
const ICON_PATHS = Object.freeze({
  infinity: '<path d="M7.5 8.5C4.8 8.5 3 10.1 3 12s1.8 3.5 4.5 3.5c2.7 0 4.3-2.2 4.5-3.5.2-1.3 1.8-3.5 4.5-3.5 2.7 0 4.5 1.6 4.5 3.5s-1.8 3.5-4.5 3.5c-2.7 0-4.3-2.2-4.5-3.5-.2-1.3-1.8-3.5-4.5-3.5Z"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z"/><path d="M9.5 20.5v-6h5v6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1Z"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M15.5 12.5h5.5"/><circle cx="16.5" cy="12.5" r="0.8" fill="currentColor"/>',
  "check-circle": '<circle cx="12" cy="12" r="8.5"/><path d="m8.8 12.3 2.2 2.2 4.4-4.6"/>',
  dumbbell: '<path d="M6.5 8v8M17.5 8v8M4 9.5v5M20 9.5v5M6.5 12h11"/>',
  briefcase: '<rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  "chevron-left": '<path d="m14.5 6-6 6 6 6"/>',
  "chevron-right": '<path d="m9.5 6 6 6-6 6"/>',
  "chevron-down": '<path d="m6 9.5 6 6 6-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3.5V6.5M16 3.5V6.5M3.5 9.5h17"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v4.5M12 16h.01"/>',
  inbox: '<path d="M4 13.5 6.2 5.5A1.5 1.5 0 0 1 7.6 4.5h8.8a1.5 1.5 0 0 1 1.4 1l2.2 8v4.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-4.5Z"/><path d="M4 13.5h4.5l1.5 2h4l1.5-2H20"/>',
  "arrow-up-right": '<path d="M7 17 17 7M9 7h8v8"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5"/>',
  shield: '<path d="M12 3.5 5 6.5v5.2c0 4.3 3 7.7 7 8.8 4-1.1 7-4.5 7-8.8V6.5l-7-3Z"/>'
});

export function createIcon(name, { size = 20, strokeWidth = 1.75, className = "" } = {}) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.innerHTML = ICON_PATHS[name] || ICON_PATHS.grid;
  return svg;
}

export function listIconNames() {
  return Object.keys(ICON_PATHS);
}

/* --- src/ui/primitives.js --- */
export function createButton({ label = "", variant = "primary", size = "md", block = false, icon = null, type = "button", disabled = false, onClick = null } = {}) {
  const btn = document.createElement("button");
  btn.type = type;
  btn.disabled = disabled;
  btn.className = ["atl-btn", `atl-btn--${variant}`, size === "sm" ? "atl-btn--sm" : "", block ? "atl-btn--block" : ""].filter(Boolean).join(" ");
  if (icon) btn.appendChild(typeof icon === "string" ? createIcon(icon, { size: 17 }) : icon);
  if (label) {
    const span = document.createElement("span");
    span.textContent = label;
    btn.appendChild(span);
  }
  if (onClick) btn.addEventListener("click", onClick);
  return btn;
}

export function createIconButton({ icon, ariaLabel, size = "md", disabled = false, onClick = null } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.disabled = disabled;
  btn.className = `atl-icon-btn ${size === "sm" ? "atl-icon-btn--sm" : ""}`.trim();
  btn.setAttribute("aria-label", ariaLabel || icon || "Действие");
  btn.appendChild(typeof icon === "string" ? createIcon(icon, { size: size === "sm" ? 16 : 20 }) : icon);
  if (onClick) btn.addEventListener("click", onClick);
  return btn;
}

export function createGlassCard({ variant = "default", semantic = "", interactive = false, tag = "div", content = null } = {}) {
  const el = document.createElement(tag);
  const classes = ["atl-glass", variant === "hero" ? "atl-card--hero" : "atl-card"];
  if (variant === "hero") classes.push("atl-glass--hero");
  if (variant === "elevated") classes.push("atl-glass--elevated");
  if (semantic) classes.push(`atl-glass--${semantic}`);
  if (interactive) classes.push("atl-glass--interactive");
  el.className = classes.join(" ");
  if (typeof content === "string") el.textContent = content;
  else if (content instanceof Node) el.appendChild(content);
  else if (Array.isArray(content)) content.forEach((n) => n instanceof Node && el.appendChild(n));
  return el;
}

export function createListItem({ title, meta = "", icon = null, trailing = null, chevron = false, onClick = null } = {}) {
  const el = document.createElement(onClick ? "button" : "div");
  if (onClick) el.type = "button";
  el.className = `atl-glass ${onClick ? "atl-glass--interactive " : ""}atl-list-item`;
  if (icon) {
    const iconBox = document.createElement("span");
    iconBox.className = "atl-list-item__icon";
    iconBox.appendChild(typeof icon === "string" ? createIcon(icon, { size: 19 }) : icon);
    el.appendChild(iconBox);
  }
  const body = document.createElement("div");
  body.className = "atl-list-item__body";
  const titleEl = document.createElement("span");
  titleEl.className = "atl-list-item__title";
  titleEl.textContent = String(title ?? "");
  body.appendChild(titleEl);
  if (meta) {
    const metaEl = document.createElement("span");
    metaEl.className = "atl-list-item__meta";
    metaEl.textContent = String(meta);
    body.appendChild(metaEl);
  }
  el.appendChild(body);
  if (trailing || chevron) {
    const trail = document.createElement("div");
    trail.className = "atl-list-item__trail";
    if (typeof trailing === "string") {
      const span = document.createElement("span");
      span.className = "atl-tabular";
      span.textContent = trailing;
      trail.appendChild(span);
    } else if (trailing instanceof Node) trail.appendChild(trailing);
    if (chevron) trail.appendChild(createIcon("chevron-right", { size: 16 }));
    el.appendChild(trail);
  }
  if (onClick) el.addEventListener("click", onClick);
  return el;
}

export function createSegmentedControl({ options = [], value = null, onChange = null } = {}) {
  const root = document.createElement("div");
  root.className = "atl-segmented";
  root.setAttribute("role", "tablist");
  root.style.setProperty("--atl-seg-count", String(Math.max(1, options.length)));
  const indicator = document.createElement("div");
  indicator.className = "atl-segmented__indicator";
  indicator.setAttribute("aria-hidden", "true");
  root.appendChild(indicator);
  let currentIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const buttons = [];

  const selectIndex = (idx, emit = true) => {
    if (idx < 0 || idx >= options.length) return;
    currentIdx = idx;
    root.style.setProperty("--atl-seg-index", String(idx));
    buttons.forEach((b, i) => { b.setAttribute("aria-selected", i === idx ? "true" : "false"); b.tabIndex = i === idx ? 0 : -1; });
    if (emit) onChange?.(options[idx].value, options[idx], idx);
  };

  options.forEach((opt, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atl-segmented__btn";
    btn.setAttribute("role", "tab");
    btn.textContent = opt.label;
    btn.addEventListener("click", () => selectIndex(idx, true));
    buttons.push(btn);
    root.appendChild(btn);
  });
  selectIndex(currentIdx, false);

  return {
    element: root,
    setValue(val) { const idx = options.findIndex((o) => o.value === val); if (idx >= 0) selectIndex(idx, false); },
    getValue: () => options[currentIdx]?.value
  };
}

export function createProgressBar({ value = 0, max = 100, ariaLabel = "Прогресс" } = {}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const track = document.createElement("div");
  track.className = "atl-progress-bar";
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", ariaLabel);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(max));
  track.setAttribute("aria-valuenow", String(value));
  const fill = document.createElement("div");
  fill.className = "atl-progress-bar__fill";
  fill.style.width = `${pct.toFixed(1)}%`;
  track.appendChild(fill);
  return {
    element: track,
    update(nextVal, nextMax = max) {
      const nextPct = nextMax > 0 ? Math.max(0, Math.min(100, (nextVal / nextMax) * 100)) : 0;
      track.setAttribute("aria-valuenow", String(nextVal));
      fill.style.width = `${nextPct.toFixed(1)}%`;
    }
  };
}

export function createProgressRing({ value = 0, max = 100, size = 56, strokeWidth = 5, label = null, tone = "accent" } = {}) {
  const toneMap = {
    accent: "var(--atl-accent)",
    income: "var(--atl-semantic-income)",
    expense: "var(--atl-semantic-expense)",
    savings: "var(--atl-semantic-savings)"
  };
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const wrap = document.createElement("div");
  wrap.className = "atl-ring";
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "atl-ring__svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);

  const track = document.createElementNS(svgNS, "circle");
  track.setAttribute("class", "atl-ring__track");
  track.setAttribute("cx", String(size / 2));
  track.setAttribute("cy", String(size / 2));
  track.setAttribute("r", String(radius));
  track.setAttribute("stroke-width", String(strokeWidth));

  const arc = document.createElementNS(svgNS, "circle");
  arc.setAttribute("class", "atl-ring__value");
  arc.setAttribute("cx", String(size / 2));
  arc.setAttribute("cy", String(size / 2));
  arc.setAttribute("r", String(radius));
  arc.setAttribute("stroke-width", String(strokeWidth));
  arc.setAttribute("stroke-dasharray", String(circumference));
  arc.setAttribute("stroke-dashoffset", String(circumference * (1 - ratio)));
  arc.style.stroke = toneMap[tone] || toneMap.accent;

  svg.append(track, arc);
  wrap.appendChild(svg);

  const labelEl = document.createElement("span");
  labelEl.className = "atl-ring__label";
  if (label !== null) { labelEl.textContent = String(label); wrap.appendChild(labelEl); }

  return {
    element: wrap,
    update(nextVal, nextMax = max, nextLabel = undefined) {
      const r = nextMax > 0 ? Math.max(0, Math.min(1, nextVal / nextMax)) : 0;
      arc.setAttribute("stroke-dashoffset", String(circumference * (1 - r)));
      if (nextLabel !== undefined) {
        labelEl.textContent = String(nextLabel);
        if (!labelEl.parentNode) wrap.appendChild(labelEl);
      }
    }
  };
}

export function createSearchBar({ placeholder = "Поиск…", value = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap atl-input-wrap--pill";
  const prefix = document.createElement("span");
  prefix.className = "atl-input-wrap__prefix";
  prefix.appendChild(createIcon("search", { size: 17 }));
  const input = document.createElement("input");
  input.type = "search";
  input.className = "atl-input";
  input.placeholder = placeholder;
  input.value = value;
  input.setAttribute("aria-label", placeholder);
  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "atl-input-wrap__action";
  clearBtn.style.display = value ? "inline-flex" : "none";
  clearBtn.setAttribute("aria-label", "Очистить поиск");
  clearBtn.appendChild(createIcon("close", { size: 15 }));
  const syncClear = () => { clearBtn.style.display = input.value ? "inline-flex" : "none"; };
  input.addEventListener("input", () => { syncClear(); onInput?.(input.value); });
  clearBtn.addEventListener("click", () => { input.value = ""; syncClear(); onInput?.(""); input.focus(); });
  wrap.append(prefix, input, clearBtn);
  return { element: wrap, input };
}

export function createFilter({ items = [], selected = [], multiple = false, onChange = null } = {}) {
  const row = document.createElement("div");
  row.className = "atl-filter-row";
  row.setAttribute("role", "group");
  const activeSet = new Set(Array.isArray(selected) ? selected : [selected].filter(Boolean));
  const chips = new Map();
  const renderState = () => { for (const [val, btn] of chips.entries()) btn.setAttribute("aria-pressed", activeSet.has(val) ? "true" : "false"); };
  items.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atl-chip";
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      if (multiple) { if (activeSet.has(item.value)) activeSet.delete(item.value); else activeSet.add(item.value); }
      else { activeSet.clear(); activeSet.add(item.value); }
      renderState();
      onChange?.(multiple ? Array.from(activeSet) : item.value);
    });
    chips.set(item.value, btn);
    row.appendChild(btn);
  });
  renderState();
  return { element: row, getSelected: () => (multiple ? Array.from(activeSet) : Array.from(activeSet)[0] ?? null) };
}

export function createAvatar({ name = "", src = "", size = 56 } = {}) {
  const el = document.createElement("div");
  el.className = "atl-avatar";
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.fontSize = `${Math.max(12, Math.round(size * 0.32))}px`;
  const safeSrc = sanitizeUrl(src, { allowRelative: false });
  if (safeSrc) {
    const img = document.createElement("img");
    img.src = safeSrc;
    img.alt = name || "Аватар";
    el.appendChild(img);
  } else {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    el.textContent = parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : (parts[0]?.slice(0, 2) || "ID").toUpperCase();
  }
  return el;
}

export function createProfileHeader({ name = "", atlantId = "", avatarSrc = "", syncStatus = "idle" } = {}) {
  const header = document.createElement("div");
  header.style.cssText = "display:flex;align-items:center;gap:14px;";
  header.appendChild(createAvatar({ name, src: avatarSrc, size: 58 }));
  const info = document.createElement("div");
  info.style.cssText = "display:flex;flex-direction:column;gap:3px;min-width:0;";
  const nameEl = document.createElement("div");
  nameEl.style.cssText = "font-size:1.125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  nameEl.textContent = name || "Аккаунт ATLANT";
  const idEl = document.createElement("div");
  idEl.className = "atl-tabular";
  idEl.style.cssText = "font-size:0.75rem;color:var(--atl-text-tertiary);";
  idEl.textContent = atlantId || "—";
  const badge = document.createElement("div");
  badge.className = "atl-sync-badge";
  badge.dataset.status = syncStatus;
  badge.innerHTML = '<span class="atl-sync-badge__dot"></span>';
  const statusText = document.createElement("span");
  statusText.textContent = syncStatus === "synced" ? "Синхронизировано" : "Ожидание";
  badge.appendChild(statusText);
  info.append(nameEl, idEl, badge);
  header.appendChild(info);
  return header;
}

/* --- src/ui/forms.js --- */
function wrapField({ label = "", error = "", controlEl }) {
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) {
    const labelEl = document.createElement("label");
    labelEl.className = "atl-field__label";
    labelEl.textContent = label;
    field.appendChild(labelEl);
  }
  field.appendChild(controlEl);
  const errorEl = document.createElement("span");
  errorEl.className = "atl-field__error";
  errorEl.style.display = error ? "block" : "none";
  errorEl.textContent = error;
  field.appendChild(errorEl);
  return {
    element: field,
    setError(msg) {
      errorEl.textContent = msg || "";
      errorEl.style.display = msg ? "block" : "none";
      controlEl.classList.toggle("atl-input-wrap--error", Boolean(msg));
    }
  };
}

export function createInput({ label = "", type = "text", name = "", value = "", placeholder = "", pill = false, autocomplete = "off", error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = `atl-input-wrap ${pill ? "atl-input-wrap--pill" : ""}`.trim();
  const input = document.createElement("input");
  input.className = "atl-input";
  input.type = type;
  input.name = name;
  input.value = value;
  input.placeholder = placeholder;
  input.autocomplete = autocomplete;
  if (onInput) input.addEventListener("input", () => onInput(input.value));
  wrap.appendChild(input);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, input, getValue: () => input.value, setValue: (v) => (input.value = v) };
}

export function createNumericInput({ label = "", name = "", value = "", placeholder = "0", allowDecimal = true, allowNegative = false, suffix = "", error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const input = document.createElement("input");
  input.className = "atl-input atl-tabular";
  input.type = "text";
  input.inputMode = allowDecimal ? "decimal" : "numeric";
  input.name = name;
  input.value = value;
  input.placeholder = placeholder;

  const sanitizeNumeric = (raw) => {
    let str = String(raw).replace(/,/g, ".");
    str = str.replace(allowDecimal ? /[^0-9.-]/g : /[^0-9-]/g, "");
    if (!allowNegative) str = str.replace(/-/g, "");
    else str = str.replace(/(?!^)-/g, "");
    if (allowDecimal) {
      const parts = str.split(".");
      if (parts.length > 2) str = `${parts[0]}.${parts.slice(1).join("")}`;
    }
    return str;
  };

  input.addEventListener("input", () => {
    const cleaned = sanitizeNumeric(input.value);
    if (cleaned !== input.value) input.value = cleaned;
    onInput?.(cleaned);
  });
  wrap.appendChild(input);
  if (suffix) {
    const sfx = document.createElement("span");
    sfx.style.cssText = "padding-right:14px;color:var(--atl-text-tertiary);font-size:0.875rem;flex-shrink:0;";
    sfx.textContent = suffix;
    wrap.appendChild(sfx);
  }
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, input, getValue: () => input.value, setValue: (v) => (input.value = sanitizeNumeric(v)) };
}

export function createTextarea({ label = "", name = "", value = "", placeholder = "", rows = 3, error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const textarea = document.createElement("textarea");
  textarea.className = "atl-textarea";
  textarea.name = name;
  textarea.value = value;
  textarea.rows = rows;
  textarea.placeholder = placeholder;
  if (onInput) textarea.addEventListener("input", () => onInput(textarea.value));
  wrap.appendChild(textarea);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, textarea, getValue: () => textarea.value, setValue: (v) => (textarea.value = v) };
}

export function createSelect({ label = "", name = "", options = [], value = "", error = "", onChange = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const select = document.createElement("select");
  select.className = "atl-select";
  select.name = name;
  options.forEach((opt) => {
    const optionEl = document.createElement("option");
    optionEl.value = opt.value;
    optionEl.textContent = opt.label;
    if (opt.value === value) optionEl.selected = true;
    select.appendChild(optionEl);
  });
  if (onChange) select.addEventListener("change", () => onChange(select.value));
  const chevron = document.createElement("span");
  chevron.style.cssText = "position:absolute;right:14px;pointer-events:none;color:var(--atl-text-tertiary);display:inline-flex;";
  chevron.appendChild(createIcon("chevron-down", { size: 17 }));
  wrap.append(select, chevron);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, select, getValue: () => select.value, setValue: (v) => (select.value = v) };
}

export function createCheckbox({ label = "", checked = false, onChange = null } = {}) {
  const root = document.createElement("label");
  root.className = "atl-check";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.className = "atl-sr-only atl-check__input";
  input.checked = Boolean(checked);
  const box = document.createElement("span");
  box.className = "atl-check__box";
  box.appendChild(createIcon("check", { size: 14, strokeWidth: 2.4 }));
  const text = document.createElement("span");
  text.style.fontSize = "var(--atl-text-sm)";
  text.textContent = label;
  input.addEventListener("change", () => onChange?.(input.checked));
  root.append(input, box, text);
  return { element: root, input, isChecked: () => input.checked, setChecked: (v) => (input.checked = Boolean(v)) };
}

export function createSwitch({ checked = false, ariaLabel = "Переключатель", onChange = null } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "atl-switch";
  btn.setAttribute("role", "switch");
  btn.setAttribute("aria-label", ariaLabel);
  btn.setAttribute("aria-checked", checked ? "true" : "false");
  const thumb = document.createElement("span");
  thumb.className = "atl-switch__thumb";
  btn.appendChild(thumb);
  const setChecked = (val, emit = false) => {
    const next = Boolean(val);
    btn.setAttribute("aria-checked", next ? "true" : "false");
    if (emit) onChange?.(next);
  };
  btn.addEventListener("click", () => setChecked(btn.getAttribute("aria-checked") !== "true", true));
  return { element: btn, isChecked: () => btn.getAttribute("aria-checked") === "true", setChecked };
}

export function createStepper({ value = 0, min = -Infinity, max = Infinity, step = 1, format = (v) => String(v), onChange = null } = {}) {
  let current = Math.min(max, Math.max(min, Number(value) || 0));
  const root = document.createElement("div");
  root.className = "atl-stepper";
  const decBtn = document.createElement("button");
  decBtn.type = "button";
  decBtn.className = "atl-icon-btn atl-icon-btn--sm";
  decBtn.setAttribute("aria-label", "Уменьшить");
  decBtn.appendChild(createIcon("minus", { size: 16 }));
  const valEl = document.createElement("span");
  valEl.className = "atl-stepper__value";
  const incBtn = document.createElement("button");
  incBtn.type = "button";
  incBtn.className = "atl-icon-btn atl-icon-btn--sm";
  incBtn.setAttribute("aria-label", "Увеличить");
  incBtn.appendChild(createIcon("plus", { size: 16 }));
  const sync = () => {
    valEl.textContent = format(current);
    decBtn.disabled = current <= min;
    incBtn.disabled = current >= max;
  };
  const apply = (next) => {
    const clamped = Math.min(max, Math.max(min, Number(next.toFixed(6))));
    if (clamped === current) return;
    current = clamped;
    sync();
    onChange?.(current);
  };
  decBtn.addEventListener("click", () => apply(current - step));
  incBtn.addEventListener("click", () => apply(current + step));
  sync();
  root.append(decBtn, valEl, incBtn);
  return { element: root, getValue: () => current, setValue(v) { current = Math.min(max, Math.max(min, Number(v) || 0)); sync(); } };
}

/* --- src/ui/feedback.js --- */
export function createToastManager(container = document.body) {
  let stack = container.querySelector(".atl-toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "atl-toast-stack";
    stack.setAttribute("aria-live", "polite");
    container.appendChild(stack);
  }
  function show({ message, type = "info", durationMs = 2800 } = {}) {
    if (!message) return;
    const toast = document.createElement("div");
    toast.className = "atl-glass atl-glass--elevated atl-toast";
    toast.setAttribute("role", "status");
    const dot = document.createElement("span");
    dot.style.cssText = `width:7px;height:7px;border-radius:999px;flex-shrink:0;background:${
      type === "success" ? "var(--atl-semantic-income)" : type === "error" ? "var(--atl-semantic-expense)" : "var(--atl-accent)"
    };`;
    const text = document.createElement("span");
    text.textContent = String(message);
    toast.append(dot, text);
    stack.appendChild(toast);
    const timer = window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 180ms ease";
      window.setTimeout(() => toast.remove(), 200);
    }, durationMs);
    toast.addEventListener("click", () => { window.clearTimeout(timer); toast.remove(); });
  }
  return { show };
}

export function createSkeleton({ width = "100%", height = "18px", radius = "var(--atl-radius-sm)" } = {}) {
  const el = document.createElement("div");
  el.className = "atl-skeleton";
  el.setAttribute("aria-hidden", "true");
  el.style.width = width;
  el.style.height = height;
  el.style.borderRadius = radius;
  return el;
}

export function createEmptyState({ icon = "inbox", title = "Пока пусто", description = "", actionLabel = "", onAction = null } = {}) {
  const root = document.createElement("div");
  root.className = "atl-state";
  const iconWrap = document.createElement("div");
  iconWrap.className = "atl-state__icon";
  iconWrap.appendChild(createIcon(icon, { size: 22 }));
  const titleEl = document.createElement("h3");
  titleEl.style.cssText = "font-size:1rem;font-weight:600;color:var(--atl-text-primary);";
  titleEl.textContent = title;
  root.append(iconWrap, titleEl);
  if (description) {
    const desc = document.createElement("p");
    desc.style.cssText = "font-size:0.875rem;color:var(--atl-text-secondary);max-width:280px;";
    desc.textContent = description;
    root.appendChild(desc);
  }
  if (actionLabel && onAction) {
    root.appendChild(createButton({ label: actionLabel, variant: "glass", size: "sm", onClick: onAction }));
  }
  return root;
}

export function createErrorState({ title = "Не удалось загрузить данные", description = "Проверьте соединение и повторите попытку", retryLabel = "Повторить", onRetry = null } = {}) {
  return createEmptyState({ icon: "alert", title, description, actionLabel: onRetry ? retryLabel : "", onAction: onRetry });
}

export function createLoadingState({ label = "Загрузка…" } = {}) {
  const root = document.createElement("div");
  root.className = "atl-state";
  root.setAttribute("role", "status");
  const spinner = document.createElement("div");
  spinner.className = "atl-spinner";
  const text = document.createElement("span");
  text.style.cssText = "font-size:0.875rem;color:var(--atl-text-secondary);";
  text.textContent = label;
  root.append(spinner, text);
  return root;
}

/* --- src/ui/nav-lens.js --- */
function isReducedMotion() {
  return (
    document.documentElement.dataset.liteMode === "true" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

export function mountNavLens(container, { items = [], activeId = null, onSelect = null } = {}) {
  if (!container || !items.length) return { setActive() {}, destroy() {} };

  const nav = document.createElement("nav");
  nav.className = "atl-nav-dock";
  nav.setAttribute("aria-label", "Основная навигация");

  const track = document.createElement("div");
  track.className = "atl-nav-dock__track";

  const lens = document.createElement("div");
  lens.className = "atl-nav-lens";
  lens.setAttribute("aria-hidden", "true");
  track.appendChild(lens);

  let activeIdx = Math.max(0, items.findIndex((i) => i.id === activeId));
  const buttons = [];

  items.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atl-nav-item";
    btn.dataset.index = String(idx);
    btn.dataset.id = item.id;
    btn.setAttribute("aria-label", item.label);
    btn.append(
      createIcon(item.icon, { size: 21 }),
      Object.assign(document.createElement("span"), { className: "atl-nav-item__label", textContent: item.label })
    );
    buttons.push(btn);
    track.appendChild(btn);
  });

  nav.appendChild(track);
  container.appendChild(nav);

  let currentX = 0, targetX = 0, velocity = 0, slotWidth = 0, rafId = 0;
  let pointerId = null, isDragging = false, dragStartX = 0, dragMoved = false, dragPreviewIdx = activeIdx;

  const measure = () => {
    const rect = track.getBoundingClientRect();
    slotWidth = rect.width / items.length;
    lens.style.width = `${slotWidth}px`;
    targetX = activeIdx * slotWidth;
    if (!isDragging) {
      currentX = targetX;
      lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    }
  };

  const updateAria = (idx) => {
    buttons.forEach((b, i) => {
      if (i === idx) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  };

  const stepSpring = () => {
    if (isDragging) { rafId = 0; return; }
    if (isReducedMotion()) {
      currentX = targetX;
      velocity = 0;
      lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
      rafId = 0;
      return;
    }
    const force = (targetX - currentX) * 0.24;
    velocity = (velocity + force) * 0.74;
    currentX += velocity;
    if (Math.abs(targetX - currentX) < 0.25 && Math.abs(velocity) < 0.25) {
      currentX = targetX;
      velocity = 0;
      lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
      rafId = 0;
      return;
    }
    lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    rafId = window.requestAnimationFrame(stepSpring);
  };

  const animateToIndex = (idx, emit = false) => {
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    const changed = clamped !== activeIdx;
    activeIdx = clamped;
    updateAria(activeIdx);
    targetX = activeIdx * slotWidth;
    if (isReducedMotion()) {
      currentX = targetX;
      lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    } else if (!rafId) {
      rafId = window.requestAnimationFrame(stepSpring);
    }
    if (emit && changed) onSelect?.(items[activeIdx].id, items[activeIdx], activeIdx);
  };

  const indexFromClientX = (clientX) => {
    const rect = track.getBoundingClientRect();
    const localX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    return Math.min(items.length - 1, Math.max(0, Math.floor(localX / slotWidth)));
  };

  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointerId = e.pointerId;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragPreviewIdx = activeIdx;
    track.setPointerCapture?.(pointerId);
  });

  track.addEventListener("pointermove", (e) => {
    if (!isDragging || e.pointerId !== pointerId) return;
    if (Math.abs(e.clientX - dragStartX) > 6) dragMoved = true;
    const rect = track.getBoundingClientRect();
    const maxOffset = Math.max(0, rect.width - slotWidth);
    currentX = Math.max(0, Math.min(maxOffset, e.clientX - rect.left - slotWidth * 0.5));
    lens.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0) scale(1.03)`;
    const nextPreview = indexFromClientX(e.clientX);
    if (nextPreview !== dragPreviewIdx) {
      dragPreviewIdx = nextPreview;
      updateAria(dragPreviewIdx);
      onSelect?.(items[dragPreviewIdx].id, items[dragPreviewIdx], dragPreviewIdx);
      activeIdx = dragPreviewIdx;
    }
  });

  const finishPointer = (e, cancelled = false) => {
    if (!isDragging || (pointerId !== null && e.pointerId !== pointerId)) return;
    isDragging = false;
    track.releasePointerCapture?.(pointerId);
    pointerId = null;
    if (cancelled) { animateToIndex(activeIdx, false); return; }
    animateToIndex(dragMoved ? dragPreviewIdx : indexFromClientX(e.clientX), true);
  };

  track.addEventListener("pointerup", (e) => finishPointer(e, false));
  track.addEventListener("pointercancel", (e) => finishPointer(e, true));

  const onResize = () => measure();
  window.addEventListener("resize", onResize);
  updateAria(activeIdx);
  measure();

  return {
    element: nav,
    setActive(id, emit = false) {
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) animateToIndex(idx, emit);
    },
    destroy() {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      nav.remove();
    }
  };
}

/* --- src/ui/modal-sheet.js --- */
function lockBodyScroll() {
  const prev = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => { document.body.style.overflow = prev; };
}

export function openModal({ title = "", content = null, footer = null, dismissible = true, updateGuard = null, onClose = null } = {}) {
  const unlockScroll = lockBodyScroll();
  const guardToken = updateGuard?.acquire("modal-open");
  const backdrop = document.createElement("div");
  backdrop.className = "atl-backdrop";
  const modal = document.createElement("div");
  modal.className = "atl-glass atl-glass--elevated atl-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");

  const header = document.createElement("div");
  header.className = "atl-modal__header";
  const h2 = document.createElement("h2");
  h2.style.cssText = "font-size:1.0625rem;font-weight:600;";
  h2.textContent = title;
  header.appendChild(h2);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKeyDown);
    backdrop.remove();
    modal.remove();
    unlockScroll();
    if (guardToken) updateGuard?.release(guardToken);
    onClose?.();
  };
  const onKeyDown = (e) => { if (e.key === "Escape" && dismissible) close(); };

  if (dismissible) {
    header.appendChild(createIconButton({ icon: "close", ariaLabel: "Закрыть", size: "sm", onClick: close }));
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", onKeyDown);
  }

  const body = document.createElement("div");
  body.className = "atl-modal__body";
  if (typeof content === "string") body.textContent = content;
  else if (content instanceof Node) body.appendChild(content);

  modal.append(header, body);
  if (footer instanceof Node) {
    const foot = document.createElement("div");
    foot.className = "atl-modal__footer";
    foot.appendChild(footer);
    modal.appendChild(foot);
  }
  document.body.append(backdrop, modal);
  return { close, element: modal };
}

export function openBottomSheet({ title = "", content = null, footer = null, dismissible = true, updateGuard = null, onClose = null } = {}) {
  const unlockScroll = lockBodyScroll();
  const guardToken = updateGuard?.acquire("sheet-open");
  const backdrop = document.createElement("div");
  backdrop.className = "atl-backdrop";
  const sheet = document.createElement("div");
  sheet.className = "atl-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKeyDown);
    backdrop.remove();
    sheet.remove();
    unlockScroll();
    if (guardToken) updateGuard?.release(guardToken);
    onClose?.();
  };
  const onKeyDown = (e) => { if (e.key === "Escape" && dismissible) close(); };

  const handleBar = document.createElement("div");
  handleBar.className = "atl-sheet__handle-bar";
  handleBar.innerHTML = '<span class="atl-sheet__handle"></span>';

  if (dismissible) {
    let startY = 0, deltaY = 0, dragging = false;
    handleBar.addEventListener("pointerdown", (e) => {
      dragging = true; startY = e.clientY; deltaY = 0; sheet.style.transition = "none";
      handleBar.setPointerCapture?.(e.pointerId);
    });
    handleBar.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      deltaY = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translate3d(-50%, ${deltaY}px, 0)`;
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      handleBar.releasePointerCapture?.(e.pointerId);
      sheet.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      if (deltaY > 96) {
        sheet.style.transform = "translate3d(-50%, 110%, 0)";
        window.setTimeout(close, 190);
      } else {
        sheet.style.transform = "translate3d(-50%, 0, 0)";
      }
    };
    handleBar.addEventListener("pointerup", endDrag);
    handleBar.addEventListener("pointercancel", endDrag);
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", onKeyDown);
  }

  const header = document.createElement("div");
  header.className = "atl-sheet__header";
  const h2 = document.createElement("h2");
  h2.style.cssText = "font-size:1.0625rem;font-weight:600;";
  h2.textContent = title;
  header.appendChild(h2);
  if (dismissible) header.appendChild(createIconButton({ icon: "close", ariaLabel: "Закрыть", size: "sm", onClick: close }));

  const body = document.createElement("div");
  body.className = "atl-sheet__body";
  if (typeof content === "string") body.textContent = content;
  else if (content instanceof Node) body.appendChild(content);

  sheet.append(handleBar, header, body);
  if (footer instanceof Node) {
    const foot = document.createElement("div");
    foot.className = "atl-sheet__footer";
    foot.appendChild(footer);
    sheet.appendChild(foot);
  }
  document.body.append(backdrop, sheet);
  return { close, element: sheet };
}

export function openConfirmationDialog({ title = "Подтверждение", message = "", confirmLabel = "Подтвердить", cancelLabel = "Отмена", danger = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => { if (settled) return; settled = true; modal.close(); resolve(result); };
    const p = document.createElement("p");
    p.style.cssText = "font-size:0.875rem;color:var(--atl-text-secondary);line-height:1.5;";
    p.textContent = message;
    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:10px;width:100%;";
    actions.append(
      createButton({ label: cancelLabel, variant: "glass", block: true, onClick: () => finish(false) }),
      createButton({ label: confirmLabel, variant: danger ? "danger" : "primary", block: true, onClick: () => finish(true) })
    );
    const modal = openModal({ title, content: p, footer: actions, dismissible: true, onClose: () => { if (!settled) { settled = true; resolve(false); } } });
  });
}

/* --- src/ui/charts.js --- */
const SVG_NS = "http://www.w3.org/2000/svg";
const SERIES_PALETTE = ["#E8EEF5", "rgba(232, 238, 245, 0.68)", "#4E9E77", "#B59A5B", "#B85D66", "rgba(232, 238, 245, 0.36)"];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function renderSparkline({ points = [], width = 240, height = 64, stroke = "var(--atl-accent)" } = {}) {
  const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img", "aria-label": "График динамики" });
  if (!points.length) return svg;
  const pad = 6;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const stepX = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((val, i) => [pad + i * stepX, height - pad - ((val - min) / span) * (height - pad * 2)]);
  const lineD = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
  const gradId = `atl-spk-${Math.random().toString(36).slice(2, 8)}`;
  const defs = svgEl("defs");
  const grad = svgEl("linearGradient", { id: gradId, x1: "0", y1: "0", x2: "0", y2: "1" });
  grad.append(svgEl("stop", { offset: "0%", "stop-color": "#E8EEF5", "stop-opacity": "0.26" }), svgEl("stop", { offset: "100%", "stop-color": "#E8EEF5", "stop-opacity": "0" }));
  defs.appendChild(grad);
  svg.append(defs, svgEl("path", { d: areaD, fill: `url(#${gradId})` }), svgEl("path", { d: lineD, fill: "none", stroke, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const [lastX, lastY] = coords[coords.length - 1];
  svg.appendChild(svgEl("circle", { cx: lastX, cy: lastY, r: 3.5, fill: "#FFFFFF" }));
  return svg;
}

export function renderDonutChart({ segments = [], size = 152, strokeWidth = 18, centerLabel = "", centerValue = "" } = {}) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;align-items:center;gap:16px;flex-wrap:wrap;";
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + Math.max(0, Number(s.value) || 0), 0);
  const chartBox = document.createElement("div");
  chartBox.style.cssText = `position:relative;width:${size}px;height:${size}px;flex-shrink:0;`;
  const svg = svgEl("svg", { viewBox: `0 0 ${size} ${size}`, width: size, height: size });
  svg.style.transform = "rotate(-90deg)";
  svg.appendChild(svgEl("circle", { cx: size / 2, cy: size / 2, r: radius, fill: "none", stroke: "rgba(255,255,255,0.08)", "stroke-width": strokeWidth }));
  let offset = 0;
  segments.forEach((seg, idx) => {
    const val = Math.max(0, Number(seg.value) || 0);
    if (!total || !val) return;
    const len = (val / total) * circumference;
    svg.appendChild(svgEl("circle", { cx: size / 2, cy: size / 2, r: radius, fill: "none", stroke: seg.color || SERIES_PALETTE[idx % SERIES_PALETTE.length], "stroke-width": strokeWidth, "stroke-dasharray": `${len} ${circumference - len}`, "stroke-dashoffset": -offset }));
    offset += len;
  });
  chartBox.appendChild(svg);
  if (centerLabel || centerValue) {
    const center = document.createElement("div");
    center.style.cssText = "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px;";
    if (centerLabel) center.appendChild(Object.assign(document.createElement("span"), { textContent: centerLabel, style: "font-size:0.6875rem;color:var(--atl-text-tertiary);" }));
    if (centerValue) center.appendChild(Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: centerValue, style: "font-size:0.9375rem;font-weight:600;" }));
    chartBox.appendChild(center);
  }
  const legend = document.createElement("div");
  legend.style.cssText = "display:flex;flex-direction:column;gap:8px;flex:1;min-width:120px;";
  segments.forEach((seg, idx) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.75rem;";
    const left = document.createElement("span");
    left.style.cssText = "display:inline-flex;align-items:center;gap:6px;color:var(--atl-text-secondary);";
    const dot = document.createElement("span");
    dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:${seg.color || SERIES_PALETTE[idx % SERIES_PALETTE.length]};`;
    left.append(dot, document.createTextNode(seg.label || ""));
    const pct = total > 0 ? Math.round((Math.max(0, Number(seg.value) || 0) / total) * 100) : 0;
    const right = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: `${pct}%`, style: "color:var(--atl-text-primary);" });
    row.append(left, right);
    legend.appendChild(row);
  });
  wrap.append(chartBox, legend);
  return wrap;
}

export function renderBarChart({ bars = [], height = 132 } = {}) {
  const root = document.createElement("div");
  root.style.cssText = `display:grid;grid-template-columns:repeat(${Math.max(1, bars.length)},minmax(0,1fr));align-items:end;gap:8px;height:${height}px;padding-top:12px;`;
  const max = Math.max(1, ...bars.map((b) => Math.max(0, Number(b.value) || 0)));
  bars.forEach((bar) => {
    const col = document.createElement("div");
    col.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end;";
    const pct = Math.max(4, Math.round((Math.max(0, Number(bar.value) || 0) / max) * 100));
    const track = document.createElement("div");
    track.style.cssText = "width:100%;max-width:24px;flex:1;display:flex;align-items:flex-end;background:rgba(255,255,255,0.05);border-radius:999px;overflow:hidden;";
    const fill = document.createElement("div");
    fill.style.cssText = `width:100%;height:${pct}%;border-radius:999px;background:${bar.active ? "linear-gradient(180deg,#FFFFFF,rgba(232,238,245,0.55))" : "rgba(232,238,245,0.34)"};`;
    track.appendChild(fill);
    const lbl = Object.assign(document.createElement("span"), { textContent: bar.label || "", style: "font-size:0.6875rem;color:var(--atl-text-tertiary);" });
    col.append(track, lbl);
    root.appendChild(col);
  });
  return root;
}

export function renderFunnelChart({ stages = [] } = {}) {
  const root = document.createElement("div");
  root.style.cssText = "display:flex;flex-direction:column;gap:10px;";
  const max = Math.max(1, ...stages.map((s) => Math.max(0, Number(s.count) || 0)));
  stages.forEach((stage, idx) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flex-direction:column;gap:5px;";
    const head = document.createElement("div");
    head.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-size:0.8125rem;";
    head.append(
      Object.assign(document.createElement("span"), { textContent: stage.label || "", style: "color:var(--atl-text-primary);" }),
      Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: stage.meta ? `${stage.count} · ${stage.meta}` : String(stage.count ?? 0), style: "font-size:0.75rem;color:var(--atl-text-secondary);" })
    );
    const barTrack = document.createElement("div");
    barTrack.className = "atl-progress-bar";
    barTrack.style.height = "8px";
    const fill = document.createElement("div");
    fill.className = "atl-progress-bar__fill";
    fill.style.width = `${Math.max(6, Math.round((Math.max(0, Number(stage.count) || 0) / max) * 100))}%`;
    fill.style.opacity = String(Math.max(0.35, 1 - idx * 0.14));
    barTrack.appendChild(fill);
    row.append(head, barTrack);
    root.appendChild(row);
  });
  return root;
}

export function createChart({ type = "sparkline", ...options } = {}) {
  if (type === "donut") return renderDonutChart(options);
  if (type === "bar") return renderBarChart(options);
  if (type === "funnel") return renderFunnelChart(options);
  return renderSparkline(options);
}

/* --- src/ui/calendar.js --- */
const WEEKDAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MONTHS_RU = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function parseIso(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date();
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function createCalendar({ selectedDate = toIsoDate(new Date()), markedDates = [], onSelect = null } = {}) {
  const root = document.createElement("div");
  root.className = "atl-glass atl-card";
  root.style.cssText = "display:flex;flex-direction:column;gap:12px;";
  const marked = new Set(markedDates);
  const todayIso = toIsoDate(new Date());
  let selectedIso = selectedDate || todayIso;
  const initDt = parseIso(selectedIso);
  let viewYear = initDt.getFullYear();
  let viewMonth = initDt.getMonth();

  const render = () => {
    root.innerHTML = "";
    const nav = document.createElement("div");
    nav.style.cssText = "display:flex;align-items:center;justify-content:space-between;";
    const prevBtn = createIconButton({ icon: "chevron-left", ariaLabel: "Предыдущий месяц", size: "sm", onClick: () => { viewMonth -= 1; if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; } render(); } });
    const title = Object.assign(document.createElement("div"), { textContent: `${MONTHS_RU[viewMonth]} ${viewYear}`, style: "font-size:0.9375rem;font-weight:600;" });
    const nextBtn = createIconButton({ icon: "chevron-right", ariaLabel: "Следующий месяц", size: "sm", onClick: () => { viewMonth += 1; if (viewMonth > 11) { viewMonth = 0; viewYear += 1; } render(); } });
    nav.append(prevBtn, title, nextBtn);
    root.appendChild(nav);

    const grid = document.createElement("div");
    grid.className = "atl-calendar__grid";
    WEEKDAYS_RU.forEach((wd) => grid.appendChild(Object.assign(document.createElement("div"), { textContent: wd, style: "font-size:0.6875rem;color:var(--atl-text-tertiary);padding-bottom:4px;" })));

    const startOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      grid.appendChild(Object.assign(document.createElement("span"), { className: "atl-calendar__day atl-calendar__day--muted", textContent: String(prevMonthDays - i) }));
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "atl-calendar__day";
      if (iso === todayIso) btn.classList.add("atl-calendar__day--today");
      if (iso === selectedIso) btn.classList.add("atl-calendar__day--selected");
      btn.textContent = String(day);
      if (marked.has(iso)) {
        const dot = document.createElement("span");
        dot.style.cssText = `width:4px;height:4px;border-radius:999px;margin-top:2px;background:${iso === selectedIso ? "var(--atl-accent-ink)" : "var(--atl-accent)"};`;
        btn.appendChild(dot);
      }
      btn.addEventListener("click", () => { selectedIso = iso; render(); onSelect?.(iso); });
      grid.appendChild(btn);
    }
    root.appendChild(grid);
  };
  render();
  return { element: root, getValue: () => selectedIso, setValue(iso) { selectedIso = iso; const d = parseIso(iso); viewYear = d.getFullYear(); viewMonth = d.getMonth(); render(); } };
}

export function createDatePicker({ label = "Дата", value = toIsoDate(new Date()), onChange = null } = {}) {
  let current = value;
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) field.appendChild(Object.assign(document.createElement("span"), { className: "atl-field__label", textContent: label }));
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "atl-input-wrap";
  trigger.style.cssText = "padding:0 14px;justify-content:space-between;";
  const valSpan = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: current });
  trigger.append(valSpan, createIcon("calendar", { size: 18 }));
  trigger.addEventListener("click", () => {
    const cal = createCalendar({ selectedDate: current, onSelect: (iso) => { current = iso; valSpan.textContent = current; onChange?.(current); sheet.close(); } });
    const sheet = openBottomSheet({ title: label || "Выбор даты", content: cal.element });
  });
  field.appendChild(trigger);
  return { element: field, getValue: () => current };
}

export function createTimePicker({ label = "Время", value = "09:00", stepMinutes = 5, onChange = null } = {}) {
  const [initH, initM] = String(value || "09:00").split(":").map((n) => Number(n) || 0);
  let hours = Math.max(0, Math.min(23, initH));
  let minutes = Math.max(0, Math.min(59, initM));
  const formatTime = () => `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) field.appendChild(Object.assign(document.createElement("span"), { className: "atl-field__label", textContent: label }));
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "atl-input-wrap";
  trigger.style.cssText = "padding:0 14px;justify-content:space-between;";
  const valSpan = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: formatTime() });
  trigger.append(valSpan, createIcon("clock", { size: 18 }));
  trigger.addEventListener("click", () => {
    let draftH = hours, draftM = minutes;
    const body = document.createElement("div");
    body.style.cssText = "display:flex;flex-direction:column;gap:14px;";
    body.append(
      createStepper({ value: draftH, min: 0, max: 23, step: 1, format: (v) => `${String(v).padStart(2, "0")} ч`, onChange: (v) => (draftH = v) }).element,
      createStepper({ value: draftM, min: 0, max: 59, step: stepMinutes, format: (v) => `${String(v).padStart(2, "0")} мин`, onChange: (v) => (draftM = v) }).element
    );
    const footer = createButton({ label: "Применить", variant: "primary", block: true, onClick: () => { hours = draftH; minutes = draftM; valSpan.textContent = formatTime(); onChange?.(formatTime()); sheet.close(); } });
    const sheet = openBottomSheet({ title: label || "Выбор времени", content: body, footer });
  });
  field.appendChild(trigger);
  return { element: field, getValue: () => formatTime() };
}

/* --- src/auth/intro-earth.js --- */
function isReducedExperience() {
  if (typeof document === "undefined") return true;
  if (document.documentElement.dataset.liteMode === "true") return true;
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export function playIntroEarth({ container = document.body, durationMs = 2500, subtitle = "" } = {}) {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !container) {
      resolve();
      return;
    }

    const reduced = isReducedExperience();
    const totalMs = reduced ? 600 : Math.max(1200, durationMs);

    const overlay = document.createElement("div");
    overlay.className = "atl-splash";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", "Загрузка ATLANT");

    const stage = document.createElement("div");
    stage.style.cssText =
      "position:relative;width:240px;height:240px;display:flex;align-items:center;justify-content:center;";

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 240 240");
    svg.setAttribute("width", "240");
    svg.setAttribute("height", "240");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = reduced
      ? "transform:scale(1);opacity:0.95;"
      : `transform:scale(0.86);opacity:0;transition:transform ${Math.round(totalMs * 0.78)}ms cubic-bezier(0.22,1,0.36,1),opacity ${Math.round(totalMs * 0.45)}ms ease-out;`;

    svg.innerHTML = `
      <defs>
        <radialGradient id="atl-earth-halo" cx="50%" cy="46%" r="52%">
          <stop offset="56%" stop-color="#E8EEF5" stop-opacity="0"/>
          <stop offset="78%" stop-color="#E8EEF5" stop-opacity="0.22"/>
          <stop offset="86%" stop-color="#FFFFFF" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="atl-earth-body" cx="38%" cy="26%" r="72%">
          <stop offset="0%" stop-color="#2A303A"/>
          <stop offset="36%" stop-color="#111419"/>
          <stop offset="78%" stop-color="#040507"/>
          <stop offset="100%" stop-color="#000000"/>
        </radialGradient>
        <linearGradient id="atl-earth-rim" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
          <stop offset="35%" stop-color="#E8EEF5" stop-opacity="0.32"/>
          <stop offset="75%" stop-color="#FFFFFF" stop-opacity="0.04"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="atl-earth-clip"><circle cx="120" cy="120" r="82"/></clipPath>
      </defs>
      <circle cx="120" cy="120" r="114" fill="url(#atl-earth-halo)"/>
      <circle cx="120" cy="120" r="82" fill="url(#atl-earth-body)"/>
      <g clip-path="url(#atl-earth-clip)" opacity="0.28" stroke="#E8EEF5" stroke-width="0.75" fill="none">
        <ellipse cx="120" cy="120" rx="82" ry="26"/>
        <ellipse cx="120" cy="120" rx="82" ry="54"/>
        <ellipse cx="120" cy="120" rx="44" ry="82"/>
        <line x1="38" y1="120" x2="202" y2="120"/>
      </g>
      <circle cx="120" cy="120" r="82" fill="none" stroke="url(#atl-earth-rim)" stroke-width="1.5"/>
    `;

    const mark = document.createElementNS(svgNS, "svg");
    mark.setAttribute("viewBox", "0 0 64 32");
    mark.setAttribute("width", "54");
    mark.setAttribute("height", "27");
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = "position:absolute;filter:drop-shadow(0 0 14px rgba(232,238,245,0.45));";
    mark.innerHTML = `<path d="M18 6C10.8 6 6 10.4 6 16s4.8 10 12 10c7.2 0 11.4-6.4 14-10 2.6-3.6 6.8-10 14-10 7.2 0 12 4.4 12 10s-4.8 10-12 10c-7.2 0-11.4-6.4-14-10-2.6-3.6-6.8-10-14-10Z" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;

    stage.append(svg, mark);

    const brandWrap = document.createElement("div");
    brandWrap.style.cssText = reduced
      ? "display:flex;flex-direction:column;align-items:center;gap:6px;opacity:1;"
      : "display:flex;flex-direction:column;align-items:center;gap:6px;opacity:0;transform:translate3d(0,10px,0);transition:opacity 620ms ease-out 420ms,transform 620ms cubic-bezier(0.22,1,0.36,1) 420ms;";

    const titleEl = document.createElement("div");
    titleEl.textContent = "ATLANT";
    titleEl.style.cssText =
      "font-size:1.5rem;font-weight:600;letter-spacing:0.32em;padding-left:0.32em;color:#F4F7FA;text-shadow:0 0 24px rgba(232,238,245,0.35);";
    brandWrap.appendChild(titleEl);

    if (subtitle) {
      const subEl = document.createElement("div");
      subEl.textContent = subtitle;
      subEl.style.cssText =
        "font-size:0.75rem;letter-spacing:0.14em;text-transform:uppercase;color:rgba(232,238,245,0.52);";
      brandWrap.appendChild(subEl);
    }

    overlay.append(stage, brandWrap);
    container.appendChild(overlay);

    if (!reduced) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          svg.style.transform = "scale(1.06)";
          svg.style.opacity = "1";
          brandWrap.style.opacity = "1";
          brandWrap.style.transform = "translate3d(0,0,0)";
        });
      });
    }

    const fadeStart = Math.max(250, totalMs - 380);
    window.setTimeout(() => overlay.classList.add("atl-splash--hidden"), fadeStart);
    window.setTimeout(() => {
      overlay.remove();
      resolve();
    }, totalMs);
  });
}

/* --- src/auth/particles-bg.js --- */
export function mountParticlesBg(container, { count = 72 } = {}) {
  if (typeof document === "undefined" || !container) return { destroy() {} };

  const reduced =
    document.documentElement.dataset.liteMode === "true" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;";
  container.prepend(canvas);

  const ctx = canvas.getContext?.("2d", { alpha: true });
  if (!ctx) {
    canvas.remove();
    return { destroy() {} };
  }

  let width = 0, height = 0, dpr = 1, rafId = 0, destroyed = false;
  const focal = 280;
  const particles = Array.from({ length: reduced ? Math.min(28, count) : count }, () => ({
    x: (Math.random() - 0.5) * 900,
    y: (Math.random() - 0.5) * 900,
    z: Math.random() * 640 + 60,
    vz: 0.24 + Math.random() * 0.42,
    radius: 0.7 + Math.random() * 1.4
  }));

  const drawFrame = (advance) => {
    ctx.clearRect(0, 0, width, height);
    const cx = width * 0.5;
    const cy = height * 0.46;
    for (const p of particles) {
      if (advance) {
        p.z -= p.vz;
        if (p.z <= 20) {
          p.z = 680;
          p.x = (Math.random() - 0.5) * 900;
          p.y = (Math.random() - 0.5) * 900;
        }
      }
      const scale = focal / (focal + p.z);
      const sx = cx + p.x * scale;
      const sy = cy + p.y * scale;
      if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
      const depthAlpha = Math.max(0.06, Math.min(0.68, (1 - p.z / 700) * 0.75));
      const r = Math.max(0.55, p.radius * scale * 1.45);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 238, 245, ${depthAlpha.toFixed(3)})`;
      ctx.fill();
    }
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) drawFrame(false);
  };

  const tick = () => {
    if (destroyed || document.hidden) { rafId = 0; return; }
    drawFrame(true);
    rafId = window.requestAnimationFrame(tick);
  };

  const onVisibilityChange = () => {
    if (reduced || destroyed) return;
    if (document.hidden) { if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; } }
    else if (!rafId) rafId = window.requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (reduced) drawFrame(false);
  else rafId = window.requestAnimationFrame(tick);

  return {
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.remove();
    }
  };
}

/* --- src/auth/session-manager.js --- */
const ALLOWED_OAUTH_PROVIDERS = new Set(["apple", "google"]);

export function formatAtlantId(user) {
  if (!user?.id) return "";
  const handle = user.user_metadata?.atlant_handle || user.user_metadata?.username;
  if (typeof handle === "string" && handle.trim()) {
    return `@${handle.trim().replace(/^@+/, "")}`;
  }
  const compact = String(user.id).replace(/-/g, "").slice(0, 6).toUpperCase();
  return `ATL-${compact}`;
}

export function getUserDisplayName(user) {
  if (!user) return "";
  const meta = user.user_metadata || {};
  const candidate = meta.full_name || meta.name || meta.display_name;
  if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  if (typeof user.email === "string" && user.email.includes("@")) return user.email.split("@")[0];
  return formatAtlantId(user);
}

export function createSupabaseAuthOptions(basePath) {
  return {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
      storageKey: "atlant-id-auth-v2"
    },
    global: {
      headers: { "x-atlant-client": "atlant-id/1.0.0" }
    },
    redirectTo:
      typeof window !== "undefined"
        ? new URL(resolvePath("", basePath), window.location.origin).href
        : undefined
  };
}

export class SessionManager {
  constructor({ supabaseClient = null, createClientFn = null, syncEngine = null, store = null, basePath = getConfig().basePath } = {}) {
    this.basePath = basePath;
    this.syncEngine = syncEngine;
    this.store = store;
    this.client = supabaseClient;
    this._createClientFn = createClientFn;
    this._session = null;
    this._listeners = new Set();
    this._authSubscription = null;
  }

  setSyncContext({ syncEngine = null, store = null } = {}) {
    this.syncEngine = syncEngine;
    this.store = store;
  }

  isConfigured() {
    if (this.client) return true;
    const cfg = getConfig();
    return Boolean(this._createClientFn && cfg.supabaseUrl && cfg.supabaseAnonKey);
  }

  _ensureClient() {
    if (this.client) return this.client;
    const cfg = getConfig();
    if (this._createClientFn && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const opts = createSupabaseAuthOptions(this.basePath);
      this.client = this._createClientFn(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: opts.auth,
        global: opts.global
      });
      return this.client;
    }
    throw new Error("Supabase Auth v2 клиент не настроен. Укажите supabaseUrl и supabaseAnonKey в конфигурации.");
  }

  async init() {
    const client = this._ensureClient();

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      if (code && typeof client.auth.exchangeCodeForSession === "function") {
        const { error } = await client.auth.exchangeCodeForSession(code);
        url.searchParams.delete("code");
        url.searchParams.delete("state");
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
        if (error) throw error;
      }
    }

    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    this._session = data?.session ?? null;

    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      this._session = session ?? null;
      this._emit(event, this._session);
    });
    this._authSubscription = sub?.subscription ?? null;
    this._emit("INITIAL_SESSION", this._session);
    return this._session;
  }

  destroy() {
    this._authSubscription?.unsubscribe?.();
    this._authSubscription = null;
    this._listeners.clear();
  }

  subscribe(listener) {
    this._listeners.add(listener);
    listener({ event: "CURRENT", session: this._session, user: this._session?.user ?? null });
    return () => this._listeners.delete(listener);
  }

  getSession() { return this._session; }
  getUser() { return this._session?.user ?? null; }

  _emit(event, session) {
    const payload = { event, session, user: session?.user ?? null };
    for (const fn of this._listeners) fn(payload);
  }

  _getRedirectUrl() {
    const cfg = getConfig();
    const targetPath = cfg.redirectPath || this.basePath;
    return new URL(resolvePath("", targetPath), window.location.origin).href;
  }

  async signInWithPassword({ email, password }) {
    const client = this._ensureClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email).trim(),
      password: String(password)
    });
    if (error) throw error;
    this._session = data.session;
    return data;
  }

  async signUpWithPassword({ email, password, displayName = "" }) {
    const client = this._ensureClient();
    const metadata = displayName.trim() ? { full_name: displayName.trim() } : {};
    const { data, error } = await client.auth.signUp({
      email: String(email).trim(),
      password: String(password),
      options: { emailRedirectTo: this._getRedirectUrl(), data: metadata }
    });
    if (error) throw error;
    return data;
  }

  async resetPassword(email) {
    const client = this._ensureClient();
    const { error } = await client.auth.resetPasswordForEmail(String(email).trim(), {
      redirectTo: this._getRedirectUrl()
    });
    if (error) throw error;
  }

  async signInWithOAuth(provider) {
    const normalized = String(provider || "").toLowerCase();
    if (!ALLOWED_OAUTH_PROVIDERS.has(normalized)) {
      throw new Error(`Провайдер "${provider}" не поддерживается. Доступны только Apple и Google.`);
    }
    const client = this._ensureClient();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: normalized,
      options: { redirectTo: this._getRedirectUrl() }
    });
    if (error) throw error;
    return data;
  }

  async safeSignOut({ forceWithLock = false } = {}) {
    if (!forceWithLock && this.store) {
      const pendingBefore = await this.store.countOutbox();
      if (pendingBefore > 0) {
        if (this.syncEngine) {
          const flush = await this.syncEngine.flushBeforeLogout();
          if (!flush.clean) {
            return { status: "unsynced", pendingCount: flush.pending, error: flush.error };
          }
        } else {
          return {
            status: "unsynced",
            pendingCount: pendingBefore,
            error: new Error("Нет активного соединения для синхронизации локальных изменений")
          };
        }
      }
    }

    if (forceWithLock && this.store) this.store.lockForUser();
    else if (this.store) this.store.close();

    const client = this._ensureClient();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;

    this._session = null;
    return { status: "signed_out" };
  }
}

/* --- src/auth/auth-screen.js --- */
const AUTH_ICONS = {
  infinity: `<svg viewBox="0 0 64 32" width="44" height="22" fill="none" aria-hidden="true">
    <path d="M18 6C10.8 6 6 10.4 6 16s4.8 10 12 10c7.2 0 11.4-6.4 14-10 2.6-3.6 6.8-10 14-10 7.2 0 12 4.4 12 10s-4.8 10-12 10c-7.2 0-11.4-6.4-14-10-2.6-3.6-6.8-10-14-10Z"
      stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
    <path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  apple: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M16.36 12.7c-.02-2.1 1.72-3.12 1.8-3.17-1-1.45-2.53-1.64-3.07-1.66-1.3-.13-2.54.77-3.2.77-.66 0-1.68-.75-2.77-.73-1.42.02-2.74.83-3.47 2.11-1.49 2.58-.38 6.4 1.06 8.49.71 1.02 1.55 2.17 2.65 2.13 1.07-.04 1.47-.69 2.76-.69 1.29 0 1.65.69 2.77.67 1.15-.02 1.88-1.04 2.58-2.06.82-1.19 1.15-2.34 1.17-2.4-.03-.01-2.25-.86-2.28-3.46ZM14.23 6.32c.59-.71.99-1.7.88-2.69-.85.03-1.88.57-2.49 1.28-.54.63-1.02 1.64-.89 2.61.95.07 1.91-.48 2.5-1.2Z"/>
  </svg>`,
  google: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M21.35 11.1H12v2.92h5.35c-.23 1.38-1.56 4.05-5.35 4.05-3.22 0-5.85-2.67-5.85-5.97S8.78 6.13 12 6.13c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.57 14.55 2.6 12 2.6 6.81 2.6 2.6 6.81 2.6 12s4.21 9.4 9.4 9.4c5.43 0 9.03-3.82 9.03-9.19 0-.62-.07-1.09-.15-1.11Z"/>
  </svg>`
};

function mapAuthError(error) {
  const msg = String(error?.message || "");
  if (/invalid login credentials/i.test(msg)) return "Неверный email или пароль";
  if (/email not confirmed/i.test(msg)) return "Подтвердите email по ссылке из письма";
  if (/user already registered/i.test(msg)) return "Аккаунт с этим email уже существует";
  if (/network|fetch/i.test(msg)) return "Нет соединения с сервером авторизации";
  return msg || "Не удалось выполнить вход. Попробуйте ещё раз";
}

export function mountAuthScreen(container, { sessionManager, updateGuard = null, onAuthenticated = null, appTitle = "ATLANT ID" } = {}) {
  let mode = "signin";
  let busy = false;
  let particlesHandle = null;

  const root = document.createElement("section");
  root.className = "atl-auth-screen";
  root.setAttribute("aria-label", "Авторизация ATLANT ID");

  const card = document.createElement("div");
  card.className = "atl-glass atl-glass--elevated atl-auth-card atl-anim-fade-up";
  root.appendChild(card);
  container.replaceChildren(root);
  particlesHandle = mountParticlesBg(root, { count: 72 });

  const render = (feedback = { type: "", text: "" }) => {
    const isSignIn = mode === "signin";
    const isSignUp = mode === "signup";
    const isReset = mode === "reset";

    const heading = isSignIn ? "С возвращением" : isSignUp ? "Создать ATLANT ID" : "Восстановление";
    const subheading = isSignIn
      ? "Войдите в единый аккаунт экосистемы"
      : isSignUp
        ? "Один аккаунт для всех приложений ATLANT"
        : "Отправим ссылку для сброса пароля";

    card.innerHTML = "";

    const brandHead = document.createElement("div");
    brandHead.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;margin-bottom:4px;";
    brandHead.innerHTML = `
      <div style="color:#FFFFFF;filter:drop-shadow(0 0 12px rgba(232,238,245,0.4));">${AUTH_ICONS.infinity}</div>
      <div style="font-size:0.7rem;letter-spacing:0.22em;text-transform:uppercase;color:var(--atl-text-tertiary);">${appTitle}</div>
      <h1 style="font-size:1.5rem;font-weight:600;letter-spacing:-0.02em;color:var(--atl-text-primary);">${heading}</h1>
      <p style="font-size:0.8125rem;color:var(--atl-text-secondary);">${subheading}</p>
    `;
    card.appendChild(brandHead);

    if (feedback.text) {
      const alert = document.createElement("div");
      alert.setAttribute("role", "alert");
      const isSuccess = feedback.type === "success";
      alert.style.cssText = `padding:10px 14px;border-radius:14px;font-size:0.8125rem;border:1px solid ${
        isSuccess ? "var(--atl-semantic-income-border)" : "var(--atl-semantic-expense-border)"
      };background:${
        isSuccess ? "var(--atl-semantic-income-soft)" : "var(--atl-semantic-expense-soft)"
      };color:${isSuccess ? "#9cd6b8" : "#e49ca3"};`;
      alert.textContent = feedback.text;
      card.appendChild(alert);
    }

    const form = document.createElement("form");
    form.noValidate = true;
    form.style.cssText = "display:flex;flex-direction:column;gap:12px;";

    const emailWrap = document.createElement("div");
    emailWrap.className = "atl-input-wrap atl-input-wrap--pill";
    const emailInput = document.createElement("input");
    emailInput.className = "atl-input";
    emailInput.type = "email";
    emailInput.name = "email";
    emailInput.autocomplete = "email";
    emailInput.inputMode = "email";
    emailInput.placeholder = "Email";
    emailInput.required = true;
    emailWrap.appendChild(emailInput);

    if (isReset) {
      const resetSubmit = document.createElement("button");
      resetSubmit.type = "submit";
      resetSubmit.className = "atl-input-wrap__action";
      resetSubmit.setAttribute("aria-label", "Отправить ссылку");
      resetSubmit.innerHTML = AUTH_ICONS.chevronRight;
      emailWrap.appendChild(resetSubmit);
    }
    form.appendChild(emailWrap);

    let passInput = null;
    if (!isReset) {
      const passWrap = document.createElement("div");
      passWrap.className = "atl-input-wrap atl-input-wrap--pill";

      passInput = document.createElement("input");
      passInput.className = "atl-input";
      passInput.type = "password";
      passInput.name = "password";
      passInput.autocomplete = isSignIn ? "current-password" : "new-password";
      passInput.placeholder = isSignUp ? "Пароль (от 8 символов)" : "Пароль";
      passInput.required = true;

      const submitInside = document.createElement("button");
      submitInside.type = "submit";
      submitInside.className = "atl-input-wrap__action";
      submitInside.disabled = busy;
      submitInside.setAttribute("aria-label", isSignIn ? "Войти" : "Зарегистрироваться");
      submitInside.innerHTML = busy
        ? '<span class="atl-spinner" style="width:16px;height:16px;"></span>'
        : AUTH_ICONS.chevronRight;

      passWrap.append(passInput, submitInside);
      form.appendChild(passWrap);
    }

    if (isSignIn) {
      const forgotRow = document.createElement("div");
      forgotRow.style.cssText = "display:flex;justify-content:flex-end;";
      const forgotBtn = document.createElement("button");
      forgotBtn.type = "button";
      forgotBtn.style.cssText = "font-size:0.75rem;color:var(--atl-text-tertiary);padding:4px 2px;";
      forgotBtn.textContent = "Забыли пароль?";
      forgotBtn.addEventListener("click", () => { mode = "reset"; render(); });
      forgotRow.appendChild(forgotBtn);
      form.appendChild(forgotRow);
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const email = emailInput.value.trim();
      if (!isValidEmail(email)) { render({ type: "error", text: "Введите корректный email" }); return; }

      if (!isReset) {
        const pwdCheck = validatePassword(passInput.value, { minLength: isSignUp ? 8 : 1 });
        if (!pwdCheck.valid) { render({ type: "error", text: pwdCheck.errors[0] }); return; }
      }

      busy = true;
      const lockToken = updateGuard?.acquire("auth-submit");
      render();

      try {
        if (isSignIn) {
          const data = await sessionManager.signInWithPassword({ email, password: passInput.value });
          onAuthenticated?.(data.session);
        } else if (isSignUp) {
          const data = await sessionManager.signUpWithPassword({ email, password: passInput.value });
          if (data.session) onAuthenticated?.(data.session);
          else {
            mode = "signin";
            render({ type: "success", text: "Аккаунт создан. Подтвердите email по ссылке из письма и войдите." });
          }
        } else {
          await sessionManager.resetPassword(email);
          mode = "signin";
          render({ type: "success", text: "Ссылка для сброса пароля отправлена на указанный email." });
        }
      } catch (err) {
        render({ type: "error", text: mapAuthError(err) });
      } finally {
        busy = false;
        if (lockToken) updateGuard?.release(lockToken);
      }
    });

    card.appendChild(form);

    if (!isReset) {
      const divider = document.createElement("div");
      divider.className = "atl-auth-divider";
      divider.textContent = "или продолжить через";
      card.appendChild(divider);

      const oauthRow = document.createElement("div");
      oauthRow.className = "atl-oauth-row";
      for (const provider of [
        { id: "apple", label: "Apple", icon: AUTH_ICONS.apple },
        { id: "google", label: "Google", icon: AUTH_ICONS.google }
      ]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "atl-btn atl-btn--glass";
        btn.disabled = busy;
        btn.innerHTML = `${provider.icon}<span>${provider.label}</span>`;
        btn.addEventListener("click", async () => {
          if (busy) return;
          busy = true;
          try { await sessionManager.signInWithOAuth(provider.id); }
          catch (err) { busy = false; render({ type: "error", text: mapAuthError(err) }); }
        });
        oauthRow.appendChild(btn);
      }
      card.appendChild(oauthRow);
    }

    const footerSwitch = document.createElement("div");
    footerSwitch.style.cssText = "display:flex;justify-content:center;padding-top:4px;";
    const switchBtn = document.createElement("button");
    switchBtn.type = "button";
    switchBtn.style.cssText = "font-size:0.8125rem;color:var(--atl-text-secondary);padding:6px 12px;";
    switchBtn.textContent = isSignIn ? "Регистрация" : "Вернуться ко входу";
    switchBtn.addEventListener("click", () => { mode = isSignIn ? "signup" : "signin"; render(); });
    footerSwitch.appendChild(switchBtn);
    card.appendChild(footerSwitch);
  };

  render();

  return {
    destroy() {
      particlesHandle?.destroy();
      root.remove();
    }
  };
}

/* --- src/auth/profile-view.js --- */
const SYNC_LABELS = {
  synced: "Синхронизировано",
  syncing: "Синхронизация…",
  idle: "Готово к синхронизации",
  offline: "Офлайн-режим",
  error: "Ошибка синхронизации"
};

function getInitials(name) {
  const clean = String(name || "").trim();
  if (!clean) return "ID";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function downloadJsonFile(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = sanitizeFilename(filename, "atlant-backup") + ".json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showUnsyncedLogoutDialog({ pendingCount, onExport, onLockAndSignOut }) {
  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "atl-backdrop";

    const modal = document.createElement("div");
    modal.className = "atl-glass atl-glass--elevated atl-modal";
    modal.setAttribute("role", "alertdialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "atl-unsynced-title");

    const header = document.createElement("div");
    header.className = "atl-modal__header";
    const title = document.createElement("h2");
    title.id = "atl-unsynced-title";
    title.style.cssText = "font-size:1.0625rem;font-weight:600;";
    title.textContent = "Есть несинхронизированные данные";
    header.appendChild(title);

    const body = document.createElement("div");
    body.className = "atl-modal__body";
    const desc = document.createElement("p");
    desc.style.cssText = "font-size:0.875rem;color:var(--atl-text-secondary);line-height:1.5;";
    desc.textContent = `Не удалось отправить на сервер ${pendingCount} изм. Локальные данные не будут удалены. Выберите действие:`;
    body.appendChild(desc);

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;flex-direction:column;gap:8px;padding:8px 20px 4px;";

    const cleanup = (choice) => { backdrop.remove(); modal.remove(); resolve(choice); };

    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.className = "atl-btn atl-btn--primary atl-btn--block";
    exportBtn.textContent = "Экспортировать резервную копию JSON";
    exportBtn.addEventListener("click", async () => { await onExport?.(); });

    const lockExitBtn = document.createElement("button");
    lockExitBtn.type = "button";
    lockExitBtn.className = "atl-btn atl-btn--danger atl-btn--block";
    lockExitBtn.textContent = "Выйти и заблокировать базу локально";
    lockExitBtn.addEventListener("click", async () => {
      lockExitBtn.disabled = true;
      await onLockAndSignOut?.();
      cleanup("locked-signout");
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "atl-btn atl-btn--ghost atl-btn--block";
    cancelBtn.textContent = "Отмена";
    cancelBtn.addEventListener("click", () => cleanup("cancel"));

    backdrop.addEventListener("click", () => cleanup("cancel"));
    actions.append(exportBtn, lockExitBtn, cancelBtn);
    modal.append(header, body, actions);
    document.body.append(backdrop, modal);
  });
}

export function mountProfileView(
  container,
  { sessionManager, syncEngine = null, store = null, updateGuard = null, domainMetrics = [], customSections = [], onNotify = null, onSignedOut = null } = {}
) {
  const root = document.createElement("div");
  root.style.cssText = "display:flex;flex-direction:column;gap:16px;";
  container.replaceChildren(root);

  let unsubSync = null;
  let unsubGuard = null;

  const user = sessionManager?.getUser?.();
  const displayName = getUserDisplayName(user) || "Аккаунт ATLANT";
  const atlantId = formatAtlantId(user) || "—";
  const avatarUrl = sanitizeUrl(user?.user_metadata?.avatar_url || "", { allowRelative: false });

  const hero = document.createElement("section");
  hero.className = "atl-glass atl-glass--hero atl-card--hero";
  hero.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;";

  const avatar = document.createElement("div");
  avatar.className = "atl-avatar";
  avatar.style.cssText = "width:84px;height:84px;font-size:1.5rem;";
  if (avatarUrl) {
    const img = document.createElement("img");
    img.src = avatarUrl;
    img.alt = displayName;
    avatar.appendChild(img);
  } else {
    avatar.textContent = getInitials(displayName);
  }

  const nameEl = document.createElement("h2");
  nameEl.style.cssText = "font-size:1.25rem;font-weight:600;letter-spacing:-0.015em;";
  nameEl.textContent = displayName;

  const idPill = document.createElement("button");
  idPill.type = "button";
  idPill.className = "atl-chip";
  idPill.setAttribute("aria-label", "Скопировать ATLANT ID");
  idPill.innerHTML = `<span class="atl-tabular">${atlantId}</span>
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.8"/>
      <path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  idPill.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(atlantId);
      onNotify?.({ type: "success", message: "ATLANT ID скопирован" });
    } catch {
      onNotify?.({ type: "error", message: "Не удалось скопировать ID" });
    }
  });

  const syncBadgeEl = document.createElement("div");
  syncBadgeEl.className = "atl-sync-badge";
  syncBadgeEl.dataset.status = navigator.onLine ? "idle" : "offline";
  const dot = document.createElement("span");
  dot.className = "atl-sync-badge__dot";
  const syncTextEl = document.createElement("span");
  syncTextEl.textContent = SYNC_LABELS[syncBadgeEl.dataset.status];
  syncBadgeEl.append(dot, syncTextEl);

  hero.append(avatar, nameEl, idPill, syncBadgeEl);
  root.appendChild(hero);

  const metricsGrid = document.createElement("section");
  metricsGrid.className = "atl-card-grid-3";
  metricsGrid.setAttribute("aria-label", "Ключевые показатели");

  for (let idx = 0; idx < 3; idx += 1) {
    const metric = domainMetrics[idx] || { label: "—", value: "—" };
    const tile = document.createElement("div");
    tile.className = "atl-glass atl-card";
    tile.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;min-height:74px;padding:12px 8px;";
    if (metric.element instanceof HTMLElement) {
      tile.appendChild(metric.element);
    } else {
      const valEl = document.createElement("div");
      valEl.className = "atl-tabular";
      valEl.style.cssText = "font-size:1rem;font-weight:600;color:var(--atl-text-primary);";
      valEl.textContent = String(metric.value ?? "—");
      const lblEl = document.createElement("div");
      lblEl.style.cssText = "font-size:0.6875rem;color:var(--atl-text-tertiary);";
      lblEl.textContent = String(metric.label ?? "—");
      tile.append(valEl, lblEl);
    }
    metricsGrid.appendChild(tile);
  }
  root.appendChild(metricsGrid);

  for (const section of customSections) {
    if (section instanceof HTMLElement) root.appendChild(section);
  }

  const settingsList = document.createElement("section");
  settingsList.className = "atl-list";
  settingsList.setAttribute("aria-label", "Общие настройки");

  const liteRow = document.createElement("div");
  liteRow.className = "atl-glass atl-list-item";
  liteRow.innerHTML = `<div class="atl-list-item__body"><span class="atl-list-item__title">Облегчённый режим</span><span class="atl-list-item__meta">Отключает размытие и анимации для экономии батареи</span></div>`;
  const liteSwitch = document.createElement("button");
  liteSwitch.type = "button";
  liteSwitch.className = "atl-switch";
  liteSwitch.setAttribute("role", "switch");
  liteSwitch.setAttribute("aria-label", "Облегчённый режим");
  liteSwitch.setAttribute("aria-checked", getLiteModePreference() ? "true" : "false");
  liteSwitch.innerHTML = '<span class="atl-switch__thumb"></span>';
  liteSwitch.addEventListener("click", () => {
    const next = liteSwitch.getAttribute("aria-checked") !== "true";
    setLiteMode(next);
    liteSwitch.setAttribute("aria-checked", next ? "true" : "false");
    onNotify?.({ type: "info", message: next ? "Облегчённый режим включён" : "Полный Liquid Glass включён" });
  });
  liteRow.appendChild(liteSwitch);
  settingsList.appendChild(liteRow);

  if (syncEngine) {
    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.className = "atl-glass atl-glass--interactive atl-list-item";
    syncBtn.innerHTML = `<div class="atl-list-item__body"><span class="atl-list-item__title">Синхронизировать сейчас</span><span class="atl-list-item__meta">Отправить локальные изменения и получить обновления</span></div><span class="atl-list-item__trail">↻</span>`;
    syncBtn.addEventListener("click", async () => {
      const res = await syncEngine.syncNow();
      onNotify?.({ type: res.ok ? "success" : "error", message: res.ok ? "Данные синхронизированы" : "Не удалось синхронизировать" });
    });
    settingsList.appendChild(syncBtn);
  }

  if (store) {
    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.className = "atl-glass atl-glass--interactive atl-list-item";
    exportBtn.innerHTML = `<div class="atl-list-item__body"><span class="atl-list-item__title">Экспорт данных (JSON)</span><span class="atl-list-item__meta">Сохранить локальную копию базы на устройство</span></div><span class="atl-list-item__trail">↗</span>`;
    exportBtn.addEventListener("click", async () => {
      try {
        const snapshot = await store.exportSnapshot();
        downloadJsonFile(snapshot, `atlant-${store.appId}-backup-${new Date().toISOString().slice(0, 10)}`);
        onNotify?.({ type: "success", message: "Резервная копия сохранена" });
      } catch {
        onNotify?.({ type: "error", message: "Ошибка экспорта данных" });
      }
    });
    settingsList.appendChild(exportBtn);
  }

  const updateRowEl = document.createElement("button");
  updateRowEl.type = "button";
  updateRowEl.className = "atl-glass atl-glass--interactive atl-list-item";
  updateRowEl.style.display = "none";
  updateRowEl.innerHTML = `<div class="atl-list-item__body"><span class="atl-list-item__title">Доступно обновление приложения</span><span class="atl-list-item__meta">Нажмите для безопасного применения версии</span></div><span class="atl-list-item__trail">Обновить</span>`;
  updateRowEl.addEventListener("click", () => {
    if (!updateGuard?.requestUpdate()) {
      onNotify?.({ type: "info", message: "Обновление применится после завершения активной операции" });
    }
  });
  settingsList.appendChild(updateRowEl);
  root.appendChild(settingsList);

  const logoutBtn = document.createElement("button");
  logoutBtn.type = "button";
  logoutBtn.className = "atl-btn atl-btn--danger atl-btn--block";
  logoutBtn.textContent = "Выйти из аккаунта";
  logoutBtn.addEventListener("click", async () => {
    if (!sessionManager) return;
    logoutBtn.disabled = true;
    try {
      const result = await sessionManager.safeSignOut();
      if (result.status === "signed_out") { onSignedOut?.(); return; }
      if (result.status === "unsynced") {
        await showUnsyncedLogoutDialog({
          pendingCount: result.pendingCount,
          onExport: async () => {
            if (!store) return;
            const snapshot = await store.exportSnapshot();
            downloadJsonFile(snapshot, `atlant-${store.appId}-unsynced-${Date.now()}`);
            onNotify?.({ type: "success", message: "Несинхронизированные данные экспортированы" });
          },
          onLockAndSignOut: async () => {
            const lockedRes = await sessionManager.safeSignOut({ forceWithLock: true });
            if (lockedRes.status === "signed_out") onSignedOut?.();
          }
        });
      }
    } catch (err) {
      onNotify?.({ type: "error", message: err?.message || "Ошибка при выходе из аккаунта" });
    } finally {
      logoutBtn.disabled = false;
    }
  });
  root.appendChild(logoutBtn);

  if (syncEngine) {
    unsubSync = syncEngine.subscribe((state) => {
      syncBadgeEl.dataset.status = state.status;
      syncTextEl.textContent = SYNC_LABELS[state.status] || state.status;
    });
  }
  if (updateGuard) {
    unsubGuard = updateGuard.subscribe((snap) => {
      updateRowEl.style.display = snap.hasUpdate ? "flex" : "none";
    });
  }

  return {
    destroy() {
      unsubSync?.();
      unsubGuard?.();
      root.remove();
    }
  };
}

/* --- src/portal/portal-app.js --- */
const PORTAL_TABS = [
  { id: "apps", label: "Приложения", icon: "grid" },
  { id: "profile", label: "Профиль", icon: "user" },
  { id: "settings", label: "Настройки", icon: "settings" }
];

export async function mountAtlantPortal({
  root = document.getElementById("app"),
  config = {},
  supabaseClient = null,
  createClientFn = null,
  skipIntro = false
} = {}) {
  if (!root) throw new Error("Portal mount root element not found");

  const cfg = configureAtlant(config);
  initLiteMode();
  const cleanupViewport = initViewportKeyboard();
  const toast = createToastManager(document.body);

  const updateGuard = new UpdateGuard({
    onUpdateReady: () => {
      toast.show({ message: "Доступно обновление ATLANT ID", type: "info", durationMs: 4000 });
    }
  });

  registerAtlantServiceWorker({
    swPath: "sw.js",
    basePath: cfg.basePath,
    updateGuard
  }).catch(() => {});

  if (!skipIntro) {
    await playIntroEarth({ durationMs: 2500, subtitle: "ID" });
  }

  const sessionManager = new SessionManager({
    supabaseClient,
    createClientFn,
    basePath: cfg.basePath
  });

  let activeTab = "apps";
  let activeStore = null;
  let navHandle = null;
  let authHandle = null;
  let profileHandle = null;

  const teardownViews = () => {
    authHandle?.destroy();
    authHandle = null;
    profileHandle?.destroy();
    profileHandle = null;
    navHandle?.destroy();
    navHandle = null;
  };

  const renderConfigRequired = () => {
    teardownViews();
    const shell = document.createElement("main");
    shell.className = "atl-app-shell atl-app-shell--no-nav";
    shell.style.justifyContent = "center";

    const card = createGlassCard({ variant: "elevated" });
    card.appendChild(
      createEmptyState({
        icon: "shield",
        title: "Требуется подключение Supabase Auth v2",
        description:
          "Задайте supabaseUrl и supabaseAnonKey в window.__ATLANT_CONFIG__ (index.html) для активации PKCE-авторизации ATLANT ID."
      })
    );
    shell.appendChild(card);
    root.replaceChildren(shell);
  };

  const renderAuth = () => {
    teardownViews();
    if (activeStore) {
      activeStore.close();
      activeStore = null;
    }
    sessionManager.setSyncContext({ store: null, syncEngine: null });
    authHandle = mountAuthScreen(root, {
      sessionManager,
      updateGuard,
      appTitle: "ATLANT ID",
      onAuthenticated: () => {
        toast.show({ message: "Вход выполнен", type: "success" });
      }
    });
  };

  const renderAppsTab = (mainEl) => {
    const header = document.createElement("header");
    header.className = "atl-page-header";
    header.innerHTML = `
      <div>
        <div class="atl-page-subtitle">ATLANT · Экосистема</div>
        <h1 class="atl-page-title">Приложения</h1>
      </div>
    `;
    mainEl.appendChild(header);

    const user = sessionManager.getUser();
    const heroCard = createGlassCard({ variant: "hero" });
    heroCard.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;";
    const heroInfo = document.createElement("div");
    heroInfo.style.cssText = "display:flex;flex-direction:column;gap:4px;";
    const heroLabel = Object.assign(document.createElement("span"), {
      textContent: "Единый аккаунт активен",
      style: "font-size:0.75rem;color:var(--atl-text-tertiary);"
    });
    const heroId = Object.assign(document.createElement("span"), {
      className: "atl-tabular",
      textContent: formatAtlantId(user) || "ATLANT ID",
      style: "font-size:1.25rem;font-weight:600;color:var(--atl-accent-pure);"
    });
    heroInfo.append(heroLabel, heroId);
    heroCard.append(heroInfo, createIcon("infinity", { size: 32 }));
    mainEl.appendChild(heroCard);

    const appsList = document.createElement("section");
    appsList.className = "atl-list";
    appsList.setAttribute("aria-label", "Приложения экосистемы ATLANT");

    const apps = getConfig().ecosystem || [];
    if (!apps.length) {
      appsList.appendChild(createEmptyState({ title: "Приложения не настроены" }));
    } else {
      for (const app of apps) {
        const href = resolvePath("", app.basePath);
        const item = createListItem({
          title: app.name,
          meta: app.subtitle,
          icon: app.icon,
          trailing: createIcon("arrow-up-right", { size: 17 }),
          onClick: () => {
            window.location.assign(href);
          }
        });
        appsList.appendChild(item);
      }
    }
    mainEl.appendChild(appsList);
  };

  const renderProfileTab = (mainEl) => {
    const header = document.createElement("header");
    header.className = "atl-page-header";
    header.innerHTML = `
      <div>
        <div class="atl-page-subtitle">ATLANT ID</div>
        <h1 class="atl-page-title">Профиль</h1>
      </div>
    `;
    mainEl.appendChild(header);

    const slot = document.createElement("div");
    mainEl.appendChild(slot);

    const appsCount = (getConfig().ecosystem || []).length;
    profileHandle = mountProfileView(slot, {
      sessionManager,
      store: activeStore,
      updateGuard,
      domainMetrics: [
        { label: "Приложения", value: String(appsCount) },
        { label: "Версия", value: getConfig().version },
        { label: "Протокол", value: "PKCE" }
      ],
      onNotify: ({ message, type }) => toast.show({ message, type }),
      onSignedOut: () => {
        toast.show({ message: "Вы вышли из аккаунта", type: "info" });
        renderAuth();
      }
    });
  };

  const renderSettingsTab = (mainEl) => {
    const header = document.createElement("header");
    header.className = "atl-page-header";
    header.innerHTML = `
      <div>
        <div class="atl-page-subtitle">ATLANT ID · v${getConfig().version}</div>
        <h1 class="atl-page-title">Настройки</h1>
      </div>
    `;
    mainEl.appendChild(header);

    const list = document.createElement("section");
    list.className = "atl-list";

    const liteSw = createSwitch({
      checked: getLiteModePreference(),
      ariaLabel: "Облегчённый режим",
      onChange: (enabled) => {
        setLiteMode(enabled);
        toast.show({
          message: enabled ? "Облегчённый режим включён" : "Полный Liquid Glass включён",
          type: "info"
        });
      }
    });
    list.appendChild(
      createListItem({
        title: "Облегчённый режим",
        meta: "Снижает нагрузку на GPU, отключая blur и анимации",
        trailing: liteSw.element
      })
    );

    list.appendChild(
      createListItem({
        title: "Изолированное хранилище",
        meta: activeStore?.dbName || "Не инициализировано",
        icon: "shield"
      })
    );

    list.appendChild(
      createListItem({
        title: "Базовый путь (basePath)",
        meta: getConfig().basePath,
        icon: "grid"
      })
    );

    const guardSnap = updateGuard.getSnapshot();
    const updateCard = createGlassCard();
    updateCard.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:8px;";
    const statusTitle = Object.assign(document.createElement("div"), {
      textContent: guardSnap.hasUpdate ? "Готова новая версия ATLANT ID" : "Установлена актуальная версия",
      style: "font-size:0.875rem;font-weight:600;"
    });
    const statusMeta = Object.assign(document.createElement("div"), {
      textContent: `Релиз v${getConfig().version} · Обновления защищены UpdateGuard`,
      style: "font-size:0.75rem;color:var(--atl-text-tertiary);"
    });
    updateCard.append(statusTitle, statusMeta);

    if (guardSnap.hasUpdate) {
      updateCard.appendChild(
        createButton({
          label: "Применить обновление",
          variant: "primary",
          block: true,
          onClick: () => {
            if (!updateGuard.requestUpdate()) {
              toast.show({ message: "Обновление отложено до завершения операции", type: "info" });
            }
          }
        })
      );
    }

    mainEl.append(list, updateCard);
  };

  const renderPortalShell = async () => {
    teardownViews();
    const user = sessionManager.getUser();
    if (user?.id) {
      activeStore = new AtlantIDBStore({ appId: getConfig().appId, userId: user.id });
      await activeStore.open().catch(() => {});
      sessionManager.setSyncContext({ store: activeStore, syncEngine: null });
    }

    const shell = document.createElement("main");
    shell.className = "atl-app-shell atl-anim-fade-in";

    const screenMount = document.createElement("div");
    screenMount.style.cssText = "display:flex;flex-direction:column;flex:1;";
    shell.appendChild(screenMount);
    root.replaceChildren(shell);

    const renderActiveScreen = () => {
      profileHandle?.destroy();
      profileHandle = null;
      screenMount.replaceChildren();
      if (activeTab === "apps") renderAppsTab(screenMount);
      else if (activeTab === "profile") renderProfileTab(screenMount);
      else renderSettingsTab(screenMount);
    };

    renderActiveScreen();

    navHandle = mountNavLens(document.body, {
      items: PORTAL_TABS,
      activeId: activeTab,
      onSelect: (id) => {
        if (id === activeTab) return;
        activeTab = id;
        renderActiveScreen();
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
  };

  if (!sessionManager.isConfigured()) {
    renderConfigRequired();
    return {
      destroy() {
        teardownViews();
        cleanupViewport();
      }
    };
  }

  root.replaceChildren(createLoadingState({ label: "Проверка сессии ATLANT ID…" }));

  try {
    await sessionManager.init();
  } catch (err) {
    toast.show({ message: err?.message || "Ошибка инициализации сессии", type: "error" });
  }

  const unsubSession = sessionManager.subscribe(({ session }) => {
    if (session?.user) {
      renderPortalShell();
    } else {
      renderAuth();
    }
  });

  return {
    sessionManager,
    updateGuard,
    toast,
    destroy() {
      unsubSession();
      teardownViews();
      activeStore?.close();
      sessionManager.destroy();
      cleanupViewport();
    }
  };
}
