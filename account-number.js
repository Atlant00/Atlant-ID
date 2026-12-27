// ATLANT ID is a display label. Permissions and storage still use auth.users.id.
const cacheKey = id => "atlant:registration:" + id;

export function numberLabel(value) {
  return Number.isSafeInteger(value) && value > 0
    ? "ID:" + String(value).padStart(6, "0")
    : "";
}

export function formatAtlantId(user) {
  if (!user?.id) return "";
  try { return numberLabel(Number(localStorage.getItem(cacheKey(user.id)))); }
  catch { return ""; }
}

export function getUserDisplayName(user) {
  const meta = user?.user_metadata;
  const name = [meta?.full_name, meta?.name, meta?.display_name].find(v => typeof v === "string" && v.trim());
  return name?.trim() || user?.email?.split("@")[0] || "Аккаунт ATLANT";
}

// Create once per signed-in user and share between cards. Do not block the first screen.
export function accountNumber(client, user) {
  const id = user?.id;
  let label = formatAtlantId(user), pending = false, disposed = false, verified = false;
  const listeners = new Set();

  function publish(value) {
    if (disposed || label === value) return;
    label = value;
    for (const listener of listeners) listener(label);
  }

  async function refresh() {
    if (!id || disposed || verified || pending || !navigator.onLine) return;
    pending = true;
    try {
      const { data, error } = await client.from("atlant_numbers")
        .select("number").eq("user_id", id).maybeSingle();
      if (disposed || error) return;
      const next = numberLabel(data?.number);
      if (!next) return;
      verified = true;
      try { localStorage.setItem(cacheKey(id), String(data.number)); } catch {}
      publish(next);
    } catch { /* Retain this account's last known number while offline. */ }
    finally { pending = false; }
  }

  const onStorage = e => {
    if (!verified && e.key === cacheKey(id) && e.newValue) {
      const value = numberLabel(Number(e.newValue));
      if (value) publish(value);
    }
  };
  if (id) {
    window.addEventListener("online", refresh);
    window.addEventListener("storage", onStorage);
    queueMicrotask(refresh);
  }
  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(label);
      return () => listeners.delete(listener);
    },
    refresh,
    destroy() {
      disposed = true;
      listeners.clear();
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", onStorage);
    }
  };
}
