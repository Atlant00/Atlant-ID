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
