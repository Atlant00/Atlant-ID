function isReducedExperience() {
  if (typeof document === "undefined") return true;
  if (document.documentElement.dataset.liteMode === "true") return true;
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export function playIntroEarth({ container = document.body, durationMs = 2500, subtitle = "" } = {}) {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !container) {
      resolve();
      return;
    }

    const reduced = isReducedExperience();
    const totalMs = reduced ? 600 : Math.max(1200, durationMs);

    const overlay = document.createElement("div");
    overlay.className = "atl-splash";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", "Загрузка ATLANT");

    const stage = document.createElement("div");
    stage.style.cssText =
      "position:relative;width:240px;height:240px;display:flex;align-items:center;justify-content:center;";

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 240 240");
    svg.setAttribute("width", "240");
    svg.setAttribute("height", "240");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = reduced
      ? "transform:scale(1);opacity:0.95;"
      : `transform:scale(0.86);opacity:0;transition:transform ${Math.round(totalMs * 0.78)}ms cubic-bezier(0.22,1,0.36,1),opacity ${Math.round(totalMs * 0.45)}ms ease-out;`;

    svg.innerHTML = `
      <defs>
        <radialGradient id="atl-earth-halo" cx="50%" cy="46%" r="52%">
          <stop offset="56%" stop-color="#E8EEF5" stop-opacity="0"/>
          <stop offset="78%" stop-color="#E8EEF5" stop-opacity="0.22"/>
          <stop offset="86%" stop-color="#FFFFFF" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="atl-earth-body" cx="38%" cy="26%" r="72%">
          <stop offset="0%" stop-color="#2A303A"/>
          <stop offset="36%" stop-color="#111419"/>
          <stop offset="78%" stop-color="#040507"/>
          <stop offset="100%" stop-color="#000000"/>
        </radialGradient>
        <linearGradient id="atl-earth-rim" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
          <stop offset="35%" stop-color="#E8EEF5" stop-opacity="0.32"/>
          <stop offset="75%" stop-color="#FFFFFF" stop-opacity="0.04"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="atl-earth-clip"><circle cx="120" cy="120" r="82"/></clipPath>
      </defs>
      <circle cx="120" cy="120" r="114" fill="url(#atl-earth-halo)"/>
      <circle cx="120" cy="120" r="82" fill="url(#atl-earth-body)"/>
      <g clip-path="url(#atl-earth-clip)" opacity="0.28" stroke="#E8EEF5" stroke-width="0.75" fill="none">
        <ellipse cx="120" cy="120" rx="82" ry="26"/>
        <ellipse cx="120" cy="120" rx="82" ry="54"/>
        <ellipse cx="120" cy="120" rx="44" ry="82"/>
        <line x1="38" y1="120" x2="202" y2="120"/>
      </g>
      <circle cx="120" cy="120" r="82" fill="none" stroke="url(#atl-earth-rim)" stroke-width="1.5"/>
    `;

    const mark = document.createElementNS(svgNS, "svg");
    mark.setAttribute("viewBox", "0 0 64 32");
    mark.setAttribute("width", "54");
    mark.setAttribute("height", "27");
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = "position:absolute;filter:drop-shadow(0 0 14px rgba(232,238,245,0.45));";
    mark.innerHTML = `<path d="M18 6C10.8 6 6 10.4 6 16s4.8 10 12 10c7.2 0 11.4-6.4 14-10 2.6-3.6 6.8-10 14-10 7.2 0 12 4.4 12 10s-4.8 10-12 10c-7.2 0-11.4-6.4-14-10-2.6-3.6-6.8-10-14-10Z" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;

    stage.append(svg, mark);

    const brandWrap = document.createElement("div");
    brandWrap.style.cssText = reduced
      ? "display:flex;flex-direction:column;align-items:center;gap:6px;opacity:1;"
      : "display:flex;flex-direction:column;align-items:center;gap:6px;opacity:0;transform:translate3d(0,10px,0);transition:opacity 620ms ease-out 420ms,transform 620ms cubic-bezier(0.22,1,0.36,1) 420ms;";

    const titleEl = document.createElement("div");
    titleEl.textContent = "ATLANT";
    titleEl.style.cssText =
      "font-size:1.5rem;font-weight:600;letter-spacing:0.32em;padding-left:0.32em;color:#F4F7FA;text-shadow:0 0 24px rgba(232,238,245,0.35);";
    brandWrap.appendChild(titleEl);

    if (subtitle) {
      const subEl = document.createElement("div");
      subEl.textContent = subtitle;
      subEl.style.cssText =
        "font-size:0.75rem;letter-spacing:0.14em;text-transform:uppercase;color:rgba(232,238,245,0.52);";
      brandWrap.appendChild(subEl);
    }

    overlay.append(stage, brandWrap);
    container.appendChild(overlay);

    if (!reduced) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          svg.style.transform = "scale(1.06)";
          svg.style.opacity = "1";
          brandWrap.style.opacity = "1";
          brandWrap.style.transform = "translate3d(0,0,0)";
        });
      });
    }

    const fadeStart = Math.max(250, totalMs - 380);
    window.setTimeout(() => overlay.classList.add("atl-splash--hidden"), fadeStart);
    window.setTimeout(() => {
      overlay.remove();
      resolve();
    }, totalMs);
  });
}
