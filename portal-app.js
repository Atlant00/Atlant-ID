// Use the pinned UI kit. Keep the portal and its input handlers independently updateable.
import { configureAtlant, getConfig, getLiteModePreference, initLiteMode, resolvePath, setLiteMode, initViewportKeyboard, AtlantIDBStore, UpdateGuard, SessionManager, mountAuthScreen, createIcon, createButton, createGlassCard, createListItem, createSwitch, createEmptyState, createLoadingState, createToastManager } from "./atlant-id.js";
import { registerAtlantServiceWorker } from "./sw-kit.js";
import { mountNavLens } from "./nav-lens.js";
import { mountProfileView } from "./profile-view.js";
import { accountNumber } from "./account-number.js";

const PORTAL_TABS = [
  { id: "apps", label: "Приложения", icon: "grid" },
  { id: "profile", label: "Профиль", icon: "user" },
  { id: "settings", label: "Настройки", icon: "settings" }
];

export async function mountAtlantPortal({
  root = document.getElementById("app"),
  config = {},
  supabaseClient = null,
  createClientFn = null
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

  const sessionManager = new SessionManager({
    supabaseClient,
    createClientFn,
    basePath: cfg.basePath
  });

  let activeTab = "apps";
  let generation = 0;
  let renderedUser = null;
  let activeStore = null;
  let navHandle = null;
  let authHandle = null;
  let profileHandle = null;
  let registration = null;

  const teardownViews = () => {
    authHandle?.destroy();
    authHandle = null;
    profileHandle?.destroy();
    profileHandle = null;
    registration?.destroy();
    registration = null;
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
    if (authHandle) return;
    generation++;
    activeTab = "apps";
    renderedUser = null;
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
    header.appendChild(document.createElement("atlant-streak"));
    mainEl.appendChild(header);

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
      textContent: "ATLANT ID",
      style: "font-size:1.25rem;font-weight:600;color:var(--atl-accent-pure);"
    });
    heroId.setAttribute("data-account-number", "");
    registration.subscribe(label => { heroId.textContent = label || "ATLANT ID"; });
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
    header.appendChild(document.createElement("atlant-streak"));
    mainEl.appendChild(header);

    const slot = document.createElement("div");
    mainEl.appendChild(slot);

    const appsCount = (getConfig().ecosystem || []).length;
    profileHandle = mountProfileView(slot, {
      sessionManager, registration,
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
    header.appendChild(document.createElement("atlant-streak"));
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
    const user = sessionManager.getUser();
    if (!user?.id) return renderAuth();
    const epoch = ++generation;
    teardownViews();
    activeStore?.close();
    activeStore = null;
    sessionManager.setSyncContext({ store: null, syncEngine: null });
    root.replaceChildren();
    registration = accountNumber(sessionManager.client, user);
    const store = new AtlantIDBStore({ appId: getConfig().appId, userId: user.id });
    await store.open().catch(() => {});
    if (epoch !== generation || sessionManager.getUser()?.id !== user.id) {
      store.close();
      return;
    }
    activeStore = store;
    sessionManager.setSyncContext({ store, syncEngine: null });

    const shell = document.createElement("main");
    shell.className = "atl-app-shell";

    const screenMount = document.createElement("div");
    screenMount.style.cssText = "display:flex;flex-direction:column;flex:1;";
    shell.appendChild(screenMount);
    root.replaceChildren(shell);

    // Only invalidate the settings view when one of its displayed values changes.
    let settingsKey = "";
    const panels = new Map();
    const renderActiveScreen = () => {
      if (activeTab === "settings") {
        const key = String(getLiteModePreference()) + ":" + updateGuard.getSnapshot().hasUpdate;
        if (key !== settingsKey) panels.delete("settings");
        settingsKey = key;
      }
      if (!panels.has(activeTab)) {
        const panel = document.createElement("div");
        panel.style.display = "contents";
        if (activeTab === "apps") renderAppsTab(panel);
        else if (activeTab === "profile") renderProfileTab(panel);
        else renderSettingsTab(panel);
        panels.set(activeTab, panel);
      }
      if (activeTab === "profile") profileHandle.refresh();
      screenMount.replaceChildren(panels.get(activeTab));
    };

    renderActiveScreen();

    navHandle = mountNavLens(document.body, {
      items: PORTAL_TABS,
      activeId: activeTab,
      onSelect: (id) => {
        if (id === activeTab) return;
        activeTab = id;
        renderActiveScreen();
        if (window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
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

  const loading = setTimeout(() => {
    if (!root.firstChild) root.replaceChildren(createLoadingState({ label: "Проверка сессии ATLANT ID…" }));
  }, 350);

  try {
    await sessionManager.init();
  } catch (err) {
    toast.show({ message: err?.message || "Ошибка инициализации сессии", type: "error" });
  }

  clearTimeout(loading);
  const unsubSession = sessionManager.subscribe(({ session, event }) => {
    const id = session?.user?.id;
    if (!id) return renderAuth();
    if (id === renderedUser && event !== "USER_UPDATED") {
      if (event === "TOKEN_REFRESHED") registration?.refresh();
      return;
    }
    if (id !== renderedUser) activeTab = "apps";
    renderedUser = id;
    renderPortalShell().catch(error => {
      if (renderedUser !== id) return;
      renderedUser = null;
      root.textContent = error.message || "Не удалось открыть профиль";
    });
  });

  return {
    sessionManager,
    updateGuard,
    toast,
    destroy() {
      generation++;
      unsubSession();
      teardownViews();
      activeStore?.close();
      sessionManager.destroy();
      cleanupViewport();
    }
  };
}
