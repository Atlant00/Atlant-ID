import { createButton, createIconButton } from "./primitives.js";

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
