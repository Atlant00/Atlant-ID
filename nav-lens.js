import { createIcon } from "./atlant-id.js";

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

  let left = 0, pointerX = 0, dragFrame = 0;
  const indexFromClientX = x => Math.max(0, Math.min(items.length - 1, Math.floor((x - left) / slotWidth)));

  const paintDrag = () => {
    dragFrame = 0;
    if (!isDragging || !dragMoved) return;
    currentX = Math.max(0, Math.min(slotWidth * (items.length - 1), pointerX - left - slotWidth * .5));
    lens.style.transform = "translate3d(" + currentX.toFixed(2) + "px,0,0) scale(1.03)";
    const next = indexFromClientX(pointerX);
    if (dragPreviewIdx !== next) {
      dragPreviewIdx = next;
      updateAria(next);
    }
  };
  track.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0 || isDragging) return;
    const rect = track.getBoundingClientRect();
    if (!rect.width) return;
    left = rect.left;
    slotWidth = rect.width / items.length;
    pointerId = e.pointerId;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragPreviewIdx = activeIdx;
    velocity = 0;
    track.setPointerCapture?.(pointerId);
  });
  track.addEventListener("pointermove", e => {
    if (!isDragging || e.pointerId !== pointerId) return;
    pointerX = e.clientX;
    if (Math.abs(pointerX - dragStartX) > 6) dragMoved = true;
    if (dragMoved && !dragFrame) dragFrame = requestAnimationFrame(paintDrag);
  });
  const finishPointer = e => {
    if (!isDragging || e.pointerId !== pointerId) return;
    isDragging = false;
    pointerId = null;
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    const commit = e.type === "pointerup";
    animateToIndex(commit ? indexFromClientX(e.clientX) : activeIdx, commit);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    track.addEventListener(type, finishPointer);
  }
  // Pointer releases are handled above. A keyboard click has no pointer sequence.
  track.addEventListener("click", e => {
    const button = e.target.closest("button[data-index]");
    if (button && e.detail === 0) animateToIndex(Number(button.dataset.index), true);
  });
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
      if (dragFrame) cancelAnimationFrame(dragFrame);
      window.removeEventListener("resize", onResize);
      nav.remove();
    }
  };
}
