import { createIcon } from "./icons.js";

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
