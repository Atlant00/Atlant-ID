import { createIcon } from "./icons.js";
import { createButton } from "./primitives.js";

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
