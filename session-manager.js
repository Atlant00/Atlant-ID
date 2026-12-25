import { getConfig, resolvePath } from "../core/config.js";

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
