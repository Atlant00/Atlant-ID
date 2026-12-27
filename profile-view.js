import { getLiteModePreference, setLiteMode, sanitizeFilename, sanitizeUrl } from "./atlant-id.js";
import { getUserDisplayName, accountNumber } from "./account-number.js";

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
  { sessionManager, registration = null, syncEngine = null, store = null, updateGuard = null, domainMetrics = [], customSections = [], onNotify = null, onSignedOut = null } = {}
) {
  const root = document.createElement("div");
  root.style.cssText = "display:flex;flex-direction:column;gap:16px;";
  container.replaceChildren(root);

  let unsubSync = null;
  let unsubGuard = null;

  const user = sessionManager?.getUser?.();
  const displayName = getUserDisplayName(user) || "Аккаунт ATLANT";
  const source = registration || accountNumber(sessionManager?.client, user);
  let atlantId = "";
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
  idPill.innerHTML = `<span class="atl-tabular" data-account-number></span>
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.8"/>
      <path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  const idText = idPill.querySelector("[data-account-number]");
  const unsubscribeNumber = source.subscribe(label => {
    atlantId = label;
    idText.textContent = label || "ATLANT ID";
    idPill.disabled = !label;
    idPill.querySelector("svg").style.display = label ? "" : "none";
    idPill.setAttribute("aria-label", label ? "Скопировать ATLANT ID" : "Номер аккаунта пока недоступен");
  });
  idPill.addEventListener("click", async () => {
    if (!atlantId) return;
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
    refresh() {
      liteSwitch.setAttribute("aria-checked", String(getLiteModePreference()));
      if (!atlantId) source.refresh();
    },
    destroy() {
      unsubscribeNumber();
      if (!registration) source.destroy();
      unsubSync?.();
      unsubGuard?.();
      root.remove();
    }
  };
}
