import { isValidEmail, validatePassword } from "../core/validators.js";
import { mountParticlesBg } from "./particles-bg.js";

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
