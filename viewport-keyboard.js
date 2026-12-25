export function initViewportKeyboard({ thresholdPx = 110 } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const root = document.documentElement;
  const vv = window.visualViewport;
  let rafId = 0;

  const isEditable = (el) => {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  };

  const applyMetrics = () => {
    rafId = 0;
    const layoutHeight = window.innerHeight;
    const visualHeight = vv ? Math.round(vv.height) : layoutHeight;
    const offsetTop = vv ? Math.round(vv.offsetTop) : 0;
    const rawKb = Math.max(0, Math.round(layoutHeight - visualHeight - offsetTop));
    const kbOpen = rawKb >= thresholdPx && isEditable(document.activeElement);
    const kbHeight = kbOpen ? rawKb : 0;

    root.style.setProperty("--atl-vvh", `${visualHeight}px`);
    root.style.setProperty("--atl-kb-height", `${kbHeight}px`);
    root.dataset.keyboardOpen = kbOpen ? "true" : "false";
  };

  const scheduleUpdate = () => {
    if (!rafId) rafId = window.requestAnimationFrame(applyMetrics);
  };

  const onFocusIn = (event) => {
    if (!isEditable(event.target)) return;
    scheduleUpdate();
    window.setTimeout(() => {
      if (document.activeElement === event.target && typeof event.target.scrollIntoView === "function") {
        event.target.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }, 240);
  };

  const onFocusOut = () => window.setTimeout(scheduleUpdate, 120);

  applyMetrics();

  if (vv) {
    vv.addEventListener("resize", scheduleUpdate);
    vv.addEventListener("scroll", scheduleUpdate);
  }
  window.addEventListener("resize", scheduleUpdate);
  window.addEventListener("orientationchange", scheduleUpdate);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    if (vv) {
      vv.removeEventListener("resize", scheduleUpdate);
      vv.removeEventListener("scroll", scheduleUpdate);
    }
    window.removeEventListener("resize", scheduleUpdate);
    window.removeEventListener("orientationchange", scheduleUpdate);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("focusout", onFocusOut, true);
  };
}
