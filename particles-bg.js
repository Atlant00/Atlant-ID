export function mountParticlesBg(container, { count = 72 } = {}) {
  if (typeof document === "undefined" || !container) return { destroy() {} };

  const reduced =
    document.documentElement.dataset.liteMode === "true" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;";
  container.prepend(canvas);

  const ctx = canvas.getContext?.("2d", { alpha: true });
  if (!ctx) {
    canvas.remove();
    return { destroy() {} };
  }

  let width = 0, height = 0, dpr = 1, rafId = 0, destroyed = false;
  const focal = 280;
  const particles = Array.from({ length: reduced ? Math.min(28, count) : count }, () => ({
    x: (Math.random() - 0.5) * 900,
    y: (Math.random() - 0.5) * 900,
    z: Math.random() * 640 + 60,
    vz: 0.24 + Math.random() * 0.42,
    radius: 0.7 + Math.random() * 1.4
  }));

  const drawFrame = (advance) => {
    ctx.clearRect(0, 0, width, height);
    const cx = width * 0.5;
    const cy = height * 0.46;
    for (const p of particles) {
      if (advance) {
        p.z -= p.vz;
        if (p.z <= 20) {
          p.z = 680;
          p.x = (Math.random() - 0.5) * 900;
          p.y = (Math.random() - 0.5) * 900;
        }
      }
      const scale = focal / (focal + p.z);
      const sx = cx + p.x * scale;
      const sy = cy + p.y * scale;
      if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
      const depthAlpha = Math.max(0.06, Math.min(0.68, (1 - p.z / 700) * 0.75));
      const r = Math.max(0.55, p.radius * scale * 1.45);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 238, 245, ${depthAlpha.toFixed(3)})`;
      ctx.fill();
    }
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) drawFrame(false);
  };

  const tick = () => {
    if (destroyed || document.hidden) { rafId = 0; return; }
    drawFrame(true);
    rafId = window.requestAnimationFrame(tick);
  };

  const onVisibilityChange = () => {
    if (reduced || destroyed) return;
    if (document.hidden) { if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; } }
    else if (!rafId) rafId = window.requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (reduced) drawFrame(false);
  else rafId = window.requestAnimationFrame(tick);

  return {
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.remove();
    }
  };
}
